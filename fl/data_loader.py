"""Read partitioned CSVs and apply the shared scaler."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from data.schema import FEATURES, LABEL, PROTECTED_ATTR
from fl.model import Scaler


PARTITIONS_DIR = Path(__file__).resolve().parent.parent / "data" / "partitions"


def load_holdout(scaler: Scaler) -> tuple[np.ndarray, np.ndarray]:
    df = pd.read_csv(PARTITIONS_DIR / "holdout_test.csv")
    X = scaler.transform(df[FEATURES].to_numpy(dtype=np.float32))
    y = df[LABEL].to_numpy(dtype=np.float32)
    return X, y


def load_holdout_with_groups(scaler: Scaler) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Same as load_holdout but also returns the protected-attribute column.

    The group array is NEVER passed to the model — it's used downstream for
    disparate-impact and demographic-parity analysis.
    """
    df = pd.read_csv(PARTITIONS_DIR / "holdout_test.csv")
    X = scaler.transform(df[FEATURES].to_numpy(dtype=np.float32))
    y = df[LABEL].to_numpy(dtype=np.float32)
    g = df[PROTECTED_ATTR].to_numpy(dtype=np.int64)
    return X, y, g


def load_partition(name: str, scaler: Scaler) -> list[tuple[np.ndarray, np.ndarray]]:
    """Load a partition directory like 'default' or 'dirichlet_0.5'.

    Returns a list of (X, y) per bank in alphabetical order (bank_a, bank_b, bank_c).
    """
    dir_path = PARTITIONS_DIR / name
    bank_files = sorted(dir_path.glob("bank_*.csv"))
    if not bank_files:
        raise FileNotFoundError(f"no bank_*.csv under {dir_path}")
    banks: list[tuple[np.ndarray, np.ndarray]] = []
    for p in bank_files:
        df = pd.read_csv(p)
        X = scaler.transform(df[FEATURES].to_numpy(dtype=np.float32))
        y = df[LABEL].to_numpy(dtype=np.float32)
        banks.append((X, y))
    return banks


def load_concat(name: str, scaler: Scaler) -> tuple[np.ndarray, np.ndarray]:
    """For centralized: union of all banks in a partition."""
    banks = load_partition(name, scaler)
    X = np.concatenate([b[0] for b in banks], axis=0)
    y = np.concatenate([b[1] for b in banks], axis=0)
    return X, y


def load_scaler() -> Scaler:
    return Scaler.load(PARTITIONS_DIR / "scaler.json")
