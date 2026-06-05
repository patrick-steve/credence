# XRPL Federated Credit Scoring — Implementation Spec (v3, Claude Code handoff)

## Purpose
This document is the build specification for an autonomous agent (Claude Code). It is self-contained: an agent should be able to build the entire system from this file plus the human-in-the-loop steps below. Read the whole file before starting.

## What we are building (one paragraph)
Three private off-chain institutions ("banks") jointly train a credit-default model via federated learning without sharing raw data. Differential privacy (DP-SGD) bounds any single record's influence and yields a reported epsilon. The trained model runs off-chain and produces per-borrower scores; an oracle script writes those scores into a smart contract on an EVM chain (local Anvil for development, XRPL EVM testnet for the real demo); a lending gate reads the score on-chain to allow or deny a mock loan. The headline result is a three-way comparison — centralized vs FedAvg vs DP-FedAvg — of accuracy against privacy.

## The model is never on-chain
The model runs off-chain. Only its outputs are written on-chain. Three tiers:
- **Model serving (off-chain):** a batch inference step produces scores into `fl/results.json`. (Optional FastAPI `/score` route in `serve/`.)
- **Oracle (off-chain → on-chain):** `bridge/write_score.py` writes scores into the contract via signed transactions. This is a trusted, centralized oracle — the project's named trust boundary.
- **On-chain API (the contract):** `CreditRegistry`'s public functions are the API; the ABI is the schema. `view` calls are reads, transactions are writes.

---

## AGENT OPERATING INSTRUCTIONS (read before building)
1. Build strictly phase by phase. Run each phase's **Verify** block and confirm it passes before moving on.
2. `git init` at the start; commit after each phase passes, with a message naming the phase.
3. Develop and verify the entire on-chain loop against a **local Anvil chain** (`anvil` ships with Foundry and prints ten funded accounts + private keys on startup). This needs no faucet and no human. The XRPL EVM testnet deploy is a human step done at the end.
4. Use **synthetic data only** (specified below). Do not attempt to download Kaggle/UCI datasets or anything requiring credentials.
5. Hard prohibitions: do **not** Dockerize anything; do **not** attempt on-chain model inference; do **not** commit `.env` or any private key; do **not** use BatchNorm in the model (Opacus rejects it).
6. Keep DP noise mild — target a single-digit-to-low-tens epsilon and a modest AUC drop. A collapsed DP curve is a failure, not a result.
7. If a phase's Verify block fails twice, stop and report the exact error and what you tried. Do not rearchitect or thrash.
8. Prefer the hand-rolled FedAvg loop specified below over a framework. It is transparent, version-proof, and integrates cleanly with Opacus. (Flower is an acceptable alternative producing the same result; the writeup is unchanged either way.)

## HUMAN-IN-THE-LOOP STEPS (Patrick does these; the agent cannot)
- **A. Local dev: nothing.** Anvil provides funded keys; the agent builds and verifies end to end without you.
- **B. Real testnet demo (after the agent reports the Anvil build green):**
  1. Create a wallet, add XRPL EVM testnet to MetaMask (RPC `https://rpc.testnet.xrplevm.org`, chain ID `1449000`), get test XRP from `faucet.xrplevm.org`.
  2. Put the funded `PRIVATE_KEY`, `RPC_URL=https://rpc.testnet.xrplevm.org`, `CHAIN_ID=1449000` into `.env`.
  3. Run the deploy script once against testnet, paste the printed `CONTRACT_ADDRESS` into `.env`, rerun the bridge. Done.

---

## Locked decisions (do not relitigate)
- Model: small PyTorch MLP. No BatchNorm.
- FL: hand-rolled FedAvg, three clients (banks), in-process. No Docker.
- Privacy: Opacus DP-SGD inside each client's local training; report epsilon from the accountant.
- Data: synthetic, shaped to the schema below, split into three non-IID shards.
- On-chain: EVM. Anvil for dev, XRPL EVM testnet for the demo. Solidity 0.8.20, simple stored-owner check (no OpenZeppelin).
- Dashboard: Streamlit.
- Score encoding: predicted probability → integer 300–850 (`score = round(300 + prob*550)`), fits `uint16`. Borrow threshold default 600.

