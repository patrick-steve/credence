# HANDOFF — current state and what's next

This file is the canonical "what's done and what's left" for the project.

---

## State at this checkpoint

### Built and verified

| Layer | Status |
|---|---|
| Synthetic data + Dirichlet partitions + protected attribute | ✓ `data/` |
| Federated MLP + DP-SGD (Opacus) + checkpoint persistence | ✓ `fl/` |
| Fair-lending diagnostics (DI ratio, demographic parity, equalized odds, calibration-by-group) | ✓ `fl/fairness.py` |
| Adverse-action attribution (gradient × input) | ✓ `fl/explain.py` |
| Research sweeps: ε sweep, 5-seed runs, non-IID Dirichlet sweep | ✓ `experiments/` |
| Smart contract + Foundry deploy script | ✓ `contracts/` |
| Oracle bridge: signs and submits scores, regenerates snapshot | ✓ `bridge/write_score.py` |
| Underwriting service: applications, policy, pricing, FCRA notices, servicing, metrics | ✓ `underwriting/` |
| Pre-computed scenarios driven through live FastAPI | ✓ `underwriting/generate_scenarios.py` |
| Dashboard `/` (product) — pipeline, live form, scenarios, metrics, fairness, compliance | ✓ `dashboard/src/app/page.tsx` |
| Dashboard `/research` (research artifact) — bars, ε curve, seeds, non-IID, on-chain table | ✓ `dashboard/src/app/research/page.tsx` |
| Brand assets — favicon set + OG image + Twitter card | ✓ `dashboard/public/*.png`, `*.ico` |
| README, DESIGN.md, MODEL_CARD.md, HANDOFF.md, PLAN.md | ✓ root |

### Headline numbers (from the last `fl/run_experiments.py` run)

| configuration | AUC (seed 0) | AUC mean ± σ (5 seeds) |
|---|---|---|
| Centralized | 0.938 | 0.937 ± 0.002 |
| FedAvg | 0.870 | 0.887 ± 0.014 |
| DP-FedAvg @ ε = 7.99 | 0.812 | 0.808 ± 0.008 |

The threshold-recalibration finding (under DP at ε ≈ 8 the maximum
predicted default probability across 6,000 test borrowers is 0.324; the
600 threshold fires zero times) is the defensible empirical result —
written up in `DESIGN.md` §5b and `MODEL_CARD.md` §7 with the per-group
fair-lending table.

### Running services as configured

| Service | URL | What it serves |
|---|---|---|
| Anvil (local EVM chain) | `http://127.0.0.1:8545` | Local development chain, `CreditRegistry` deployed at `0x5FbDB2315678afecB367f032d93F642f64180aa3` |
| FastAPI underwriting | `http://127.0.0.1:8080` | `/applications`, `/loans/originate`, `/loans/{id}/repay`, `/loans/{id}`, `/metrics`, `/health`, `/docs` |
| Next.js prod dashboard | `http://127.0.0.1:3001` | Product page at `/`, research at `/research` |

To restart from cold, see `README.md` § "Quick start".

---

## What's left

### A. Make it shippable

1. **Push to GitHub.** Nothing has been pushed to a remote yet.
2. **Deploy the dashboard to Vercel.** Static export of `/` (no backend
   needed — the page reads `public/*.json` for the pre-computed
   scenarios). Set `metadataBase: new URL("https://your-domain")` in
   `dashboard/src/app/layout.tsx` so the OG image absolute URL resolves
   correctly when shared. The `/research` page also ships as a static
   export.
3. **Deploy the underwriting service.** Currently `127.0.0.1:8080`. For
   a real share, run it on Fly.io, Render, or Railway, and set the
   dashboard's `NEXT_PUBLIC_UNDERWRITING_URL` env var to the public URL
   so the live form works without a local backend.

### B. Real research follow-ups

1. **Tighter privacy accountant** — persist a single `PrivacyEngine`
   per client across all federation rounds and call `get_epsilon` once
   at the end, instead of the per-round budget reported now. This is
   the most defensible thing to fix before sharing the numbers with
   anyone who reads the privacy literature.
2. **Threshold-recalibration experiment** — at each ε, find the
   threshold that matches FedAvg's overall denial rate, plot threshold
   vs ε. Turns the §5b finding into a publication-ready curve.
3. **Larger client count + subsampling** — current setup has three
   in-process clients. Push to 10 / 30 / 100 with per-round client
   subsampling to investigate DP's amplification-by-subsampling story.
4. **Verifiable federated learning** — replace the trusted oracle with
   on-chain aggregation and proofs of correct training. This is the
   honest "next step" called out in `DESIGN.md` §6. Real research, real
   implementation cost.

### C. Real product follow-ups

1. **Pricing-band recalibration** — under the deployed DP model every
   approval lands in `super_prime`; pricing tiers should be
   percentile-based on the DP-induced score distribution, not fixed
   score cuts. Small, defensible change to `underwriting/pricing.py`.
