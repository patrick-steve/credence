"""Shared helpers across sweeps."""

from __future__ import annotations

import json
import warnings
from pathlib import Path

# Suppress Opacus and torch's expected warnings during sweep runs so logs stay readable
warnings.filterwarnings("ignore", category=UserWarning)


RUNS_DIR = Path(__file__).resolve().parent / "_runs"
RUNS_DIR.mkdir(parents=True, exist_ok=True)


# Tuning knobs reused by every sweep — keeping these identical to the headline
# config makes the cross-experiment numbers directly comparable.
ROUNDS = 15
LOCAL_EPOCHS = 1
BATCH_SIZE = 256
LR = 1e-3

DP_DEFAULT_EPS = 8.0
DP_TARGET_DELTA = 1e-5
DP_MAX_GRAD_NORM = 1.0


def save_json(obj, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w") as f:
        json.dump(obj, f, indent=2)


def history_to_json(h) -> list[dict]:
    return [{"round": r.round, "auc": r.auc, "accuracy": r.accuracy, "epsilons": r.epsilons} for r in h]