## Repo structure
```
xrpl-fl-credit/
├── README.md
├── DESIGN.md
├── PLAN.md
├── .env.example
├── .gitignore                # must include .env
├── requirements.txt
├── data/
│   ├── schema.py
│   ├── generate_banks.py
│   └── partitions/           # bank_a.csv, bank_b.csv, bank_c.csv
├── fl/
│   ├── model.py              # MLP + scaler helpers
│   ├── federated.py          # train_local, fedavg, weighted_average, clean_state_dict
│   ├── run_experiments.py    # runs 3 configs -> results.json
│   └── results.json
├── contracts/
│   ├── src/CreditRegistry.sol
│   ├── script/Deploy.s.sol
│   └── foundry.toml
├── bridge/
│   └── write_score.py
├── serve/                    # OPTIONAL
│   └── api.py
└── dashboard/
    └── app.py
```

## Environment setup

`requirements.txt` (use these as minimums; let the resolver pick compatible versions):
```
torch>=2.2
opacus>=1.5
scikit-learn>=1.4
pandas>=2.0
numpy>=1.26
web3>=6.15
python-dotenv>=1.0
streamlit>=1.30
plotly>=5.18
# optional API
fastapi>=0.110
uvicorn>=0.27
```

Foundry: `curl -L https://foundry.paradigm.xyz | bash && foundryup` (provides `forge`, `cast`, `anvil`).

`.env.example`:
```
# Local dev (Anvil). Use the FIRST account key Anvil prints on startup.
RPC_URL=http://127.0.0.1:8545
CHAIN_ID=31337
PRIVATE_KEY=<anvil_first_account_private_key>
CONTRACT_ADDRESS=
# For the real demo, swap RPC_URL=https://rpc.testnet.xrplevm.org, CHAIN_ID=1449000,
# PRIVATE_KEY=<your funded testnet key>, then redeploy and paste CONTRACT_ADDRESS.
```

`.gitignore` must contain `.env`, `__pycache__/`, `contracts/out/`, `contracts/cache/`, `*.csv` under `data/partitions/` is optional.

## The contract — `contracts/src/CreditRegistry.sol`
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CreditRegistry {
    address public owner;
    mapping(address => uint16) private scores;
    mapping(address => bool) public hasScore;

    event ScoreSet(address indexed user, uint16 score);

    error NotOwner();
    error LengthMismatch();

    constructor() { owner = msg.sender; }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setScore(address user, uint16 score) external onlyOwner {
        scores[user] = score;
        hasScore[user] = true;
        emit ScoreSet(user, score);
    }

    function batchSetScore(address[] calldata users, uint16[] calldata scores_) external onlyOwner {
        if (users.length != scores_.length) revert LengthMismatch();
        for (uint256 i = 0; i < users.length; i++) {
            scores[users[i]] = scores_[i];
            hasScore[users[i]] = true;
            emit ScoreSet(users[i], scores_[i]);
        }
    }

    function getScore(address user) external view returns (uint16) { return scores[user]; }

    function canBorrow(address user, uint16 threshold) external view returns (bool) {
        return hasScore[user] && scores[user] >= threshold;
    }
}
```

## Shared schema — `data/schema.py`
```python
FEATURES = [
    "revolving_utilization",  # float, 0..1.5
    "age",                    # int, 18..90
    "num_late_30_59",         # int, small
    "debt_ratio",             # float, >=0
    "monthly_income",         # float, lognormal-ish
    "num_open_credit_lines",  # int, small
    "num_late_90",            # int, small
    "num_dependents",         # int, 0..6
]
LABEL = "label"               # 1 = serious delinquency, 0 = not
```

## FedAvg + DP specification (the only algorithmically tricky part)

**Model (`fl/model.py`):** MLP `8 -> 32 -> 16 -> 1`, ReLU between layers, raw logit output, `BCEWithLogitsLoss`. No BatchNorm (Opacus rejects it); LayerNorm or none. Standardize features with a `StandardScaler` fit on the centralized training split and reused everywhere (save it).

**Hand-rolled FedAvg (`fl/federated.py`):**
```
fedavg(bank_datasets, rounds=R, local_epochs=E, dp=False):
    global = new_model()
    for r in range(R):
        states, sizes = [], []
        for (X_train, y_train) in bank_datasets:
            local = new_model(); local.load_state_dict(global.state_dict())
            train_local(local, X_train, y_train, epochs=E, dp=dp)
            states.append(clean_state_dict(local, dp)); sizes.append(len(X_train))
        global.load_state_dict(weighted_average(states, sizes))
        record(round=r, auc=evaluate(global, test_set))
    return global
