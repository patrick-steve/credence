"""MLP credit-risk model + shared scaler.

8 → 32 → 16 → 1 with ReLU, no normalization layers (Opacus rejects BatchNorm
and the LayerNorm momentum doesn't help us). Outputs a raw logit; pair with
BCEWithLogitsLoss during training and a sigmoid at inference time.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Sequence

import numpy as np
import torch
import torch.nn as nn

from data.schema import N_FEATURES


HIDDEN_1 = 32
HIDDEN_2 = 16


class CreditMLP(nn.Module):
    def __init__(self, in_features: int = N_FEATURES) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_features, HIDDEN_1),
            nn.ReLU(),
            nn.Linear(HIDDEN_1, HIDDEN_2),
            nn.ReLU(),
            nn.Linear(HIDDEN_2, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x).squeeze(-1)


def new_model(seed: int | None = None) -> CreditMLP:
    """Construct a fresh model. If `seed` is given, parameters are deterministic."""
    if seed is not None:
        torch.manual_seed(seed)
    return CreditMLP()


# ---------------------------------------------------------------------------
# Scaler I/O — every config uses the same StandardScaler fit during data gen.
# ---------------------------------------------------------------------------


class Scaler:
    def __init__(self, mean: np.ndarray, scale: np.ndarray) -> None:
        self.mean = mean.astype(np.float32)
        self.scale = scale.astype(np.float32)

    @classmethod
    def load(cls, path: str | Path) -> "Scaler":
        with open(path) as f:
            d = json.load(f)
        return cls(np.array(d["mean"]), np.array(d["scale"]))

    def transform(self, x: np.ndarray) -> np.ndarray:
        return (x - self.mean) / np.where(self.scale == 0, 1.0, self.scale)


def predict_proba(model: nn.Module, x_np: np.ndarray, device: str = "cpu") -> np.ndarray:
    """Run the model in eval mode and return per-row probabilities."""
    model.eval()
    with torch.no_grad():
        t = torch.from_numpy(x_np.astype(np.float32)).to(device)
        logits = model(t)
        probs = torch.sigmoid(logits).cpu().numpy()
    return probs


def score_from_prob(prob: float | np.ndarray) -> np.ndarray:
    """Map default probability -> 300..850 credit score.

    Higher probability of default => lower score. uint16-safe.
    """
    arr = np.asarray(prob, dtype=np.float64)
    score = 300.0 + (1.0 - arr) * 550.0
    return np.clip(np.round(score), 300, 850).astype(np.uint16)


def state_dict_to_cpu(sd: dict[str, torch.Tensor]) -> dict[str, torch.Tensor]:
    return {k: v.detach().cpu() for k, v in sd.items()}


def parameter_count(model: nn.Module) -> int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad)


def clone_initial_weights(model: nn.Module) -> dict[str, torch.Tensor]:
    """Snapshot of the constructor's weights — used to reset clients each round."""
    return {k: v.detach().clone() for k, v in model.state_dict().items()}


__all__ = [
    "CreditMLP",
    "new_model",
    "Scaler",
    "predict_proba",
    "score_from_prob",
    "state_dict_to_cpu",
    "parameter_count",
    "clone_initial_weights",
]
