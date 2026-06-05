"""Loan-servicing state machine.

States: `current → 30dpd → 60dpd → 90dpd → charged_off`.

Transitions are time-based for the demo (each "month" = a logical step).
Real servicing tracks calendar days, grace periods, partial payments, and
re-aging rules; this stub captures the core state graph so a portfolio
reviewer can see the lifecycle.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Literal


LoanState = Literal["current", "30dpd", "60dpd", "90dpd", "charged_off", "paid_off"]


_NEXT_DELINQUENT: dict[LoanState, LoanState] = {
    "current":     "30dpd",
    "30dpd":       "60dpd",
    "60dpd":       "90dpd",
    "90dpd":       "charged_off",
    "charged_off": "charged_off",
    "paid_off":    "paid_off",
}


@dataclass
class LoanRecord:
    loan_id: str
    application_id: str
    borrower_id: str
    principal: float
    apr: float
    term_months: int
    monthly_payment: float
    pricing_tier: str
    state: LoanState = "current"
    months_paid: int = 0
    missed_payments_in_row: int = 0
    balance_remaining: float = 0.0
    history: list[dict] = field(default_factory=list)
    originated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def __post_init__(self) -> None:
        if self.balance_remaining == 0.0:
            self.balance_remaining = self.principal

    def record_payment(self, on_time: bool = True) -> None:
        """Advance one billing period. Mutates state, balance, history."""
        if self.state in ("charged_off", "paid_off"):
            return
        if on_time:
            self.months_paid += 1
            self.missed_payments_in_row = 0
            interest = self.balance_remaining * (self.apr / 12.0)
            principal_paid = max(0.0, self.monthly_payment - interest)
            self.balance_remaining = max(0.0, self.balance_remaining - principal_paid)
            self.state = "current"
            event = "on_time_payment"
            if self.balance_remaining <= 0.01:
                self.state = "paid_off"
                event = "paid_off"
        else:
            self.missed_payments_in_row += 1
            self.state = _NEXT_DELINQUENT[self.state]
            event = "missed_payment"

        self.history.append({
            "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "event": event,
            "new_state": self.state,
            "balance_remaining": round(self.balance_remaining, 2),
        })

    def to_dict(self) -> dict:
        return {
            "loan_id": self.loan_id,
            "application_id": self.application_id,
            "borrower_id": self.borrower_id,
            "principal": self.principal,
            "apr": self.apr,
            "term_months": self.term_months,
            "monthly_payment": self.monthly_payment,
            "pricing_tier": self.pricing_tier,
            "state": self.state,
            "months_paid": self.months_paid,
            "missed_payments_in_row": self.missed_payments_in_row,
            "balance_remaining": round(self.balance_remaining, 2),
            "originated_at": self.originated_at.isoformat(timespec="seconds"),
            "history": self.history,
        }


class LoanBook:
    """In-memory loan store. Persistence is intentionally out of scope."""

    def __init__(self) -> None:
        self._loans: dict[str, LoanRecord] = {}

    def add(self, loan: LoanRecord) -> None:
        self._loans[loan.loan_id] = loan

    def get(self, loan_id: str) -> LoanRecord | None:
        return self._loans.get(loan_id)

    def all(self) -> list[LoanRecord]:
        return list(self._loans.values())


loan_book = LoanBook()
