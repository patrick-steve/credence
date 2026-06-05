"""Pydantic schemas for the underwriting service."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Input
# ---------------------------------------------------------------------------


class Application(BaseModel):
    """A loan application submitted by a prospective borrower.

    Mirrors the GiveMeSomeCredit feature schema. The protected attribute
    `eligibility_group` is optional on intake — collected only for
    after-the-fact disparate-impact monitoring, never used in the decision.
    """
    application_id: str = Field(..., description="Idempotency key; client-generated.")
    requested_amount: float = Field(..., gt=0, description="Loan amount in dollars.")
    requested_term_months: int = Field(..., gt=0, le=120)

    # Borrower features (model inputs)
    revolving_utilization: float = Field(..., ge=0, le=2.0)
    age: int = Field(..., ge=18, le=120)
    num_late_30_59: int = Field(..., ge=0)
    debt_ratio: float = Field(..., ge=0)
    monthly_income: float = Field(..., ge=0)
    num_open_credit_lines: int = Field(..., ge=0)
    num_late_90: int = Field(..., ge=0)
    num_dependents: int = Field(..., ge=0)

    # For monitoring only — never enters the model
    eligibility_group: Optional[int] = Field(None, ge=0, le=1)


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------


class ReasonFactor(BaseModel):
    """One of the top features pushing a denied applicant's score down."""
    feature: str
    raw_value: float
    contribution: float          # signed: positive = hurt the borrower
    reason_code: str             # FCRA-style code, e.g. "credit_history_too_short"
    reason_description: str


class PolicyRule(BaseModel):
    rule_id: str
    description: str
    passed: bool
    value: Optional[float] = None
    threshold: Optional[float] = None


class APROffer(BaseModel):
    apr: float                          # annualized percentage rate
    monthly_payment: float
    total_repayment: float
    pricing_tier: str                   # "prime", "near-prime", "subprime"


class AdverseActionNotice(BaseModel):
    """FCRA / ECOA-shaped denial notice.

    Real notices include consumer reporting agency disclosure, score
    explanation, and rights-to-dispute language. This stub captures the
    structured fields required to GENERATE a real notice downstream.
    """
    notice_id: str
    issued_at: datetime
    application_id: str
    primary_reason_codes: list[ReasonFactor]
    fired_policy_rules: list[PolicyRule]
    credit_score_disclosure: dict       # model + score + score range + source
    consumer_reporting_agency: Optional[dict] = None     # would be set if FCRA scope applied


class Decision(BaseModel):
    application_id: str
    decided_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    outcome: Literal["approve", "deny"]
    model_score: int                    # 300-850
    model_prob_default: float           # 0-1
    model_version: str
    policy_rules_evaluated: list[PolicyRule]
    offer: Optional[APROffer] = None
    notice: Optional[AdverseActionNotice] = None
