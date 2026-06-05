# Credence

A working credit-underwriting service built on top of a federated,
differentially-private credit-scoring model — with FCRA-shaped
adverse-action notices, risk-based pricing, and a delinquency state
machine.

A privacy-preserving credit model isn't useful as a model alone; it has
to land inside a real underwriting pipeline that respects fair-lending
law and the regulatory shape of denial reasoning. Credence builds that
pipeline end-to-end and surfaces a small but defensible research finding
along the way: under modest DP budgets the model compresses its
predictions toward the population mean, which silently turns off a
threshold calibrated on a non-private baseline.

This is a personal research / portfolio artifact. All data is synthetic.
The on-chain contract runs against a local development chain.

---

## What it does, in one walk-through

```
                ╭──────────────────────────────────────────────────────────╮
  Application   │   Model + Policy   ╲                                     │
   POST /apps ──┤   score, prob,    ──╳── Decision ─→ Pricing ─→ Origination
                │   rules evaluated   ╱                ↓             ↓
                ╰────────────────────╯                APR     Servicing
                                          ╲                       state machine
                                           ╲                   current → 30dpd →
                                            ╲                   60dpd → 90dpd
                                             ╲
                                              ╲─→ Adverse-action notice (FCRA / Reg B)
                                                  reason codes from model attributions
                                                  + fired policy rules
```

The score is produced by a federated, DP-trained MLP. The policy layer
wraps DTI ceilings, income floors, recent-delinquency caps, and
loan-size limits around the model. Approvals are priced from a
score-to-APR band table. Denials emit an immutable, structured notice
that the lender can serve to the applicant under ECOA / Regulation B.

---

## Components

| Layer | Implementation | Surface |
|---|---|---|
| Underwriting service | FastAPI app at `underwriting/` | `POST /applications`, `POST /loans/originate`, `POST /loans/{id}/repay`, `GET /metrics`, `GET /health` |
| Model | Federated DP-trained MLP (Opacus) at `fl/` | Loaded by the underwriting service from `fl/model_checkpoint.pt` |
| Smart contract | Solidity 0.8.20 `CreditRegistry` at `contracts/` | `setScore`, `batchSetScore`, `canBorrow(addr, threshold)` |
| Oracle bridge | `bridge/write_score.py` | Signs and submits scores from the model into the contract |
| Dashboard | Next.js 14 at `dashboard/` | `/` product detail page, `/research` research artifact |
| Research artifact | `fl/`, `experiments/` | Headline three-config comparison + ε sweep + 5-seed runs + Dirichlet non-IID sweep |

---

## Quick start

### 1. Python + data

```bash
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt
.venv/Scripts/python.exe -m data.generate_banks          # synthetic borrowers + partitions
.venv/Scripts/python.exe -m fl.run_experiments           # trains all three configs, saves checkpoint
.venv/Scripts/python.exe -m experiments.aggregate        # → fl/results.json + dashboard mirror
```

### 2. Underwriting service

```bash
.venv/Scripts/python.exe -m uvicorn underwriting.app:app --port 8080
```

Health check at `http://127.0.0.1:8080/health`, OpenAPI docs at `/docs`.

Submit a real application:

```bash
curl -X POST http://127.0.0.1:8080/applications \
  -H "Content-Type: application/json" \
  -d '{"application_id":"APP-001","requested_amount":12000,"requested_term_months":36,
       "revolving_utilization":0.15,"age":42,"num_late_30_59":0,"debt_ratio":0.20,
       "monthly_income":8000,"num_open_credit_lines":6,"num_late_90":0,
       "num_dependents":1}'
```

You get back the full decision object: model score, probability, policy
rule outcomes, and either an APR offer or a structured adverse-action
notice.

### 3. Dashboard

```bash
cd dashboard
npm install
npm run dev               # http://localhost:3000
```

The product page (`/`) is the underwriting detail page. The research
artifact (`/research`) hosts the privacy-utility curve, seed robustness,
non-IID sweep, and the on-chain demo.

### 4. On-chain (optional)

Requires Foundry; see `HANDOFF.md` for the WSL setup notes.

```bash
# inside WSL Ubuntu
anvil --host 0.0.0.0 --port 8545     # leave running

# Windows side
cd contracts
forge build
PRIVATE_KEY=<anvil_key> forge script script/Deploy.s.sol \
  --rpc-url http://127.0.0.1:8545 --broadcast
# paste address into .env as CONTRACT_ADDRESS

.venv/Scripts/python.exe -m bridge.write_score
```

The bridge reads `fl/results.json`, signs and submits one
`batchSetScore` transaction, verifies each entry via `canBorrow`, and
writes `dashboard/public/chain_snapshot.json` for the research dashboard
to render.

---

## What is real, what is simulated

| Layer | Real | Simulated |
|---|---|---|
| Federated training loop, weight averaging | ✓ | |
| DP-SGD, ε accounting via Opacus RDP accountant | ✓ | |
| Underwriting service + policy engine + pricing + AAN | ✓ | |
| Servicing state machine, in-memory loan store | ✓ | |
| Smart contract (`CreditRegistry`) on Anvil | ✓ | |
| Oracle bridge: signing, submitting real transactions | ✓ | |
| Borrower training and evaluation data | | synthetic |
| The lender's downstream funding & risk system | | not modelled |

---

## Repo layout

```
Credence/
├── README.md           # this file
├── DESIGN.md           # methodology + results report
├── MODEL_CARD.md       # Google/HF format model card
├── HANDOFF.md          # state + handoff notes
├── PLAN.md             # original spec
├── data/               # schema + synthetic data generator
├── fl/                 # MLP, federated/DP training, results JSON
├── experiments/        # eps sweep, seed runs, non-IID sweep, aggregator
├── contracts/          # Foundry project: CreditRegistry + deploy script
├── bridge/             # write_score.py — the oracle
├── underwriting/       # FastAPI app: decisioning, pricing, notices, servicing
├── dashboard/          # Next.js — / product page, /research research dashboard
└── tools/              # asset generation helpers
```

---

## Selected findings

These come from the runs in `fl/results.json` and the scenarios in
`dashboard/public/underwriting_scenarios.json`:

- **Federation cost is small, DP cost is meaningful.** Centralized AUC
  0.938, FedAvg 0.870, DP-FedAvg 0.812 at ε ≈ 8.
- **DP-FedAvg is more reproducible across seeds than plain FedAvg**
  (DP-FedAvg σ = 0.008 vs FedAvg σ = 0.014 over 5 seeds), because the
  noise mechanism is calibrated to the budget.
- **The DP cost roughly doubles under sharp non-IID partitioning**
  (Dirichlet α = 0.1 widens the gap to 13.5 AUC points vs 7.6 in the
  near-IID regime).
- **Threshold mis-calibration is a deployment pitfall, not a model bug.**
  Under ε ≈ 8 the model's maximum predicted default probability across
  the full holdout is 0.324 — at the conventional 600 threshold, the
  gate fires for zero borrowers and the demographic-parity ratio
  reaches a vacuous 1.000. A real deployment must recalibrate the
  threshold (and the pricing-band table) to the post-DP score
  distribution. See `MODEL_CARD.md` §7 for the per-group table and
  `DESIGN.md` §5b for the writeup.

---

## License

For research / personal use.
