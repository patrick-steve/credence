"""Risk-based pricing for approved applications.

Maps a credit score band to an APR via a transparent step function. Real
lenders use risk-grade tables with many bands and adjust by term, amount,
channel, and competitive position; the schema here is intentionally
simple and auditable.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PricingBand:
    score_lo: int
    score_hi: int
    apr: float          # annualized; expressed as decimal (0.0699 = 6.99%)
    tier: str


PRICING_TABLE: tuple[PricingBand, ...] = (
    PricingBand(score_lo=780, score_hi=850, apr=0.0699, tier="super_prime"),
    PricingBand(score_lo=720, score_hi=779, apr=0.0999, tier="prime"),
    PricingBand(score_lo=660, score_hi=719, apr=0.1399, tier="near_prime"),
    PricingBand(score_lo=600, score_hi=659, apr=0.1999, tier="subprime"),
    # 300-599 is the deny region under default policy — kept here as a
    # safety net in case the gate is lowered.
    PricingBand(score_lo=300, score_hi=599, apr=0.2999, tier="deep_subprime"),
)


def lookup_band(score: int) -> PricingBand:
    for band in PRICING_TABLE:
        if band.score_lo <= score <= band.score_hi:
            return band
    raise ValueError(f"score {score} outside any pricing band")


def monthly_payment(principal: float, apr: float, term_months: int) -> float:
    """Standard amortization formula."""
    r = apr / 12.0
    if r == 0:
        return principal / term_months
    n = term_months
    return principal * (r * (1 + r) ** n) / ((1 + r) ** n - 1)


def price(
    *,
    score: int,
    principal: float,
    term_months: int,
) -> dict:
    """Return APR, monthly payment, total repayment, and pricing tier."""
    band = lookup_band(score)
    mp = monthly_payment(principal, band.apr, term_months)
    total = mp * term_months
    return {
        "apr": band.apr,
        "monthly_payment": round(mp, 2),
        "total_repayment": round(total, 2),
        "pricing_tier": band.tier,
    }
