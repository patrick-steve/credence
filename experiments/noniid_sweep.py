"""Non-IID severity sweep: FedAvg + DP-FedAvg on Dirichlet partitions.

For each Dirichlet alpha (smaller = more skewed), run FedAvg and DP-FedAvg
once. The expected story: as alpha grows (more IID), FL closes more of the
gap to centralized; under small alpha, both FL configs degrade and DP
worsens things further.

Output: experiments/_runs/noniid_sweep.json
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


ALPHAS = [0.1, 0.5, 1.0, 10.0]
SEED = 0
OUT = RUNS_DIR / "noniid_sweep.json"


def main() -> None:
    scaler = load_scaler()
    test_set = load_holdout(scaler)

    results = {
        "alphas": ALPHAS,
        "seed": SEED,
        "rounds": ROUNDS,
        "dp_target_epsilon": DP_DEFAULT_EPS,
        "by_alpha": {},
    }

    # Reference: centralized on the *default* training pool, since the train
    # pool itself is identical across alphas (only the per-bank splits change).
    X_full, y_full = load_concat("default", scaler)
    print("[reference] centralized on full train pool ...")
    t0 = time.time()
    _, cent_hist = train_centralized(
        X_full, y_full, test_set,
        epochs=ROUNDS, batch_size=BATCH_SIZE, lr=LR, seed=SEED,
    )
    results["centralized_reference"] = {
        "auc": cent_hist[-1].auc, "accuracy": cent_hist[-1].accuracy,
        "wall_time_sec": time.time() - t0,
    }
    print(f"  AUC={cent_hist[-1].auc:.4f}")

    for alpha in ALPHAS:
        partition = f"dirichlet_{alpha}"
        banks = load_partition(partition, scaler)
        print(f"\n=== alpha={alpha}  bank_sizes={[len(b[0]) for b in banks]} ===")

        t0 = time.time()
        _, hist, _ = fedavg(
            banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
            batch_size=BATCH_SIZE, lr=LR, dp=False, seed=SEED,
        )
        fed_entry = {
            "auc": hist[-1].auc, "accuracy": hist[-1].accuracy,
            "wall_time_sec": time.time() - t0,
        }
        print(f"  fedavg:     AUC={hist[-1].auc:.4f}")

        t0 = time.time()
        _, hist, eps = fedavg(
            banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
            batch_size=BATCH_SIZE, lr=LR,
            dp=True,
            target_epsilon=DP_DEFAULT_EPS,
            target_delta=DP_TARGET_DELTA,
            max_grad_norm=DP_MAX_GRAD_NORM,
            seed=SEED,
        )
        dp_entry = {
            "auc": hist[-1].auc, "accuracy": hist[-1].accuracy, "epsilon": eps,
            "wall_time_sec": time.time() - t0,
        }
        print(f"  dp_fedavg:  AUC={hist[-1].auc:.4f}  eps={eps:.2f}")

        results["by_alpha"][str(alpha)] = {"fedavg": fed_entry, "dp_fedavg": dp_entry}

    save_json(results, OUT)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
