"use client";

import { useEffect, useState } from "react";
import type { Decision, Scenario } from "@/lib/underwriting";

const UNDERWRITING_BASE =
  process.env.NEXT_PUBLIC_UNDERWRITING_URL ?? "http://127.0.0.1:8080";

type FormState = {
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
};

const DEFAULT_FORM: FormState = {
  requested_amount: 15_000,
  requested_term_months: 36,
  revolving_utilization: 0.25,
  age: 38,
  num_late_30_59: 0,
  debt_ratio: 0.28,
  monthly_income: 6_500,
  num_open_credit_lines: 6,
  num_late_90: 0,
  num_dependents: 1,
};

const FIELD_GROUPS: { title: string; fields: (keyof FormState)[] }[] = [
  {
    title: "Loan request",
    fields: ["requested_amount", "requested_term_months"],
  },
  {
    title: "Borrower features (model inputs)",
    fields: [
      "revolving_utilization",
      "age",
      "monthly_income",
      "debt_ratio",
      "num_late_30_59",
      "num_late_90",
      "num_open_credit_lines",
      "num_dependents",
    ],
  },
];

const FIELD_META: Record<keyof FormState, { label: string; step: number; min: number; max: number; format?: (n: number) => string }> = {
  requested_amount:        { label: "Amount requested ($)", step: 100, min: 100, max: 100_000 },
  requested_term_months:   { label: "Term (months)",         step: 1, min: 6, max: 120 },
  revolving_utilization:   { label: "Revolving utilization", step: 0.01, min: 0, max: 2.0 },
  age:                     { label: "Age",                   step: 1, min: 18, max: 120 },
  num_late_30_59:          { label: "30–59 day delinquencies", step: 1, min: 0, max: 20 },
  debt_ratio:              { label: "Debt-to-income ratio",  step: 0.01, min: 0, max: 5.0 },
  monthly_income:          { label: "Monthly income ($)",    step: 100, min: 0, max: 100_000 },
  num_open_credit_lines:   { label: "Open credit lines",     step: 1, min: 0, max: 50 },
  num_late_90:             { label: "90+ day delinquencies", step: 1, min: 0, max: 20 },
  num_dependents:          { label: "Dependents",            step: 1, min: 0, max: 12 },
};

type ServiceState = "checking" | "online" | "offline";

