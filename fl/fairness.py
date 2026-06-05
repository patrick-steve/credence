"""Fair-lending diagnostics.

Three standard metrics for binary credit decisioning, computed on a held-out
test set partitioned by a protected attribute:

1. **Demographic parity**: P(approve | group A) vs P(approve | group B).
   Ratio of 1.0 = identical approval rates. The "80% rule" treats a ratio
   below 0.80 (the unfavored over the favored group) as evidence of
   adverse impact under EEOC's Uniform Guidelines on Employee Selection
   Procedures, widely applied to credit decisioning by analogy.

2. **Equalized odds**: per-group true-positive and false-positive rates.
   The model can satisfy demographic parity while still discriminating in
   error structure; equalized odds catches that.

3. **Calibration by group**: among borrowers the model assigns the same
   score, is the actual default rate the same across groups? A calibrated
   model with mis-equal base rates can still produce disparate approval
   rates — this is the well-known tension between demographic parity and
   calibration.

None of these metrics replace a real fair-lending audit; they are the
standard summary numbers that get reported and are what a portfolio
reviewer expects to see.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

import numpy as np


def approval_decision(score: np.ndarray, threshold: int) -> np.ndarray:
    """Lender's binary approve decision from credit score."""
    return (score >= threshold).astype(int)


@dataclass
class GroupRates:
    group: int
    n: int
    approval_rate: float
    base_rate: float                    # P(true default = 1 | group)
    tpr: float                          # rec | y=1: among defaulters, what fraction the model would *approve*
    fpr: float                          # rec | y=0: among non-defaulters, what fraction the model would *approve*
    fnr: float
    tnr: float


def per_group_rates(
    score: np.ndarray,
    y_true: np.ndarray,
    groups: np.ndarray,
    threshold: int,
    *,
    group_values: Sequence[int] = (0, 1),
) -> list[GroupRates]:
    """Confusion-matrix derived rates per group.

    Note on the framing: we report TPR/FPR as if the *positive* class is
    "approve" (so TPR = approve rate among non-defaulters from the lender's
    perspective). Since the model predicts default probability, an "approve"
    is a low-default-prob prediction, which lines up with y_true = 0.
    Flipping accordingly here.
    """
    approved = approval_decision(score, threshold)
    out: list[GroupRates] = []
    for g in group_values:
        mask = groups == g
        n = int(mask.sum())
        if n == 0:
            continue
        approved_g = approved[mask]
        y_g = y_true[mask].astype(int)
        # From the lender's perspective: positive event = "approve" = predict not-default
        # So treat (1 - y_g) as the "non-defaulter" group (true-positive base) and y_g as defaulter.
        non_def = (y_g == 0)
        def_ = (y_g == 1)
        tpr = float(approved_g[non_def].mean()) if non_def.any() else float("nan")  # approve | not-default
        fpr = float(approved_g[def_].mean())  if def_.any()    else float("nan")  # approve | default (error: gave credit to a defaulter)
        out.append(GroupRates(
            group=int(g),
            n=n,
            approval_rate=float(approved_g.mean()),
            base_rate=float(y_g.mean()),
            tpr=tpr,
            fpr=fpr,
            fnr=1.0 - tpr,
            tnr=1.0 - fpr,
        ))
    return out


@dataclass
class FairnessReport:
    threshold: int
    per_group: list[GroupRates]
    demographic_parity_ratio: float     # min/max of approval rates across groups
    disparate_impact_passes_80_rule: bool
    tpr_gap: float                      # |TPR_g0 - TPR_g1|
    fpr_gap: float                      # |FPR_g0 - FPR_g1|

    def to_dict(self) -> dict:
        return {
            "threshold": self.threshold,
            "demographic_parity_ratio": self.demographic_parity_ratio,
            "disparate_impact_passes_80_rule": self.disparate_impact_passes_80_rule,
            "tpr_gap": self.tpr_gap,
            "fpr_gap": self.fpr_gap,
            "per_group": [
                {
                    "group": g.group,
                    "n": g.n,
                    "approval_rate": g.approval_rate,
                    "base_rate": g.base_rate,
                    "tpr_approve_given_nondefaulter": g.tpr,
                    "fpr_approve_given_defaulter": g.fpr,
                }
                for g in self.per_group
            ],
        }


def fairness_report(
    score: np.ndarray,
    y_true: np.ndarray,
    groups: np.ndarray,
    threshold: int = 600,
) -> FairnessReport:
    rates = per_group_rates(score, y_true, groups, threshold)
    approvals = [g.approval_rate for g in rates if not np.isnan(g.approval_rate)]
    if len(approvals) < 2:
        di_ratio = float("nan")
        passes = False
    else:
        di_ratio = float(min(approvals) / max(approvals)) if max(approvals) > 0 else float("nan")
        passes = di_ratio >= 0.80

    tpr_vals = [g.tpr for g in rates if not np.isnan(g.tpr)]
    fpr_vals = [g.fpr for g in rates if not np.isnan(g.fpr)]
    tpr_gap = float(abs(tpr_vals[0] - tpr_vals[1])) if len(tpr_vals) >= 2 else float("nan")
    fpr_gap = float(abs(fpr_vals[0] - fpr_vals[1])) if len(fpr_vals) >= 2 else float("nan")

    return FairnessReport(
        threshold=threshold,
        per_group=rates,
        demographic_parity_ratio=di_ratio,
        disparate_impact_passes_80_rule=passes,
        tpr_gap=tpr_gap,
        fpr_gap=fpr_gap,
    )


def calibration_by_group(
    score: np.ndarray,
    y_true: np.ndarray,
    groups: np.ndarray,
    bins: int = 10,
    *,
    group_values: Sequence[int] = (0, 1),
) -> dict:
    """Per-group calibration in score bins.

    A model is calibrated if, among borrowers given the same score,
    the empirical default rate matches across groups.
    """
    edges = np.linspace(score.min(), score.max(), bins + 1)
    out: dict = {"bins": []}
    for i in range(bins):
        lo, hi = edges[i], edges[i + 1]
        in_bin = (score >= lo) & ((score < hi) if i < bins - 1 else (score <= hi))
        entry: dict = {"score_lo": float(lo), "score_hi": float(hi), "groups": {}}
        for g in group_values:
            mask = in_bin & (groups == g)
            n = int(mask.sum())
            if n > 0:
                entry["groups"][str(int(g))] = {
                    "n": n,
                    "empirical_default_rate": float(y_true[mask].mean()),
                }
            else:
                entry["groups"][str(int(g))] = {"n": 0, "empirical_default_rate": None}
        out["bins"].append(entry)
    return out
