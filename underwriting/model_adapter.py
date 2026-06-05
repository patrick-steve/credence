"""Wrap the trained DP-FedAvg model for the underwriting service.

The model itself lives at fl/model_checkpoint.pt; this adapter handles
loading, scaling, scoring, and attribution so the FastAPI endpoint can
stay simple.
"""

from __future__ import annotations

from pathlib import Path
from typing import Tuple

import numpy as np
import torch

from data.schema import FEATURES
from fl.data_loader import load_scaler
from fl.explain import gradient_x_input, top_negative_factors
from fl.model import CreditMLP, predict_proba, score_from_prob
from underwriting.schemas import Application


CHECKPOINT_PATH = Path(__file__).resolve().parent.parent / "fl" / "model_checkpoint.pt"
MODEL_VERSION = "credence-dp-fedavg-v1"


class CreditModel:
    """Singleton wrapper around the deployed credit-scoring model."""

    def __init__(self) -> None:
        if not CHECKPOINT_PATH.exists():
            raise FileNotFoundError(
                f"checkpoint not found: {CHECKPOINT_PATH}\n"
                "run `python -m fl.run_experiments` first."
            )
        # weights_only is required by recent PyTorch; the checkpoint only
        # holds a dict of tensors + python primitives.
        ckpt = torch.load(CHECKPOINT_PATH, map_location="cpu", weights_only=False)
        self.model = CreditMLP()
        self.model.load_state_dict(ckpt["state_dict"])
        self.model.eval()
        self.epsilon: float = float(ckpt.get("epsilon", float("nan")))
        self.scaler = load_scaler()

    def application_to_features(self, app: Application) -> Tuple[np.ndarray, np.ndarray]:
        """Convert an Application to (raw_vector, scaled_vector). Both shape (n_features,)."""
        raw = np.array(
            [getattr(app, f) for f in FEATURES],
            dtype=np.float32,
        )
        scaled = self.scaler.transform(raw[None, :]).astype(np.float32)[0]
        return raw, scaled

    def score(self, app: Application) -> tuple[int, float]:
        """Return (score_300_850, prob_default)."""
        _, scaled = self.application_to_features(app)
        prob = float(predict_proba(self.model, scaled[None, :])[0])
        score = int(score_from_prob(prob))
        return score, prob

    def attributions(self, app: Application, top_k: int = 4):
        """Top features hurting this borrower's score, as fl.explain.Attribution."""
        raw, scaled = self.application_to_features(app)
        all_attribs = gradient_x_input(
            self.model,
            scaled[None, :],
            raw_values=raw[None, :],
        )[0]
        return top_negative_factors(all_attribs, k=top_k)


# Loaded lazily by the FastAPI app
_singleton: CreditModel | None = None


def get_model() -> CreditModel:
    global _singleton
    if _singleton is None:
        _singleton = CreditModel()
    return _singleton