export function LiveApplicationForm({ scenarios }: { scenarios: Scenario[] }) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serviceState, setServiceState] = useState<ServiceState>("checking");

  // Health check on mount
  useEffect(() => {
    let cancelled = false;
    fetch(`${UNDERWRITING_BASE}/health`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setServiceState(d.status === "ok" ? "online" : "offline");
      })
      .catch(() => {
        if (!cancelled) setServiceState("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadPreset = (idx: number) => {
    if (idx < 0 || idx >= scenarios.length) return;
    const a = scenarios[idx].application;
    setForm({
      requested_amount: a.requested_amount,
      requested_term_months: a.requested_term_months,
      revolving_utilization: a.revolving_utilization,
      age: a.age,
      num_late_30_59: a.num_late_30_59,
      debt_ratio: a.debt_ratio,
      monthly_income: a.monthly_income,
      num_open_credit_lines: a.num_open_credit_lines,
      num_late_90: a.num_late_90,
      num_dependents: a.num_dependents,
    });
    setDecision(null);
    setError(null);
  };

  const submit = async () => {
    if (serviceState !== "online") return;
    setSubmitting(true);
    setError(null);
    setDecision(null);
    try {
      const application_id = `APP-live-${Date.now()}`;
      const body = { application_id, ...form };
      const r = await fetch(`${UNDERWRITING_BASE}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const text = await r.text();
        throw new Error(`HTTP ${r.status}: ${text}`);
      }
      const d = (await r.json()) as Decision;
      setDecision(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-12">
      {/* Left: form */}
      <div>
        <div className="flex items-center gap-x-3 mb-6">
          <ServiceIndicator state={serviceState} />
          <span className="font-mono text-[13px] text-ink-faint">
            {UNDERWRITING_BASE}
          </span>
        </div>

        <div className="mb-10">
          <label className="block font-serif italic text-[13px] text-ink-faint mb-2">
            Load a preset to pre-fill the form
          </label>
          <select
            className="w-full font-mono text-[14px] bg-paper-2 border border-rule px-4 py-3 outline-none focus:border-ink"
            onChange={(e) => loadPreset(parseInt(e.target.value, 10))}
            defaultValue=""
          >
            <option value="" disabled>— pick one —</option>
            {scenarios.map((s, i) => (
              <option key={s.application.application_id} value={i}>
                {s.application.application_id}  ·  {s.narrative}
              </option>
            ))}
          </select>
        </div>

        {FIELD_GROUPS.map((group) => (
          <fieldset key={group.title} className="mb-10">
            <legend className="roman font-display mb-5">{group.title}</legend>
            <div className="grid grid-cols-2 gap-x-5 gap-y-5">
              {group.fields.map((f) => {
                const meta = FIELD_META[f];
                return (
                  <div key={f}>
                    <label className="block font-serif italic text-[12.5px] text-ink-faint mb-1.5">
                      {meta.label}
                    </label>
                    <input
                      type="number"
                      step={meta.step}
                      min={meta.min}
                      max={meta.max}
                      value={form[f]}
                      onChange={(e) =>
                        setForm({ ...form, [f]: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full font-mono text-[14px] bg-paper-2 border border-rule px-3 py-2 outline-none focus:border-ink"
                    />
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}

        <button
          onClick={submit}
          disabled={submitting || serviceState !== "online"}
          className={
            "font-display text-[17px] border px-6 py-3 transition-colors mt-2 " +
            (serviceState === "online"
              ? "text-ink border-ink hover:bg-ink hover:text-paper"
              : "text-ink-faint border-rule-soft cursor-not-allowed")
          }
        >
          {submitting ? "Submitting…" : "Submit application →"}
        </button>

        {serviceState === "offline" && (
          <p className="mt-6 max-w-prose font-serif italic text-[13.5px] text-ink-faint leading-relaxed">
            The underwriting service isn&rsquo;t reachable at{" "}
            <span className="font-mono not-italic">{UNDERWRITING_BASE}</span>.
            Start it locally with{" "}
            <span className="font-mono not-italic">
              uvicorn underwriting.app:app --port 8080
            </span>
            , then reload this page. The pre-computed scenarios below render
            without needing the service running.
          </p>
        )}
      </div>

      {/* Right: result */}
      <div>
        <div className="roman font-display mb-6">live decision</div>
        {!decision && !error && (
          <p className="font-serif italic text-[15px] text-ink-faint max-w-prose leading-relaxed">
            The decision returned by the live service will render here&nbsp;—
            a credit score, the policy rules evaluated, and either an APR
            offer with monthly payment or an FCRA-shaped adverse-action
            notice with feature-level reason codes.
          </p>
        )}
        {error && (
          <p className="font-mono text-[13px] text-accent-dp">{error}</p>
        )}
        {decision && <DecisionView decision={decision} />}
      </div>
    </div>
  );
}

function ServiceIndicator({ state }: { state: ServiceState }) {
  const color =
    state === "online" ? "oklch(0.6 0.12 145)" :
    state === "offline" ? "oklch(0.55 0.140 50)" :
    "oklch(0.62 0.010 75)";
  const label =
    state === "online" ? "service online" :
    state === "offline" ? "service offline" : "checking…";
  return (
    <span className="inline-flex items-center gap-x-2">
      <span
        className="inline-block w-2 h-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="font-serif italic text-[12.5px] text-ink-2">{label}</span>
    </span>
  );
}

function DecisionView({ decision }: { decision: Decision }) {
  const isApprove = decision.outcome === "approve";
  return (
    <div>
      <div className="flex items-baseline gap-x-3 mb-4">
        <span className="font-mono text-[13px] text-ink-faint">{decision.application_id}</span>
        <span className="grow" />
        <span className={
          "font-display text-[20px] tracking-tight " +
          (isApprove ? "text-ink" : "text-accent-dp")
        }>
          {isApprove ? "Approved" : "Denied"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 font-mono text-[13.5px] mb-6 max-w-prose">
        <div className="flex justify-between"><span className="text-ink-faint">Model score</span><span className="text-ink">{decision.model_score}</span></div>
        <div className="flex justify-between"><span className="text-ink-faint">P(default)</span><span className="text-ink">{decision.model_prob_default.toFixed(4)}</span></div>
      </div>

      {isApprove && decision.offer ? (
        <div>
          <div className="roman font-display mb-2">offer</div>
          <div className="font-mono text-[13.5px] space-y-1.5 max-w-prose">
            <div className="flex justify-between"><span className="text-ink-faint">APR</span><span className="text-ink">{(decision.offer.apr * 100).toFixed(2)}%</span></div>
            <div className="flex justify-between"><span className="text-ink-faint">Monthly payment</span><span className="text-ink">${decision.offer.monthly_payment.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-ink-faint">Total repayment</span><span className="text-ink">${decision.offer.total_repayment.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-ink-faint">Pricing tier</span><span className="text-ink">{decision.offer.pricing_tier}</span></div>
          </div>
        </div>
      ) : decision.notice ? (
        <div>
          <div className="roman font-display mb-2 text-accent-dp">adverse-action notice</div>
          <div className="font-mono text-[12.5px] text-ink-faint mb-3">{decision.notice.notice_id}</div>

          {decision.notice.fired_policy_rules.length > 0 && (
            <>
              <div className="font-serif italic text-[12.5px] text-ink-2 mb-1.5">policy rules cited</div>
              <ul className="font-mono text-[12.5px] space-y-1 mb-4 max-w-prose">
                {decision.notice.fired_policy_rules.map((r) => (
                  <li key={r.rule_id} className="text-ink">
                    <span className="text-accent-dp">·</span> {r.rule_id}
                    <span className="text-ink-faint">
                      {r.value !== null && r.threshold !== null
                        ? `  ·  ${typeof r.value === "number" ? r.value.toFixed(2) : r.value} vs ${typeof r.threshold === "number" ? r.threshold.toFixed(2) : r.threshold}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {decision.notice.primary_reason_codes.length > 0 && (
            <>
              <div className="font-serif italic text-[12.5px] text-ink-2 mb-1.5">primary reason codes (FCRA)</div>
              <ul className="font-mono text-[12.5px] space-y-1 max-w-prose">
                {decision.notice.primary_reason_codes.map((rf, i) => (
                  <li key={i} className="text-ink">
                    <span className="text-accent-dp">·</span> {rf.reason_code}
                    <div className="text-ink-faint pl-3 font-serif text-[12px] not-italic">
                      {rf.reason_description}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}

      {/* Policy rule overview */}
      <details className="mt-6 group">
        <summary className="cursor-pointer font-serif italic text-[12.5px] text-ink-faint hover:text-ink-2">
          show all {decision.policy_rules_evaluated.length} policy rules evaluated
        </summary>
        <ul className="mt-2 font-mono text-[12px] space-y-1">
          {decision.policy_rules_evaluated.map((r) => (
            <li key={r.rule_id} className="grid grid-cols-[16px_minmax(0,1fr)_auto] gap-x-2">
              <span className={r.passed ? "text-ink-faint" : "text-accent-dp"}>
                {r.passed ? "✓" : "✗"}
              </span>
              <span className="text-ink-2">{r.rule_id}</span>
              <span className="text-ink-faint text-right">
                {r.value !== null && r.threshold !== null
                  ? `${typeof r.value === "number" ? r.value.toFixed(2) : r.value} / ${typeof r.threshold === "number" ? r.threshold.toFixed(2) : r.threshold}`
                  : ""}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
