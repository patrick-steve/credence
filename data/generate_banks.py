"""Generate synthetic federated credit data.

Produces:
  data/partitions/default/bank_{a,b,c}.csv  — age-sorted non-IID split
  data/partitions/dirichlet_<alpha>/bank_{a,b,c}.csv — Dirichlet label-skew partitions
  data/partitions/holdout_test.csv — shared evaluation set (never federated)
  data/partitions/scaler.json — feature mean/scale fitted on the global train pool

The default partition powers the headline three-config result. The Dirichlet
partitions feed the non-IID ablation sweep.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.datasets import make_classification
from sklearn.preprocessing import StandardScaler

from data.schema import COLUMNS_WITH_PROTECTED, FEATURES, LABEL, PROTECTED_ATTR

# ---------------------------------------------------------------------------
# Synthetic raw generation
# ---------------------------------------------------------------------------

N_SAMPLES = 30_000
N_BANKS = 3
HOLDOUT_FRAC = 0.20  # 20% global holdout used as the shared test set
GLOBAL_SEED = 7

DIRICHLET_ALPHAS = [0.1, 0.5, 1.0, 10.0]


def _raw_make_classification(seed: int) -> pd.DataFrame:
    X, y = make_classification(
        n_samples=N_SAMPLES,
        n_features=len(FEATURES),
        n_informative=6,
        n_redundant=1,
        n_repeated=0,
        n_clusters_per_class=2,
        weights=[0.88, 0.12],
        flip_y=0.02,
        class_sep=1.1,
        random_state=seed,
    )
    df = pd.DataFrame(X, columns=FEATURES)

    # Rescale per-column from the unit-ish space sklearn returns into ranges
    # consistent with the GiveMeSomeCredit schema. The ordering is informational
    # only — the model sees standardized features.
    rng = np.random.default_rng(seed)

    def _rescale(col: str, lo: float, hi: float, integer: bool = False) -> None:
        v = df[col].to_numpy()
        v = (v - v.min()) / (v.max() - v.min() + 1e-9)
        v = lo + v * (hi - lo)
        if integer:
            v = np.round(v).astype(int)
        df[col] = v

    _rescale("revolving_utilization", 0.0, 1.5)
    _rescale("age", 18, 90, integer=True)
    _rescale("num_late_30_59", 0, 8, integer=True)
    _rescale("debt_ratio", 0.0, 3.0)
    # Monthly income: lognormal-ish on top of the scaled value
    base = df["monthly_income"].to_numpy()
    base = (base - base.min()) / (base.max() - base.min() + 1e-9)
    income = np.exp(7.5 + 1.2 * base + 0.3 * rng.standard_normal(len(df)))
    df["monthly_income"] = income.clip(500, 50_000)
    _rescale("num_open_credit_lines", 0, 25, integer=True)
    _rescale("num_late_90", 0, 6, integer=True)
    _rescale("num_dependents", 0, 6, integer=True)

    df[LABEL] = y.astype(int)

    # Protected attribute — synthetic stand-in for a class the lender cannot
    # use as a model input but is required to monitor for disparate impact.
    # Sampled with a mild positive correlation to the risk label so the
    # fair-lending analysis has a real signal to find: group B is slightly
    # over-represented among defaulters even though the marginal base rate
    # difference is small. This mirrors real-world disparate impact: the
    # protected attribute is correlated with risk because both correlate
    # with structural factors the model doesn't see.
    p_group_b_given_neg = 0.50            # 50/50 among non-defaulters
    p_group_b_given_pos = 0.65            # over-represented among defaulters
    u = rng.random(len(df))
    is_pos = df[LABEL].to_numpy() == 1
    p_b = np.where(is_pos, p_group_b_given_pos, p_group_b_given_neg)
    df[PROTECTED_ATTR] = (u < p_b).astype(int)
    return df


# ---------------------------------------------------------------------------
# Partition strategies
# ---------------------------------------------------------------------------


def age_sorted_partition(train_df: pd.DataFrame, n_banks: int = N_BANKS) -> list[pd.DataFrame]:
    """Sort by age and slice into contiguous bands.

    Each bank gets a different age distribution — a realistic, mild form of
    non-IID-ness (a bank specializing in younger or older borrowers).
    """
    sorted_df = train_df.sort_values("age", kind="mergesort").reset_index(drop=True)
    n = len(sorted_df)
    cuts = [int(n * k / n_banks) for k in range(n_banks + 1)]
    chunks = [sorted_df.iloc[cuts[i]:cuts[i + 1]] for i in range(n_banks)]
    return [c.sample(frac=1.0, random_state=GLOBAL_SEED + i).reset_index(drop=True)
            for i, c in enumerate(chunks)]


def dirichlet_partition(
    train_df: pd.DataFrame,
    alpha: float,
    n_banks: int = N_BANKS,
    seed: int = GLOBAL_SEED,
) -> list[pd.DataFrame]:
    """Dirichlet label-skew partition (the standard FL non-IID benchmark).

    Each class's samples are split across banks via a Dirichlet(alpha) draw.
    Small alpha => sharp skew (a bank may hold mostly one class).
    Large alpha => near-IID.
    """
    rng = np.random.default_rng(seed)
    bank_indices: list[list[int]] = [[] for _ in range(n_banks)]
    for cls in sorted(train_df[LABEL].unique()):
        idx = train_df.index[train_df[LABEL] == cls].to_numpy().copy()
        rng.shuffle(idx)
        proportions = rng.dirichlet(np.full(n_banks, alpha))
        # Convert proportions into cut points
        cuts = (np.cumsum(proportions) * len(idx)).astype(int)[:-1]
        splits = np.split(idx, cuts)
        for b, s in enumerate(splits):
            bank_indices[b].extend(s.tolist())

    # Guarantee no bank ends up empty (rare under low alpha + minority class)
    for b in range(n_banks):
        if len(bank_indices[b]) < 50:
            donor = max(range(n_banks), key=lambda i: len(bank_indices[i]))
            move = bank_indices[donor][:50 - len(bank_indices[b])]
            bank_indices[b].extend(move)
            bank_indices[donor] = bank_indices[donor][len(move):]

    return [train_df.loc[bank_indices[b]].sample(frac=1.0, random_state=seed + b).reset_index(drop=True)
            for b in range(n_banks)]


# ---------------------------------------------------------------------------
# Driver
# ---------------------------------------------------------------------------


def _summarize(banks: list[pd.DataFrame], label: str) -> None:
    print(f"\n[{label}]")
    for i, b in enumerate(banks):
        pos = b[LABEL].mean()
        print(f"  bank_{chr(ord('a') + i)}: n={len(b):>6}  pos_rate={pos:.3f}")


def _save_banks(banks: list[pd.DataFrame], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for i, b in enumerate(banks):
        b[COLUMNS_WITH_PROTECTED].to_csv(out_dir / f"bank_{chr(ord('a') + i)}.csv", index=False)


def main() -> None:
    out_root = Path(__file__).resolve().parent / "partitions"
    out_root.mkdir(parents=True, exist_ok=True)

    print(f"Generating {N_SAMPLES} synthetic borrowers ...")
    df = _raw_make_classification(GLOBAL_SEED)
    print(f"  overall positive rate: {df[LABEL].mean():.3f}")

    # Global holdout (shared test set for all configs and ablations)
    rng = np.random.default_rng(GLOBAL_SEED)
    idx = np.arange(len(df))
    rng.shuffle(idx)
    n_test = int(HOLDOUT_FRAC * len(df))
    test_idx, train_idx = idx[:n_test], idx[n_test:]
    test_df = df.iloc[test_idx].reset_index(drop=True)
    train_df = df.iloc[train_idx].reset_index(drop=True)

    test_df[COLUMNS_WITH_PROTECTED].to_csv(out_root / "holdout_test.csv", index=False)
    print(f"  holdout test set: n={len(test_df)}  pos_rate={test_df[LABEL].mean():.3f}")

    # Fit the shared StandardScaler on the train pool so all configs use
    # identical preprocessing. Saved as JSON for portability.
    scaler = StandardScaler().fit(train_df[FEATURES].to_numpy())
    with (out_root / "scaler.json").open("w") as f:
        json.dump(
            {
                "features": FEATURES,
                "mean": scaler.mean_.tolist(),
                "scale": scaler.scale_.tolist(),
            },
            f,
            indent=2,
        )

    # Default partition: age-sorted, used by the headline three-config run.
    default_banks = age_sorted_partition(train_df, N_BANKS)
    _save_banks(default_banks, out_root / "default")
    _summarize(default_banks, "default (age-sorted)")

    # Dirichlet sweep for the non-IID ablation.
    for alpha in DIRICHLET_ALPHAS:
        banks = dirichlet_partition(train_df, alpha, N_BANKS, seed=GLOBAL_SEED)
        out_dir = out_root / f"dirichlet_{alpha}"
        _save_banks(banks, out_dir)
        _summarize(banks, f"dirichlet alpha={alpha}")

    print("\nDone.")


if __name__ == "__main__":
    main()