2. **Drift / PSI monitoring** — `/metrics` reports approval rate, APR
   distribution, and denial reasons over the full decision log.
   Population stability index on a few key inputs over time would round
   out the SR 11-7 story.
3. **Audit-log persistence** — currently the decision log is in-memory.
   Persist to SQLite for honesty.
4. **Real (non-synthetic) data** — under a proper agreement, swap the
   synthetic generator for a real public credit dataset (LendingClub,
   GiveMeSomeCredit). Re-run the pipeline. The dashboard renders
   whatever's in `fl/results.json`.

### D. XRPL EVM testnet deploy (out-of-scope from the lending framing)

The contract is currently only on local Anvil. The original spec called
for a public XRPL EVM testnet deploy as the chain-side demo. Lower
priority for the lending-fintech framing (the on-chain piece is
somewhat tangential to mainstream lending), but the steps are:

1. Fund a wallet from `faucet.xrplevm.org`.
2. `.env`: `RPC_URL=https://rpc.testnet.xrplevm.org`, `CHAIN_ID=1449000`,
   set `PRIVATE_KEY` and clear `CONTRACT_ADDRESS`.
3. `forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast --private-key $PRIVATE_KEY`.
4. Paste the new address into `.env`, rerun `bridge/write_score.py`.

The dashboard reads `chain_snapshot.json` and adapts automatically.

---

## Layer-by-layer entry points

When working on this project, the file you usually want is:

| If you want to change ... | Open |
|---|---|
| The model architecture or training loop | `fl/model.py`, `fl/federated.py` |
| The per-bank data shape, partitioning, protected attribute | `data/generate_banks.py`, `data/schema.py` |
| Which configurations the headline run reports | `fl/run_experiments.py` |
| The eps sweep / seed runs / non-IID sweep | `experiments/eps_sweep.py`, `seed_runs.py`, `noniid_sweep.py` |
| Fair-lending metrics, calibration | `fl/fairness.py` |
| What features drive an adverse-action reason | `fl/explain.py`, `underwriting/notices.py` (the FEATURE_TO_REASON map) |
| Policy rules layered on the model | `underwriting/policy.py` |
| The score-to-APR pricing table | `underwriting/pricing.py` |
| The Loan / servicing state machine | `underwriting/servicing.py` |
| API endpoints | `underwriting/app.py` |
| The product page (`/`) | `dashboard/src/app/page.tsx` |
| The research page (`/research`) | `dashboard/src/app/research/page.tsx` |
| Top nav | `dashboard/src/components/TopNav.tsx` |
| Any ink-line illustration | `dashboard/src/components/illustrations/` |
| Brand colours and typography tokens | `dashboard/src/app/globals.css`, `dashboard/tailwind.config.ts` |
| Favicon / OG image | `tools/make_brand_assets.py`, `dashboard/public/` |
| The contract | `contracts/src/CreditRegistry.sol` |
| The oracle bridge | `bridge/write_score.py` |

---

## Gotchas worth remembering

- **`fl/model_checkpoint.pt` is gitignored.** The underwriting service
  loads it at startup; it's regenerated by `python -m fl.run_experiments`.
  Fresh clones need that step.
- **Per-round ε vs total ε.** `MODEL_CARD.md` §1 and §9 spell out the
  composition. Anyone reading the privacy numbers should see those
  sections, not just the headline.
- **Opacus' `_module.` prefix.** Averaging DP and non-DP state dicts
  without stripping it produces a silently corrupt global model. The
  helper `clean_state_dict` in `fl/federated.py` handles it.
- **No BatchNorm.** Opacus rejects per-example gradients through
  BatchNorm. LayerNorm gave us nothing empirically and was dropped.
- **Windows console encoding.** Sweep scripts print ASCII only because
  the default cp1252 codepage can't encode `ε`, `α`, `∞`. New prints
  should follow that or set `PYTHONIOENCODING=utf-8`.
- **`signed.rawTransaction` vs `signed.raw_transaction`.** Different
  versions of `eth-account` expose one or the other. `bridge/write_score.py`
  handles both via `getattr`.
- **EIP-55 checksum.** `Web3.to_checksum_address(...)` before passing
  addresses to `web3` calls; the underwriting service hands clean
  checksum-addressed strings to the bridge automatically.
- **Bash tool on Windows is git-bash.** POSIX syntax only — no
  PowerShell `if ($?) { ... }` or `$env:VAR`. `&&` chains, `if [ $? = 0 ]; then ...; fi`.
- **`metadataBase` for OG images.** Without it, Next.js emits
  `http://localhost:3000/og-image.png` in the OG tags. Set
  `metadataBase: new URL("https://your-domain")` in
  `dashboard/src/app/layout.tsx` before Vercel deploy.
- **Newsreader font warning during `next build`.** Cosmetic — Next has
  no metrics override for that font. Ignorable.
