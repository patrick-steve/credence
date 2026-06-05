"""Multi-seed runs to quantify per-config variance.

Each of {centralized, fedavg, dp_fedavg @ ε=8} run across SEEDS seeds. Reports
per-seed AUCs so the dashboard can plot mean ± std.

Output: experiments/_runs/seed_runs.json
"""

from __future__ import annotations

import time
from pathlib import Path

from experiments._common import (
    BATCH_SIZE, DP_DEFAULT_EPS, DP_MAX_GRAD_NORM, DP_TARGET_DELTA,
    LOCAL_EPOCHS, LR, ROUNDS, RUNS_DIR, save_json,
)
from fl.data_loader import load_concat, load_holdout, load_partition, load_scaler
from fl.federated import fedavg, train_centralized


SEEDS = [0, 1, 2, 3, 4]
PARTITION = "default"
OUT = RUNS_DIR / "seed_runs.json"


def main() -> None:
    scaler = load_scaler()
    test_set = load_holdout(scaler)
    banks = load_partition(PARTITION, scaler)
    X_full, y_full = load_concat(PARTITION, scaler)

    results = {
        "partition": PARTITION,
        "rounds": ROUNDS,
        "dp_target_epsilon": DP_DEFAULT_EPS,
        "seeds": SEEDS,
        "centralized": [],
        "fedavg": [],
        "dp_fedavg": [],
    }

    for seed in SEEDS:
        print(f"\n=== seed={seed} ===")

        t0 = time.time()
        _, hist = train_centralized(
            X_full, y_full, test_set,
            epochs=ROUNDS, batch_size=BATCH_SIZE, lr=LR, seed=seed,
        )
        results["centralized"].append({
            "seed": seed, "auc": hist[-1].auc, "accuracy": hist[-1].accuracy,
            "wall_time_sec": time.time() - t0,
        })
        print(f"  centralized:  AUC={hist[-1].auc:.4f}")

        t0 = time.time()
        _, hist, _ = fedavg(
            banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
            batch_size=BATCH_SIZE, lr=LR, dp=False, seed=seed,
        )
        results["fedavg"].append({
            "seed": seed, "auc": hist[-1].auc, "accuracy": hist[-1].accuracy,
            "wall_time_sec": time.time() - t0,
        })
        print(f"  fedavg:       AUC={hist[-1].auc:.4f}")

        t0 = time.time()
        _, hist, eps = fedavg(
            banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
            batch_size=BATCH_SIZE, lr=LR,
            dp=True,
            target_epsilon=DP_DEFAULT_EPS,
            target_delta=DP_TARGET_DELTA,
            max_grad_norm=DP_MAX_GRAD_NORM,
            seed=seed,
        )
        results["dp_fedavg"].append({
            "seed": seed, "auc": hist[-1].auc, "accuracy": hist[-1].accuracy,
            "epsilon": eps, "wall_time_sec": time.time() - t0,
        })
        print(f"  dp_fedavg:    AUC={hist[-1].auc:.4f}  eps={eps:.2f}")

    save_json(results, OUT)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
