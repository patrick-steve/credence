/**
 * Browser-side underwriting logic — direct port of
 * underwriting/policy.py, underwriting/pricing.py, and
 * underwriting/notices.py.
 *
 * Single source of truth lives in Python; this file MUST stay in sync
 * with policy rule thresholds, pricing band cuts, and the FCRA reason
 * code map. A small smoke test (verify_match.py at repo root, run
 * separately) confirms the Python service and this module produce
 * identical decisions for the 6 representative scenarios.
 */

import type {
  Application,
  Decision,
  AdverseActionNotice,
  PolicyRule,
  ReasonFactor,
  APROffer,
} from "@/lib/underwriting";
import { attribute, scoreApplication, topNegativeFactors } from "@/lib/credit-model";

const MODEL_VERSION = "credence-dp-fedavg-v1";
const BORROW_THRESHOLD = 600;

// ---------------------------------------------------------------------------
// Policy rule engine — mirrors underwriting/policy.py
// ---------------------------------------------------------------------------

function ruleMinIncome(app: Application): PolicyRule {
  const th = 1500;
  return {
    rule_id: "min_income",
    description: "Minimum monthly income to qualify for any unsecured credit product.",
    passed: app.monthly_income >= th,
    value: app.monthly_income,
    threshold: th,
  };
}

function ruleMaxDti(app: Application): PolicyRule {
  const th = 0.5;
  return {
    rule_id: "max_dti",
    description: "Maximum debt-to-income ratio (50%) per credit policy.",
    passed: app.debt_ratio <= th,
    value: app.debt_ratio,
    threshold: th,
  };
}

function ruleMinAge(app: Application): PolicyRule {
  const th = 18;
  return {
    rule_id: "min_age",
    description: "Legal age of majority required for binding credit contract.",
    passed: app.age >= th,
    value: app.age,
    threshold: th,
  };
}

function ruleRecentSevereDelinquency(app: Application): PolicyRule {
  const th = 2;
  return {
    rule_id: "recent_severe_delinquency",
    description: "No more than two 90-day-plus delinquencies on file.",
    passed: app.num_late_90 <= th,
    value: app.num_late_90,
    threshold: th,
  };
}

function ruleLoanSizeCeiling(app: Application): PolicyRule {
  const th = app.monthly_income * 24;
  return {
    rule_id: "loan_size_ceiling",
    description: "Requested principal may not exceed 24x monthly income.",
    passed: app.requested_amount <= th,
    value: app.requested_amount,
    threshold: th,
  };
}

function evaluatePolicy(app: Application): PolicyRule[] {
  return [
    ruleMinAge(app),
    ruleMinIncome(app),
    ruleMaxDti(app),
    ruleRecentSevereDelinquency(app),
    ruleLoanSizeCeiling(app),
  ];
}

// ---------------------------------------------------------------------------
// Pricing — mirrors underwriting/pricing.py
// ---------------------------------------------------------------------------

type PricingBand = {
  score_lo: number;
  score_hi: number;
  apr: number;
  tier: string;
};

const PRICING_TABLE: PricingBand[] = [
  { score_lo: 780, score_hi: 850, apr: 0.0699, tier: "super_prime" },
  { score_lo: 720, score_hi: 779, apr: 0.0999, tier: "prime" },
  { score_lo: 660, score_hi: 719, apr: 0.1399, tier: "near_prime" },
  { score_lo: 600, score_hi: 659, apr: 0.1999, tier: "subprime" },
  { score_lo: 300, score_hi: 599, apr: 0.2999, tier: "deep_subprime" },
];

function lookupBand(score: number): PricingBand {
  for (const b of PRICING_TABLE) {
    if (score >= b.score_lo && score <= b.score_hi) return b;
  }
  throw new Error(`score ${score} outside any pricing band`);
}

function monthlyPayment(principal: number, apr: number, termMonths: number): number {
  const r = apr / 12;
  if (r === 0) return principal / termMonths;
  const n = termMonths;
  return (principal * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1);
}

function price(score: number, principal: number, termMonths: number): APROffer {
  const band = lookupBand(score);
  const mp = monthlyPayment(principal, band.apr, termMonths);
  const total = mp * termMonths;
  return {
    apr: band.apr,
    monthly_payment: Math.round(mp * 100) / 100,
    total_repayment: Math.round(total * 100) / 100,
    pricing_tier: band.tier,
  };
}

