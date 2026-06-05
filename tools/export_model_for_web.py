"""Export the trained DP-FedAvg model + scaler to a single JSON the
browser can load. Output: dashboard/public/credit_model.json.

Shape:
  {
    "version": "credence-dp-fedavg-v1",
    "epsilon": 7.99,
    "features": ["revolving_utilization", ...],
    "scaler": { "mean": [...8], "scale": [...8] },
    "layers": [
      { "W": [[...]], "b": [...], "activation": "relu" },
      { "W": [[...]], "b": [...], "activation": "relu" },
      { "W": [[...]], "b": [...], "activation": null }   // logit out
    ]
  }
"""

from __future__ import annotations

import json
from pathlib import Path

import torch

from data.schema import FEATURES
from fl.model import CreditMLP, Scaler


REPO = Path(__file__).resolve().parent.parent
CHECKPOINT = REPO / "fl" / "model_checkpoint.pt"
SCALER_PATH = REPO / "data" / "partitions" / "scaler.json"
OUT = REPO / "dashboard" / "public" / "credit_model.json"


def main() -> None:
    ckpt = torch.load(CHECKPOINT, map_location="cpu", weights_only=False)
    state = ckpt["state_dict"]
    epsilon = float(ckpt.get("epsilon", float("nan")))

    # Reconstruct the model from the state dict to sanity-check.
    model = CreditMLP()
    model.load_state_dict(state)
    model.eval()

    scaler = Scaler.load(SCALER_PATH)

    # Pull the three Linear layers out of the Sequential. The state-dict keys
    # are "net.0.weight", "net.0.bias", "net.2.weight", "net.2.bias", "net.4.weight", "net.4.bias".
    layers = []
    sequential_indices = [0, 2, 4]
    for li, idx in enumerate(sequential_indices):
        W = state[f"net.{idx}.weight"].cpu().numpy()
        b = state[f"net.{idx}.bias"].cpu().numpy()
        is_last = li == len(sequential_indices) - 1
        layers.append({
            "W": W.tolist(),
            "b": b.tolist(),
            "activation": None if is_last else "relu",
        })

    payload = {
        "version": "credence-dp-fedavg-v1",
        "epsilon": epsilon,
        "features": FEATURES,
        "scaler": {
            "mean": scaler.mean.tolist(),
            "scale": scaler.scale.tolist(),
        },
        "layers": layers,
        "score_mapping": {
            "score_lo": 300,
            "score_hi": 850,
            "formula": "score = round(300 + (1 - prob) * 550)",
        },
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2))
    print(f"wrote {OUT}")
    print(f"  layers: {len(layers)}")
    for i, L in enumerate(layers):
        rows, cols = len(L["W"]), len(L["W"][0])
        print(f"    layer {i}: W {rows}x{cols}, b {len(L['b'])}, activation={L['activation']}")
    print(f"  epsilon: {epsilon:.4f}")


if __name__ == "__main__":
    main()
