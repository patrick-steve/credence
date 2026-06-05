"""Underwriting service — FastAPI.

Endpoints
---------
POST /applications      submit an application → decision (approve|deny + reasons/offer)
POST /loans/originate   originate an approved application as a loan
POST /loans/{id}/repay  record a (on-time or missed) payment
GET  /loans/{id}        inspect a loan
GET  /metrics           rolling portfolio metrics (approval rate, APR mix, denial reasons)

Run
---
    .venv/Scripts/python.exe -m uvicorn underwriting.app:app --port 8080 --reload
"""

from __future__ import annotations

import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from underwriting.model_adapter import MODEL_VERSION, get_model
from underwriting.notices import build_notice
from underwriting.policy import evaluate_policy, fired_rules
from underwriting.pricing import price
from underwriting.schemas import APROffer, Application, Decision
from underwriting.servicing import LoanRecord, loan_book


app = FastAPI(
    title="Credence Underwriting",
    description="Privacy-preserving credit decisioning with FCRA-compliant adverse-action notices.",
    version="0.1.0",
)

# Permissive CORS so the Next.js dashboard (port 3001) can reach us during dev.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BORROW_THRESHOLD = 600

# Append-only decision log; never mutated.
_decision_log: list[Decision] = []
# We need the requested principal at origination time; the Application object
# isn't persisted, so we stash it under the application_id key on submit.
_application_principals: dict[str, float] = {}
_application_terms: dict[str, int] = {}


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_version": MODEL_VERSION}


@app.post("/applications", response_model=Decision)
def submit_application(app_in: Application) -> Decision:
    # Cache fields we'll need at origination time.
    _application_principals[app_in.application_id] = float(app_in.requested_amount)
    _application_terms[app_in.application_id] = int(app_in.requested_term_months)

    model = get_model()

    # 1. Score the applicant
    score, prob = model.score(app_in)

    # 2. Evaluate the policy rule engine
    rules = evaluate_policy(app_in)
    rule_failures = fired_rules(rules)

    # 3. Decision = score passes threshold AND every policy rule passed
    score_passes = score >= BORROW_THRESHOLD
    approved = score_passes and not rule_failures

    if approved:
        offer_d = price(
            score=score,
            principal=app_in.requested_amount,
            term_months=app_in.requested_term_months,
        )
        offer = APROffer(**offer_d)
        decision = Decision(
            application_id=app_in.application_id,
            outcome="approve",
            model_score=score,
            model_prob_default=prob,
            model_version=MODEL_VERSION,
            policy_rules_evaluated=rules,
            offer=offer,
            notice=None,
        )
    else:
        top_attribs = model.attributions(app_in, top_k=4)
        notice = build_notice(
            application_id=app_in.application_id,
            top_attributions=top_attribs,
            fired_policy_rules=rule_failures,
            model_score=score,
            model_version=MODEL_VERSION,
        )
        decision = Decision(
            application_id=app_in.application_id,
            outcome="deny",
            model_score=score,
            model_prob_default=prob,
            model_version=MODEL_VERSION,
            policy_rules_evaluated=rules,
            offer=None,
            notice=notice,
        )

    _decision_log.append(decision)
    return decision


@app.post("/loans/originate")
def originate_loan(application_id: str, borrower_id: str) -> dict:
    """Originate an approved application as a serviceable loan."""
    matching = [d for d in _decision_log if d.application_id == application_id]
    if not matching:
        raise HTTPException(404, f"no decision for application {application_id}")
    decision = matching[-1]
    if decision.outcome != "approve" or decision.offer is None:
        raise HTTPException(409, f"application {application_id} was not approved")

    principal = _application_principals.get(application_id)
    term = _application_terms.get(application_id)
    if principal is None or term is None:
        raise HTTPException(409, f"missing original application context for {application_id}")

    loan_id = f"LN-{uuid.uuid4().hex[:10]}"
    loan = LoanRecord(
        loan_id=loan_id,
        application_id=application_id,
        borrower_id=borrower_id,
        principal=principal,
        apr=decision.offer.apr,
        term_months=term,
        monthly_payment=decision.offer.monthly_payment,
        pricing_tier=decision.offer.pricing_tier,
    )
    loan_book.add(loan)
    return loan.to_dict()


@app.post("/loans/{loan_id}/repay")
def repay(loan_id: str, on_time: bool = True) -> dict:
    loan = loan_book.get(loan_id)
    if loan is None:
        raise HTTPException(404, f"no loan {loan_id}")
    loan.record_payment(on_time=on_time)
    return loan.to_dict()


@app.get("/loans/{loan_id}")
def get_loan(loan_id: str) -> dict:
    loan = loan_book.get(loan_id)
    if loan is None:
        raise HTTPException(404, f"no loan {loan_id}")
    return loan.to_dict()


@app.get("/metrics")
def metrics() -> dict:
    if not _decision_log:
        return {"total_decisions": 0}

    outcomes = Counter(d.outcome for d in _decision_log)
    approval_rate = outcomes["approve"] / len(_decision_log)

    aprs = [d.offer.apr for d in _decision_log if d.offer is not None]
    tier_counts = Counter(d.offer.pricing_tier for d in _decision_log if d.offer is not None)

    reason_counts: Counter[str] = Counter()
    for d in _decision_log:
        if d.notice is not None:
            for rf in d.notice.primary_reason_codes:
                reason_counts[rf.reason_code] += 1
            for r in d.notice.fired_policy_rules:
                reason_counts[f"policy:{r.rule_id}"] += 1

    loans = loan_book.all()
    state_counts = Counter(l.state for l in loans)

    return {
        "decisions": {
            "total": len(_decision_log),
            "approve": outcomes["approve"],
            "deny": outcomes["deny"],
            "approval_rate": round(approval_rate, 4),
        },
        "pricing": {
            "n_offers": len(aprs),
            "apr_mean": round(sum(aprs) / len(aprs), 4) if aprs else None,
            "tier_distribution": dict(tier_counts),
        },
        "denial_reasons": dict(reason_counts.most_common()),
        "portfolio": {
            "n_loans": len(loans),
            "state_distribution": dict(state_counts),
        },
        "model_version": MODEL_VERSION,
        "as_of": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
