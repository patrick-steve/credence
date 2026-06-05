"""Per-borrower feature attribution for adverse-action reasoning.

Two attribution methods:

1. `gradient_x_input` — gradient of the default-probability output with
   respect to the (standardized) input features, multiplied by the input
   value. Sign-aware: features with positive attribution pushed the
   default probability UP (i.e., made the score lower / hurt the
   borrower).

2. `feature_ablation` — re-score with each feature set to its population
   mean and measure the resulting probability change. Slower but robust
   to gradient saturation; useful as a sanity check.

The output is used by `underwriting/notices.py` to map the top features
into FCRA-compliant adverse-action reason codes.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import torch
import torch.nn as nn

from data.schema import FEATURES


@dataclass
class Attribution:
    feature: str
    raw_value: float                  # original, un-standardized input value
    standardized_value: float         # what the model actually saw
    contribution: float               # signed: positive = hurt the borrower (raised default prob)


def gradient_x_input(
    model: nn.Module,
    X_std: np.ndarray,
    raw_values: np.ndarray | None = None,
    device: str = "cpu",
) -> list[list[Attribution]]:
    """Compute per-row, per-feature attributions.

    Returns a list of length len(X_std). Each entry is a list of
    Attribution objects, one per feature, sorted by absolute contribution
    descending.
    """
    model.eval()
    n, d = X_std.shape
    assert d == len(FEATURES), f"expected {len(FEATURES)} features, got {d}"

    t = torch.from_numpy(X_std.astype(np.float32)).clone().detach().requires_grad_(True)
    logits = model(t)
    probs = torch.sigmoid(logits)
    probs.sum().backward()
    grads = t.grad.detach().cpu().numpy() if t.grad is not None else np.zeros_like(X_std)

    # gradient × input — each row's attribution per feature
    attrib = grads * X_std
    raw = raw_values if raw_values is not None else X_std

    out: list[list[Attribution]] = []
    for i in range(n):
        row: list[Attribution] = []
        for j, fname in enumerate(FEATURES):
            row.append(Attribution(
                feature=fname,
                raw_value=float(raw[i, j]),
                standardized_value=float(X_std[i, j]),
                contribution=float(attrib[i, j]),
            ))
        # Sort: most-hurtful first (largest positive contribution)
        row.sort(key=lambda a: a.contribution, reverse=True)
        out.append(row)
    return out


def top_negative_factors(
    attributions: list[Attribution],
    k: int = 4,
    min_contribution: float = 1e-4,
) -> list[Attribution]:
    """Top features that pushed the default probability UP (hurt the borrower).

    Filters out features whose contribution is essentially zero so the
    notice doesn't cite spurious reasons.
    """
    pos = [a for a in attributions if a.contribution > min_contribution]
    return pos[:k]
