"""Privacy-utility curve: DP-FedAvg at several target epsilons + FedAvg (eps=inf) baseline.

All runs on the default partition, single seed. Records the achieved epsilon
from the Opacus accountant (which may differ slightly from the target) plus
final AUC/accuracy.

Output: experiments/_runs/eps_sweep.json
"""

from __future__ import annotations

import time
from pathlib import Path

from experiments._common import (
    BATCH_SIZE, DP_MAX_GRAD_NORM, DP_TARGET_DELTA, LOCAL_EPOCHS, LR, ROUNDS,
    RUNS_DIR, history_to_json, save_json,
)
from fl.data_loader import load_holdout, load_partition, load_scaler
from fl.federated import fedavg


TARGET_EPSILONS = [1.0, 3.0, 8.0, 30.0]
SEED = 0
PARTITION = "default"

OUT = RUNS_DIR / "eps_sweep.json"


def main() -> None:
    scaler = load_scaler()
    test_set = load_holdout(scaler)
    banks = load_partition(PARTITION, scaler)

    results = {"partition": PARTITION, "seed": SEED, "rounds": ROUNDS, "runs": []}

    # FedAvg as the ε=inf baseline
    print("[eps=inf] FedAvg (no DP) ...")
    t0 = time.time()
    _, hist, _ = fedavg(
        banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
        batch_size=BATCH_SIZE, lr=LR, dp=False, seed=SEED,
    )
    dt = time.time() - t0
    results["runs"].append({
        "target_epsilon": None,  # inf
        "achieved_epsilon": None,
        "auc": hist[-1].auc,
        "accuracy": hist[-1].accuracy,
        "history": history_to_json(hist),
        "wall_time_sec": dt,
    })
    print(f"  AUC={hist[-1].auc:.4f}  ACC={hist[-1].accuracy:.4f}  ({dt:.1f}s)")

    for target_eps in TARGET_EPSILONS:
        print(f"[eps~{target_eps:.1f}] DP-FedAvg ...")
        t0 = time.time()
        _, hist, achieved_eps = fedavg(
            banks, test_set, rounds=ROUNDS, local_epochs=LOCAL_EPOCHS,
            batch_size=BATCH_SIZE, lr=LR,
            dp=True,
            target_epsilon=target_eps,
            target_delta=DP_TARGET_DELTA,
            max_grad_norm=DP_MAX_GRAD_NORM,
            seed=SEED,
        )
        dt = time.time() - t0
        results["runs"].append({
            "target_epsilon": target_eps,
            "achieved_epsilon": achieved_eps,
            "auc": hist[-1].auc,
            "accuracy": hist[-1].accuracy,
            "history": history_to_json(hist),
            "wall_time_sec": dt,
        })
        print(f"  AUC={hist[-1].auc:.4f}  ACC={hist[-1].accuracy:.4f}  eps={achieved_eps:.2f}  ({dt:.1f}s)")

    save_json(results, OUT)
    print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
