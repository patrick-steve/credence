"""Headline three-config run (centralized vs FedAvg vs DP-FedAvg).

This is the spec's baseline result. It uses the default (age-sorted) partition
and a single seed. The full research artifacts (epsilon sweep, multi-seed,
non-IID sweep) live under `experiments/`.

Writes a partial results dict to `fl/results_baseline.json`. The final
`fl/results.json` consumed by the dashboard is produced by
`experiments/aggregate.py`, which merges this with the sweep outputs.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import torch

from fl.data_loader import (
    load_concat, load_holdout, load_holdout_with_groups, load_partition, load_scaler,
)
from fl.fairness import calibration_by_group, fairness_report
from fl.federated import RoundRecord, fedavg, train_centralized
from fl.model import predict_proba, score_from_prob

# ---------------------------------------------------------------------------
# Hyperparameters (kept conservative so DP doesn't collapse the AUC)
# ---------------------------------------------------------------------------

ROUNDS = 15
LOCAL_EPOCHS = 1
BATCH_SIZE = 256
LR = 1e-3

# Mid-range epsilon: privacy budget tight enough to be meaningful, loose enough
# to leave AUC competitive. The DP sweep in experiments/ explores wider range.
DP_TARGET_EPSILON = 8.0
DP_TARGET_DELTA = 1e-5
DP_MAX_GRAD_NORM = 1.0

SEED = 0
PARTITION = "default"

OUT_PATH = Path(__file__).resolve().parent / "results_baseline.json"
CHECKPOINT_PATH = Path(__file__).resolve().parent / "model_checkpoint.pt"
BORROW_THRESHOLD = 600


def _history_to_json(h: list[RoundRecord]) -> list[dict]:
    return [{"round": r.round, "auc": r.auc, "accuracy": r.accuracy, "epsilons": r.epsilons} for r in h]


def _generate_borrower_demo(
    pick_model,
    dp_model,
    X_test: np.ndarray,
    y_test: np.ndarray,
    n: int = 10,
    seed: int = SEED,
) -> list[dict]:
    """Pick borrowers using `pick_model` (typically FedAvg, since it has a
    wide prediction spread) and report *both* its score and the DP model's
    score per borrower.

    Why two models: under ε≈8 DP, the maximum predicted default probability
    on this dataset is ~0.32, so a fixed threshold calibrated on a non-DP
    model becomes inert. Surfacing both scores per borrower makes the
    compression visible without changing the threshold.

    Synthetic addresses are deterministic from a seeded RNG; they are never
    private keys.
    """
    rng = np.random.default_rng(seed)
    pick_probs = predict_proba(pick_model, X_test)
    dp_probs = predict_proba(dp_model, X_test)

    order = np.argsort(pick_probs)
    picks_low = order[: n // 2].tolist()
    picks_high = order[-(n - n // 2):].tolist()
    picks = picks_low + picks_high

    borrowers: list[dict] = []
    for i, idx in enumerate(picks):
        p_pick = float(pick_probs[idx])
        p_dp = float(dp_probs[idx])
        addr = "0x" + bytes(rng.integers(0, 256, size=20).tolist()).hex()
        borrowers.append({
            "address": addr,
            "true_label": int(y_test[idx]),
            "prob_default_fedavg": p_pick,
            "prob_default_dp": p_dp,
            "score_fedavg": int(score_from_prob(p_pick)),
            "score_dp": int(score_from_prob(p_dp)),
            # The on-chain score is the deployed DP model's verdict
            "prob_default": p_dp,
            "score": int(score_from_prob(p_dp)),
            "tag": "low_risk" if i < n // 2 else "high_risk",
        })
    return borrowers


def main() -> None:
    scaler = load_scaler()
    test_set = load_holdout(scaler)
    banks = load_partition(PARTITION, scaler)
    X_full, y_full = load_concat(PARTITION, scaler)

    print(f"partition='{PARTITION}'  banks={len(banks)}  total_train={len(X_full)}  test={len(test_set[0])}")

    results: dict = {
        "config": {
            "partition": PARTITION,
            "rounds": ROUNDS,
            "local_epochs": LOCAL_EPOCHS,
            "batch_size": BATCH_SIZE,
            "lr": LR,
            "dp_target_epsilon": DP_TARGET_EPSILON,
            "dp_target_delta": DP_TARGET_DELTA,
            "dp_max_grad_norm": DP_MAX_GRAD_NORM,
            "seed": SEED,
        },
        "results": {},
    }

    # 1) Centralized
    print("\n[1/3] Centralized ...")
    t0 = time.time()
    cent_model, cent_hist = train_centralized(
        X_full, y_full, test_set,
        epochs=ROUNDS, batch_size=BATCH_SIZE, lr=LR, seed=SEED,
    )
    cent_t = time.time() - t0
    results["results"]["centralized"] = {
        "auc": cent_hist[-1].auc,
        "accuracy": cent_hist[-1].accuracy,
        "history": _history_to_json(cent_hist),
        "wall_time_sec": cent_t,
    }
    print(f"  AUC={cent_hist[-1].auc:.4f}  ACC={cent_hist[-1].accuracy:.4f}  ({cent_t:.1f}s)")

    # 2) FedAvg (no DP)
    print("\n[2/3] FedAvg (no DP) ...")
    t0 = time.time()
    fed_model, fed_hist, _ = fedavg(
        banks, test_set,
        rounds=ROUNDS, local_epochs=LOCAL_EPOCHS, batch_size=BATCH_SIZE, lr=LR,
        dp=False, seed=SEED,
    )
    fed_t = time.time() - t0
    results["results"]["fedavg"] = {
        "auc": fed_hist[-1].auc,
        "accuracy": fed_hist[-1].accuracy,
        "history": _history_to_json(fed_hist),
        "wall_time_sec": fed_t,
    }
    print(f"  AUC={fed_hist[-1].auc:.4f}  ACC={fed_hist[-1].accuracy:.4f}  ({fed_t:.1f}s)")

    # 3) DP-FedAvg
    print("\n[3/3] DP-FedAvg (target eps={:.1f}) ...".format(DP_TARGET_EPSILON))
    t0 = time.time()
    dp_model, dp_hist, dp_eps = fedavg(
        banks, test_set,
        rounds=ROUNDS, local_epochs=LOCAL_EPOCHS, batch_size=BATCH_SIZE, lr=LR,
        dp=True,
        target_epsilon=DP_TARGET_EPSILON,
        target_delta=DP_TARGET_DELTA,
        max_grad_norm=DP_MAX_GRAD_NORM,
        seed=SEED,
    )
    dp_t = time.time() - t0
    results["results"]["dp_fedavg"] = {
        "auc": dp_hist[-1].auc,
        "accuracy": dp_hist[-1].accuracy,
        "epsilon": dp_eps,
        "history": _history_to_json(dp_hist),
        "wall_time_sec": dp_t,
    }
    print(f"  AUC={dp_hist[-1].auc:.4f}  ACC={dp_hist[-1].accuracy:.4f}  eps={dp_eps:.2f}  ({dp_t:.1f}s)")

    # 4) Demo borrowers — pick using FedAvg (wider prediction spread) and
    # report both FedAvg and DP-FedAvg scores per borrower. The on-chain
    # `score` field is DP-FedAvg's verdict (the deployed model).
    results["borrowers"] = _generate_borrower_demo(fed_model, dp_model, *test_set)

    # 5) Fair-lending analysis on the holdout for each config.
    #    Computed against the synthetic protected attribute; the model never
    #    saw it as a feature, so any disparity comes from correlations between
    #    the FEATURES it did see and the protected attribute.
    _, y_g, groups = load_holdout_with_groups(scaler)
    fairness: dict = {}
    for label, model in (("centralized", cent_model), ("fedavg", fed_model), ("dp_fedavg", dp_model)):
        probs = predict_proba(model, test_set[0])
        scores = score_from_prob(probs)
        rep = fairness_report(scores, y_g, groups, threshold=BORROW_THRESHOLD)
        fairness[label] = rep.to_dict()
    fairness["calibration_dp_fedavg"] = calibration_by_group(
        score_from_prob(predict_proba(dp_model, test_set[0])),
        y_g, groups, bins=8,
    )
    results["fairness"] = fairness

    # 6) Save the DP-FedAvg model checkpoint so the underwriting service can
    # load it without retraining.
    torch.save({
        "state_dict": dp_model.state_dict(),
        "config": results["config"],
        "epsilon": dp_eps,
    }, CHECKPOINT_PATH)
    print(f"wrote checkpoint {CHECKPOINT_PATH}")

    with OUT_PATH.open("w") as f:
        json.dump(results, f, indent=2)
    print(f"\nwrote {OUT_PATH}")

    # Sanity check banner
    cauc = results["results"]["centralized"]["auc"]
    fauc = results["results"]["fedavg"]["auc"]
    dauc = results["results"]["dp_fedavg"]["auc"]
    print(f"\nSummary:  centralized={cauc:.4f}  fedavg={fauc:.4f}  dp_fedavg={dauc:.4f}  (eps={dp_eps:.2f})")
    fr = fairness["dp_fedavg"]
    print(f"Fair-lending (DP-FedAvg @ {BORROW_THRESHOLD}):  DI ratio={fr['demographic_parity_ratio']:.3f}  80%-rule={'PASS' if fr['disparate_impact_passes_80_rule'] else 'FAIL'}")


if __name__ == "__main__":
    main()
