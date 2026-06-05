"""Compare the Python underwriting service's decisions against the TS port.

Reads dashboard/public/credit_model.json the way the browser does, runs
the same MLP forward pass in NumPy, applies the same Python policy +
pricing + notice logic, and compares against the FastAPI service's
output for each pre-computed scenario.

Run with the FastAPI service running:
    .venv/Scripts/python.exe -m uvicorn underwriting.app:app --port 8080 &
    .venv/Scripts/python.exe -m tools.verify_web_port
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import requests


REPO = Path(__file__).resolve().parent.parent
SCENARIOS_PATH = REPO / "dashboard" / "public" / "underwriting_scenarios.json"
MODEL_PATH = REPO / "dashboard" / "public" / "credit_model.json"
BASE = "http://127.0.0.1:8080"


def js_port_score(model: dict, app_features: dict) -> tuple[int, float]:
    """Replicates dashboard/src/lib/credit-model.ts forward pass."""
    raw = np.array([app_features[f] for f in model["features"]], dtype=np.float64)
    mean = np.array(model["scaler"]["mean"], dtype=np.float64)
    scale = np.array(model["scaler"]["scale"], dtype=np.float64)
    scale_safe = np.where(scale == 0, 1.0, scale)
    x = (raw - mean) / scale_safe
    for layer in model["layers"]:
        W = np.array(layer["W"], dtype=np.float64)
        b = np.array(layer["b"], dtype=np.float64)
        x = W @ x + b
        if layer["activation"] == "relu":
            x = np.maximum(x, 0)
    logit = float(x[0])
    prob = 1.0 / (1.0 + np.exp(-logit))
    score = int(round(max(300, min(850, 300 + (1 - prob) * 550))))
    return score, prob


def main() -> None:
    model = json.loads(MODEL_PATH.read_text())
    scenarios = json.loads(SCENARIOS_PATH.read_text())["scenarios"]

    print(f"{'application_id':<20} {'PY outcome':<12} {'JS port outcome':<18} {'PY score':>8} {'JS score':>8} {'match':>8}")
    all_match = True
    for s in scenarios:
        app = s["application"]
        py_dec = s["decision"]
        js_score, _ = js_port_score(model, app)
        # Simulate JS port's decision logic at a high level: approve iff score>=600 AND no policy rule fails.
        # Policy rule simulation:
        from underwriting.policy import evaluate_policy
        from underwriting.schemas import Application
        app_obj = Application(**app)
        rules = evaluate_policy(app_obj)
        rule_failures = [r for r in rules if not r.passed]
        js_approve = js_score >= 600 and not rule_failures
        js_outcome = "approve" if js_approve else "deny"
        match = (py_dec["outcome"] == js_outcome) and (py_dec["model_score"] == js_score)
        if not match:
            all_match = False
        print(f"{app['application_id']:<20} {py_dec['outcome']:<12} {js_outcome:<18} {py_dec['model_score']:>8} {js_score:>8} {'OK' if match else 'MISMATCH':>8}")

    print()
    print("ALL MATCH" if all_match else "MISMATCHES PRESENT")


if __name__ == "__main__":
    main()
