"""Drive a handful of representative applications through the live
underwriting service and snapshot each Decision (plus follow-on servicing
events) into a single JSON file the dashboard can read statically.

Run with the service up:
    .venv/Scripts/python.exe -m uvicorn underwriting.app:app --port 8080 &
    .venv/Scripts/python.exe -m underwriting.generate_scenarios
"""

from __future__ import annotations

import json
from pathlib import Path

import requests


BASE = "http://127.0.0.1:8080"
OUT = Path(__file__).resolve().parent.parent / "dashboard" / "public" / "underwriting_scenarios.json"


# Representative borrower profiles. Each has a one-line narrative the
# dashboard uses as the row caption.
SCENARIOS: list[dict] = [
    {
        "narrative": "Established borrower, modest ask, clean record — super-prime",
        "application_id": "APP-demo-001",
        "requested_amount": 12_000,
        "requested_term_months": 36,
        "revolving_utilization": 0.15,
        "age": 47,
        "num_late_30_59": 0,
        "debt_ratio": 0.18,
        "monthly_income": 9_500,
        "num_open_credit_lines": 6,
        "num_late_90": 0,
        "num_dependents": 1,
        "eligibility_group": 0,
        "origination": {"on_time_payments": 3, "missed_payments": 0},
    },
    {
        "narrative": "Younger borrower, light credit file, manageable utilization — prime",
        "application_id": "APP-demo-002",
        "requested_amount": 8_500,
        "requested_term_months": 36,
        "revolving_utilization": 0.42,
        "age": 31,
        "num_late_30_59": 1,
        "debt_ratio": 0.31,
        "monthly_income": 5_200,
        "num_open_credit_lines": 4,
        "num_late_90": 0,
        "num_dependents": 0,
        "eligibility_group": 1,
        "origination": {"on_time_payments": 2, "missed_payments": 0},
    },
    {
        "narrative": "Working borrower with one recent delinquency — near-prime",
        "application_id": "APP-demo-003",
        "requested_amount": 20_000,
        "requested_term_months": 60,
        "revolving_utilization": 0.78,
        "age": 38,
        "num_late_30_59": 2,
        "debt_ratio": 0.42,
        "monthly_income": 4_800,
        "num_open_credit_lines": 9,
        "num_late_90": 0,
        "num_dependents": 2,
        "eligibility_group": 0,
        "origination": {"on_time_payments": 1, "missed_payments": 1},
    },
    {
        "narrative": "High utilization, low income — subprime tier if approved",
        "application_id": "APP-demo-004",
        "requested_amount": 6_000,
        "requested_term_months": 24,
        "revolving_utilization": 1.10,
        "age": 26,
        "num_late_30_59": 3,
        "debt_ratio": 0.49,
        "monthly_income": 2_200,
        "num_open_credit_lines": 5,
        "num_late_90": 1,
        "num_dependents": 0,
        "eligibility_group": 1,
        "origination": {"on_time_payments": 0, "missed_payments": 2},
    },
    {
        "narrative": "DTI above policy ceiling — model passes, policy denies",
        "application_id": "APP-demo-005",
        "requested_amount": 18_000,
        "requested_term_months": 48,
        "revolving_utilization": 0.55,
        "age": 35,
        "num_late_30_59": 1,
        "debt_ratio": 0.62,
        "monthly_income": 3_300,
        "num_open_credit_lines": 8,
        "num_late_90": 0,
        "num_dependents": 2,
        "eligibility_group": 0,
        "origination": None,
    },
    {
        "narrative": "Multiple 90-day delinquencies + oversize ask — multi-rule policy denial",
        "application_id": "APP-demo-006",
        "requested_amount": 45_000,
        "requested_term_months": 60,
        "revolving_utilization": 1.30,
        "age": 33,
        "num_late_30_59": 4,
        "debt_ratio": 0.71,
        "monthly_income": 1_400,
        "num_open_credit_lines": 11,
        "num_late_90": 3,
        "num_dependents": 3,
        "eligibility_group": 1,
        "origination": None,
    },
]


def main() -> None:
    out: dict = {"scenarios": [], "metrics": None}

    for s in SCENARIOS:
        narrative = s.pop("narrative")
        origination = s.pop("origination", None)
        application = s   # what's left is the Application body

        # 1. Submit application
        r = requests.post(f"{BASE}/applications", json=application)
        r.raise_for_status()
        decision = r.json()

        loan = None
        if decision["outcome"] == "approve" and origination:
            # 2. Originate
            r = requests.post(
                f"{BASE}/loans/originate",
                params={
                    "application_id": application["application_id"],
                    "borrower_id": f"B-{application['application_id'].split('-')[-1]}",
                },
            )
            r.raise_for_status()
            loan = r.json()
            loan_id = loan["loan_id"]

            # 3. Apply on-time then missed payments per the scenario
            for _ in range(int(origination.get("on_time_payments", 0))):
                r = requests.post(f"{BASE}/loans/{loan_id}/repay", params={"on_time": "true"})
                r.raise_for_status()
            for _ in range(int(origination.get("missed_payments", 0))):
                r = requests.post(f"{BASE}/loans/{loan_id}/repay", params={"on_time": "false"})
                r.raise_for_status()
            loan = r.json()

        out["scenarios"].append({
            "narrative": narrative,
            "application": application,
            "decision": decision,
            "loan": loan,
        })

    # Portfolio-level metrics across all scenarios
    r = requests.get(f"{BASE}/metrics")
    r.raise_for_status()
    out["metrics"] = r.json()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w") as f:
        json.dump(out, f, indent=2, default=str)
    print(f"wrote {OUT}")
    print(f"  scenarios: {len(out['scenarios'])}")
    print(f"  approvals: {sum(1 for s in out['scenarios'] if s['decision']['outcome'] == 'approve')}")
    print(f"  denials:   {sum(1 for s in out['scenarios'] if s['decision']['outcome'] == 'deny')}")


if __name__ == "__main__":
    main()
