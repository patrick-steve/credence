"""Merge baseline + sweep outputs into the single fl/results.json that the
dashboard reads. Adds derived stats (mean ± std for seed runs).
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from experiments._common import RUNS_DIR


REPO = Path(__file__).resolve().parent.parent
BASELINE = REPO / "fl" / "results_baseline.json"
OUT = REPO / "fl" / "results.json"
DASHBOARD_OUT = REPO / "dashboard" / "public" / "results.json"


def _mean_std(xs: list[float]) -> dict:
    n = len(xs)
    if n == 0:
        return {"mean": None, "std": None, "n": 0}
    mu = sum(xs) / n
    var = sum((x - mu) ** 2 for x in xs) / max(1, n - 1)
    return {"mean": mu, "std": math.sqrt(var), "n": n}


def _load(p: Path) -> dict:
    if not p.exists():
        return {}
    with p.open() as f:
        return json.load(f)


def main() -> None:
    baseline = _load(BASELINE)
    eps_sweep = _load(RUNS_DIR / "eps_sweep.json")
    seed_runs = _load(RUNS_DIR / "seed_runs.json")
    noniid = _load(RUNS_DIR / "noniid_sweep.json")

    out: dict = {"baseline": baseline, "borrowers": baseline.get("borrowers", [])}

    # Privacy-utility curve: a clean list of (achieved_eps, auc) points
    if eps_sweep:
        points = []
        for run in eps_sweep["runs"]:
            points.append({
                "target_epsilon": run["target_epsilon"],
                "achieved_epsilon": run["achieved_epsilon"],
                "auc": run["auc"],
                "accuracy": run["accuracy"],
            })
        out["privacy_utility"] = {
            "partition": eps_sweep["partition"],
            "rounds": eps_sweep["rounds"],
            "seed": eps_sweep["seed"],
            "points": points,
        }

    # Seed-averaged headline
    if seed_runs:
        summary: dict = {"seeds": seed_runs["seeds"]}
        for k in ("centralized", "fedavg", "dp_fedavg"):
            aucs = [e["auc"] for e in seed_runs[k]]
            accs = [e["accuracy"] for e in seed_runs[k]]
            summary[k] = {
                "auc": _mean_std(aucs),
                "accuracy": _mean_std(accs),
                "per_seed": seed_runs[k],
            }
        if seed_runs.get("dp_fedavg"):
            eps_vals = [e["epsilon"] for e in seed_runs["dp_fedavg"]]
            summary["dp_fedavg"]["epsilon"] = _mean_std(eps_vals)
        out["seed_robustness"] = summary

    # Non-IID curve
    if noniid:
        out["non_iid"] = noniid

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w") as f:
        json.dump(out, f, indent=2)
    print(f"wrote {OUT}")

    # Mirror to dashboard/public for static hosting
    if DASHBOARD_OUT.parent.exists():
        with DASHBOARD_OUT.open("w") as f:
            json.dump(out, f, indent=2)
        print(f"wrote {DASHBOARD_OUT}")

    # Banner
    print("\n=== Aggregated results ===")
    if "seed_robustness" in out:
        for k in ("centralized", "fedavg", "dp_fedavg"):
            a = out["seed_robustness"][k]["auc"]
            print(f"  {k:12s}: AUC mean={a['mean']:.4f}  std={a['std']:.4f}  n={a['n']}")
    if "privacy_utility" in out:
        print("\n  Privacy-utility points:")
        for p in out["privacy_utility"]["points"]:
            eps_s = "inf" if p["achieved_epsilon"] is None else f"{p['achieved_epsilon']:.2f}"
            print(f"    eps={eps_s:>6s}  AUC={p['auc']:.4f}")  # noqa
    if "non_iid" in out:
        print("\n  Non-IID sweep:")
        for alpha, entry in sorted(out["non_iid"]["by_alpha"].items(), key=lambda kv: float(kv[0])):
            f_auc = entry["fedavg"]["auc"]
            d_auc = entry["dp_fedavg"]["auc"]
            print(f"    alpha={alpha:>5s}  fedavg={f_auc:.4f}  dp_fedavg={d_auc:.4f}")


if __name__ == "__main__":
    main()