```
- `weighted_average`: per parameter key, sum(state[k] * n_i) / sum(n_i).
- `train_local(dp=False)`: standard SGD/Adam loop.
- `train_local(dp=True)`: wrap with Opacus before training:
  ```
  pe = PrivacyEngine()
  model, optimizer, loader = pe.make_private_with_epsilon(
      module=model, optimizer=optimizer, data_loader=loader,
      target_epsilon=TARGET_EPS, target_delta=1e-5,
      epochs=E, max_grad_norm=1.0)
  # train...
  eps = pe.get_epsilon(1e-5)   # report this
  ```
- **Opacus gotcha:** Opacus wraps the model in `GradSampleModule`, which prefixes every state_dict key with `_module.`. `clean_state_dict(local, dp=True)` must strip that prefix so DP and non-DP state_dicts have identical keys before averaging. Set `TARGET_EPS` in the single-digit-to-low-tens range; if AUC collapses, raise epsilon / lower noise.

**Three configs (`fl/run_experiments.py`):**
1. Centralized: concatenate the three banks, train one model. No DP, no federation.
2. FedAvg: `fedavg(..., dp=False)`.
3. DP-FedAvg: `fedavg(..., dp=True)`, record epsilon.

Write `fl/results.json`:
```
{
  "centralized": {"auc": ..., "acc": ...},
  "fedavg":      {"auc": ..., "acc": ..., "rounds": [{"round":0,"auc":...}, ...]},
  "dp_fedavg":   {"auc": ..., "acc": ..., "epsilon": ..., "rounds": [...]},
  "borrowers":   [{"address": "0x...", "prob": 0.8, "score": 740}, ...]   // a handful for the demo
}
```

---

## Phase 0 — Setup + de-risk (hours 0–3)
- Create repo skeleton, `.gitignore` (with `.env`), `requirements.txt`, virtualenv, `pip install`.
- Install Foundry; `forge init` inside `contracts/` (or set up `foundry.toml` manually).
- Start `anvil` in the background; copy its first account key into `.env`.
- Deploy a trivial `SimpleStorage` to Anvil with `forge script` to confirm the toolchain.

**Verify:** `forge --version` succeeds; `python -c "import torch, opacus, web3, sklearn"` succeeds; `cast call <SimpleStorage> "..."` returns the stored value from Anvil.

## Phase 1 — Data (hours 3–6)
- `schema.py` as above.
- `generate_banks.py`: use `sklearn.datasets.make_classification(n_samples~30000, n_features=8, n_informative=6, weights=[0.88,0.12], random_state=...)`, then rescale each column into the plausible range noted in the schema and cast count columns to ints. Create non-IID shards: e.g. sort by `age` and slice into three banks, or draw three shards with different class weights and income distributions. Write `bank_a.csv`, `bank_b.csv`, `bank_c.csv`.

**Verify:** three CSVs exist with identical columns matching `FEATURES + [LABEL]`; print per-bank row count and class balance (each between ~5% and ~30% positive).

## Phase 2 — FL + the contribution (hours 6–14)
- Implement `model.py`, `federated.py`, `run_experiments.py` per the spec above.
- Tune `TARGET_EPS` / `noise` so DP-FedAvg AUC is within a few points of FedAvg.

**Verify:** running `run_experiments.py` writes `results.json` containing all three configs with numeric `auc`, a numeric `epsilon` under `dp_fedavg`, a non-empty `borrowers` list, and `dp_fedavg.auc > 0.6` (not collapsed) while `centralized.auc >= fedavg.auc` approximately (allow small noise).

## Phase 3 — On-chain loop (hours 14–19)
- Write `CreditRegistry.sol` (above) and `Deploy.s.sol`; deploy to Anvil; record `CONTRACT_ADDRESS` in `.env`.
- `bridge/write_score.py`: load `.env` + the contract ABI from `contracts/out/`, read `results.json`, `batchSetScore` the borrowers (print tx hashes), then `canBorrow(addr, 600)` for a high- and a low-score borrower and print the results. Optional: also read a native on-chain signal (`web3.eth.get_transaction_count(addr)`, `web3.eth.get_balance(addr)`) and combine it with the score in the printed decision.

**Verify:** bridge prints tx hashes; `canBorrow` returns `True` for a >=600 borrower and `False` for a <600 borrower; `getScore` matches `results.json`.

## (rest block, ~hour 19)

## Phase 4 — Dashboard (hours 19–25)
- `dashboard/app.py` (Streamlit) reads `results.json` and queries the contract via web3. Panels: three training nodes ("local training, weights only"); convergence curves for FedAvg and DP-FedAvg; headline AUC bar chart of the three configs with epsilon labelled; final scores table; on-chain gate panel (borrower, score, tx hash, allow/deny).

**Verify:** `streamlit run dashboard/app.py` launches without error and every panel renders with real data. (UI cannot be fully headless-verified; confirm no import/runtime error and that data loads.)

## Phase 5 — Writeup + README + capture (hours 25–30)
- `README.md`: what it is, architecture sketch, exact run order (anvil → generate_banks → run_experiments → deploy → bridge → streamlit), and a real-vs-simulated section (real: FL, DP, the deployed contract, on-chain calls; simulated: synthetic bank data, the lending pool).
- `DESIGN.md` (the document the committee reads most closely):
  - Why FL across private institutions; why on-chain data is **not** a training input (it is public — nothing to protect); why an MLP not XGBoost; why DP-SGD; why this EVM/XRPL setup.
  - The serving architecture: off-chain model, oracle bridge, contract-as-API.
  - The privacy-utility result with the epsilon, and what it implies.
  - Gap analysis: on-chain credit is thin-file; ZK attestation needs a trusted pre-existing score; FL credit never reaches the chain — and where this sits among them.
  - Honest limitation: FL moves trust from the data layer to the oracle that writes the score; verifiable FL (on-chain aggregation, proofs of correct training) is the next step.
- Record a 2–3 minute screen capture as a backup demo.

**Verify:** a fresh clone, following the README run order, reproduces `results.json`, a deployed contract, and the dashboard. `README.md` and `DESIGN.md` are non-empty and cover the sections above.

---

## The cut-line (if behind, cut downward, never up)
1. Optional native on-chain signal in the gate.
2. Dashboard interactivity (static matplotlib PNGs instead of Streamlit).
3. Batch writes collapse to a single demo borrower.

**Uncuttable spine:** the three-config result with a reported epsilon; one score written on-chain with a real tx hash; the gate flipping allow/deny; the writeup.

## Time ledger
| Phase | Hours | Output |
|---|---|---|
| 0 Setup + de-risk | 0–3 | toolchain + Anvil green |
| 1 Data | 3–6 | three bank partitions |
| 2 FL + DP | 6–14 | results.json, the headline |
| 3 On-chain | 14–19 | scores on-chain via oracle, gate works |
| (rest) | ~19 | functioning brain |
| 4 Dashboard | 19–25 | live panels |
| 5 Writeup + README | 25–30 | the artifact that wins it |
