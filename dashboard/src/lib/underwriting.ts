/**
 * Types for the underwriting service's snapshot
 * (dashboard/public/underwriting_scenarios.json).
 *
 * These mirror underwriting/schemas.py — keep in sync when changing either.
 */

export type Application = {
  application_id: string;
  requested_amount: number;
  requested_term_months: number;
  revolving_utilization: number;
  age: number;
  num_late_30_59: number;
  debt_ratio: number;
  monthly_income: number;
  num_open_credit_lines: number;
  num_late_90: number;
  num_dependents: number;
  eligibility_group?: number;
};

export type PolicyRule = {
  rule_id: string;
  description: string;
  passed: boolean;
  value: number | null;
  threshold: number | null;
};

export type APROffer = {
  apr: number;
  monthly_payment: number;
  total_repayment: number;
  pricing_tier: string;
};

export type ReasonFactor = {
  feature: string;
  raw_value: number;
  contribution: number;
  reason_code: string;
  reason_description: string;
};

export type AdverseActionNotice = {
  notice_id: string;
  issued_at: string;
  application_id: string;
  primary_reason_codes: ReasonFactor[];
  fired_policy_rules: PolicyRule[];
  credit_score_disclosure: {
    model: string;
    score: number;
    score_range_lo: number;
    score_range_hi: number;
    source: string;
    date: string;
  };
  consumer_reporting_agency: unknown | null;
};

export type Decision = {
  application_id: string;
  decided_at: string;
  outcome: "approve" | "deny";
  model_score: number;
  model_prob_default: number;
  model_version: string;
  policy_rules_evaluated: PolicyRule[];
  offer: APROffer | null;
  notice: AdverseActionNotice | null;
};

export type LoanRecord = {
  loan_id: string;
  application_id: string;
  borrower_id: string;
  principal: number;
  apr: number;
  term_months: number;
  monthly_payment: number;
  pricing_tier: string;
  state: "current" | "30dpd" | "60dpd" | "90dpd" | "charged_off" | "paid_off";
  months_paid: number;
  missed_payments_in_row: number;
  balance_remaining: number;
  originated_at: string;
  history: { at: string; event: string; new_state: string; balance_remaining: number }[];
};

export type Scenario = {
  narrative: string;
  application: Application;
  decision: Decision;
  loan: LoanRecord | null;
};

export type ServiceMetrics = {
  decisions: {
    total: number;
    approve: number;
    deny: number;
    approval_rate: number;
  };
  pricing: {
    n_offers: number;
    apr_mean: number | null;
    tier_distribution: Record<string, number>;
  };
  denial_reasons: Record<string, number>;
  portfolio: {
    n_loans: number;
    state_distribution: Record<string, number>;
  };
  model_version: string;
  as_of: string;
};

export type ScenariosFile = {
  scenarios: Scenario[];
  metrics: ServiceMetrics | null;
};

export async function loadScenarios(): Promise<ScenariosFile> {
  const r = await fetch("/underwriting_scenarios.json", { cache: "no-store" });
  if (!r.ok) throw new Error(`underwriting_scenarios.json: ${r.status}`);
  return (await r.json()) as ScenariosFile;
}
