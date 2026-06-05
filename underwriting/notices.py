"""Adverse-action notice generation.

ECOA + Regulation B require a denied applicant to receive the specific,
principal reasons for the denial. The Federal Reserve's official sample
forms list a fixed taxonomy of reason codes; lenders are expected to map
their model and policy reasoning into that taxonomy.

This module maps:
  - Feature-level model attributions (from fl/explain.py) → reason codes.
  - Fired policy rules → reason codes.
into the structured AdverseActionNotice schema.

Where a real lender would also pull from the consumer-reporting-agency
record under FCRA scope, that field is left None — out of scope for a
synthetic-data artifact.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fl.explain import Attribution
from underwriting.schemas import (
    AdverseActionNotice, PolicyRule, ReasonFactor,
)

# Map each model feature → standard FCRA reason code + plain description.
# The codes are drawn from the Fed's official sample list for adverse
# action notices, lightly abridged.
FEATURE_TO_REASON: dict[str, tuple[str, str]] = {
    "revolving_utilization": (
        "revolving_balance_too_high",
        "Proportion of revolving balances to revolving credit limits is too high",
    ),
    "age": (
        # Note: age is generally a prohibited basis under ECOA for adverse
        # action *reasoning*. We include it for completeness but mark it as
        # such — a real implementation would suppress age-driven reasons.
        "age_excluded_under_ecoa",
        "Insufficient time at current credit-history depth (age signal suppressed under ECOA)",
    ),
    "num_late_30_59": (
        "delinquent_past_due_accounts",
        "Number of accounts 30 to 59 days past due is too high",
    ),
    "debt_ratio": (
        "debt_to_income_too_high",
        "Total debt relative to monthly income is too high",
    ),
    "monthly_income": (
        "income_insufficient_for_amount_requested",
        "Income is insufficient for the credit amount requested",
    ),
    "num_open_credit_lines": (
        "too_many_open_credit_lines",
        "Number of open accounts is too high",
    ),
    "num_late_90": (
        "serious_delinquency_on_file",
        "Number of 90-day-plus delinquencies on file",
    ),
    "num_dependents": (
        "household_obligations_too_high",
        "Household obligations relative to income are too high",
    ),
}


POLICY_RULE_TO_REASON: dict[str, str] = {
    "min_age": "applicant_below_age_of_majority",
    "min_income": "income_insufficient_for_amount_requested",
    "max_dti": "debt_to_income_too_high",
    "recent_severe_delinquency": "serious_delinquency_on_file",
    "loan_size_ceiling": "requested_amount_exceeds_credit_policy",
}


def _attribution_to_reason(a: Attribution) -> ReasonFactor:
    code, description = FEATURE_TO_REASON.get(
        a.feature, (a.feature, f"Adverse factor: {a.feature}")
    )
    return ReasonFactor(
        feature=a.feature,
        raw_value=a.raw_value,
        contribution=a.contribution,
        reason_code=code,
        reason_description=description,
    )


def build_notice(
    *,
    application_id: str,
    top_attributions: list[Attribution],
    fired_policy_rules: list[PolicyRule],
    model_score: int,
    model_version: str,
) -> AdverseActionNotice:
    # Map attributions, filter out age (prohibited basis under ECOA).
    reason_factors: list[ReasonFactor] = []
    for a in top_attributions:
        rf = _attribution_to_reason(a)
        if rf.reason_code == "age_excluded_under_ecoa":
            continue
        reason_factors.append(rf)

    return AdverseActionNotice(
        notice_id=f"AAN-{uuid.uuid4().hex[:12]}",
        issued_at=datetime.now(timezone.utc),
        application_id=application_id,
        primary_reason_codes=reason_factors,
        fired_policy_rules=fired_policy_rules,
        credit_score_disclosure={
            "model": model_version,
            "score": model_score,
            "score_range_lo": 300,
            "score_range_hi": 850,
            "source": "in-house federated DP-trained model (synthetic data)",
            "date": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        },
        consumer_reporting_agency=None,
    )