// ---------------------------------------------------------------------------
// Adverse-action notice generation — mirrors underwriting/notices.py
// ---------------------------------------------------------------------------

const FEATURE_TO_REASON: Record<string, { code: string; description: string }> = {
  revolving_utilization: {
    code: "revolving_balance_too_high",
    description: "Proportion of revolving balances to revolving credit limits is too high",
  },
  age: {
    code: "age_excluded_under_ecoa",
    description: "Insufficient time at current credit-history depth (age signal suppressed under ECOA)",
  },
  num_late_30_59: {
    code: "delinquent_past_due_accounts",
    description: "Number of accounts 30 to 59 days past due is too high",
  },
  debt_ratio: {
    code: "debt_to_income_too_high",
    description: "Total debt relative to monthly income is too high",
  },
  monthly_income: {
    code: "income_insufficient_for_amount_requested",
    description: "Income is insufficient for the credit amount requested",
  },
  num_open_credit_lines: {
    code: "too_many_open_credit_lines",
    description: "Number of open accounts is too high",
  },
  num_late_90: {
    code: "serious_delinquency_on_file",
    description: "Number of 90-day-plus delinquencies on file",
  },
  num_dependents: {
    code: "household_obligations_too_high",
    description: "Household obligations relative to income are too high",
  },
};

function noticeId(): string {
  // Match underwriting/notices.py: AAN-<12 hex chars>
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `AAN-${hex}`;
}

function buildNotice(
  applicationId: string,
  topAttribs: { feature: string; rawValue: number; contribution: number }[],
  firedPolicyRules: PolicyRule[],
  modelScore: number,
): AdverseActionNotice {
  const reasonFactors: ReasonFactor[] = [];
  for (const a of topAttribs) {
    const mapped = FEATURE_TO_REASON[a.feature] ?? {
      code: a.feature,
      description: `Adverse factor: ${a.feature}`,
    };
    // ECOA prohibits age-driven reasons in adverse-action notices.
    if (mapped.code === "age_excluded_under_ecoa") continue;
    reasonFactors.push({
      feature: a.feature,
      raw_value: a.rawValue,
      contribution: a.contribution,
      reason_code: mapped.code,
      reason_description: mapped.description,
    });
  }

  return {
    notice_id: noticeId(),
    issued_at: new Date().toISOString(),
    application_id: applicationId,
    primary_reason_codes: reasonFactors,
    fired_policy_rules: firedPolicyRules,
    credit_score_disclosure: {
      model: MODEL_VERSION,
      score: modelScore,
      score_range_lo: 300,
      score_range_hi: 850,
      source: "in-house federated DP-trained model (synthetic data)",
      date: new Date().toISOString(),
    },
    consumer_reporting_agency: null,
  };
}

// ---------------------------------------------------------------------------
// Top-level decisioning
// ---------------------------------------------------------------------------

export async function decide(app: Application): Promise<Decision> {
  const { score, probDefault } = await scoreApplication(app);
  const rules = evaluatePolicy(app);
  const ruleFailures = rules.filter((r) => !r.passed);
  const scorePasses = score >= BORROW_THRESHOLD;
  const approved = scorePasses && ruleFailures.length === 0;

  if (approved) {
    const offer = price(score, app.requested_amount, app.requested_term_months);
    return {
      application_id: app.application_id,
      decided_at: new Date().toISOString(),
      outcome: "approve",
      model_score: score,
      model_prob_default: probDefault,
      model_version: MODEL_VERSION,
      policy_rules_evaluated: rules,
      offer,
      notice: null,
    };
  }

  const attribs = await attribute(app);
  const topAttribs = topNegativeFactors(attribs, 4);
  const notice = buildNotice(app.application_id, topAttribs, ruleFailures, score);

  return {
    application_id: app.application_id,
    decided_at: new Date().toISOString(),
    outcome: "deny",
    model_score: score,
    model_prob_default: probDefault,
    model_version: MODEL_VERSION,
    policy_rules_evaluated: rules,
    offer: null,
    notice,
  };
}
