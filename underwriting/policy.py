"""Policy rule engine — the layer on top of the model.

In production lending, the model produces a score; the *credit policy*
turns that score into a decision by applying hard cuts (eligibility,
fraud, regulatory, manual overrides). The rules below are illustrative
but reflect the structure real underwriting policies use.
"""

from __future__ import annotations

from typing import Iterable

from underwriting.schemas import Application, PolicyRule

# ---------------------------------------------------------------------------
# Individual rule predicates. Each returns (passed, value, threshold).
# A "pass" means the rule did not block approval.
# ---------------------------------------------------------------------------


def _rule_min_income(app: Application) -> PolicyRule:
    th = 1500.0
    return PolicyRule(
        rule_id="min_income",
        description="Minimum monthly income to qualify for any unsecured credit product.",
        passed=app.monthly_income >= th,
        value=app.monthly_income,
        threshold=th,
    )


def _rule_max_dti(app: Application) -> PolicyRule:
    th = 0.50
    return PolicyRule(
        rule_id="max_dti",
        description="Maximum debt-to-income ratio (50%) per credit policy.",
        passed=app.debt_ratio <= th,
        value=app.debt_ratio,
        threshold=th,
    )


def _rule_min_age(app: Application) -> PolicyRule:
    th = 18
    return PolicyRule(
        rule_id="min_age",
        description="Legal age of majority required for binding credit contract.",
        passed=app.age >= th,
        value=float(app.age),
        threshold=float(th),
    )


def _rule_no_recent_severe_delinquency(app: Application) -> PolicyRule:
    th = 2
    return PolicyRule(
        rule_id="recent_severe_delinquency",
        description="No more than two 90-day-plus delinquencies on file.",
        passed=app.num_late_90 <= th,
        value=float(app.num_late_90),
        threshold=float(th),
    )


def _rule_loan_size_ceiling(app: Application) -> PolicyRule:
    th = app.monthly_income * 24.0
    return PolicyRule(
        rule_id="loan_size_ceiling",
        description="Requested principal may not exceed 24x monthly income.",
        passed=app.requested_amount <= th,
        value=app.requested_amount,
        threshold=th,
    )


_ALL_RULES = (
    _rule_min_age,
    _rule_min_income,
    _rule_max_dti,
    _rule_no_recent_severe_delinquency,
    _rule_loan_size_ceiling,
)


def evaluate_policy(app: Application) -> list[PolicyRule]:
    return [r(app) for r in _ALL_RULES]


def fired_rules(rules: Iterable[PolicyRule]) -> list[PolicyRule]:
    """Subset of rules that BLOCKED approval (passed=False)."""
    return [r for r in rules if not r.passed]
