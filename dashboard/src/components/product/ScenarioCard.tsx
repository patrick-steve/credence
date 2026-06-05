import type { Scenario } from "@/lib/underwriting";

const FEATURE_LABEL: Record<string, string> = {
  revolving_utilization: "Revolving utilization",
  age: "Age",
  num_late_30_59: "30–59 dpd accounts",
  debt_ratio: "Debt-to-income",
  monthly_income: "Monthly income ($)",
  num_open_credit_lines: "Open credit lines",
  num_late_90: "90+ dpd accounts",
  num_dependents: "Dependents",
};

function fmtMoney(n: number) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
function fmtPct(n: number, digits = 2) {
  return `${(n * 100).toFixed(digits)}%`;
}

export function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const { application: a, decision: d, loan, narrative } = scenario;
  const isApprove = d.outcome === "approve";

  return (
    <article className="border-t border-rule pt-8 mt-12 first:mt-0 first:border-t-0 first:pt-0">
      {/* Header: id + narrative + outcome chip */}
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 mb-4">
        <span className="font-mono text-[13px] text-ink-faint">{a.application_id}</span>
        <span className="font-serif italic text-ink-2 text-[15px]">{narrative}</span>
        <div className="grow" />
        <span
          className={
            "font-display text-[18px] tracking-tight " +
            (isApprove ? "text-ink" : "text-accent-dp")
          }
        >
          {isApprove ? "Approved" : "Denied"}
        </span>
      </div>

      {/* Body: three columns — application, decision, outcome */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-10 gap-y-8">
        {/* Application */}
        <div>
          <div className="roman font-display mb-3">application</div>
          <dl className="font-mono text-[13px] grid grid-cols-[1fr_auto] gap-y-1.5 max-w-prose">
            {Object.entries(FEATURE_LABEL).map(([k, label]) => {
              const v = (a as unknown as Record<string, number>)[k];
              const display =
                k === "monthly_income"
                  ? fmtMoney(v)
                  : k === "revolving_utilization" || k === "debt_ratio"
                  ? v.toFixed(2)
                  : String(v);
              return (
                <div key={k} className="contents">
                  <dt className="text-ink-faint pr-3">{label}</dt>
                  <dd className="text-ink text-right">{display}</dd>
                </div>
              );
            })}
            <div className="contents">
              <dt className="text-ink-faint pr-3 pt-2">Amount requested</dt>
              <dd className="text-ink text-right pt-2">{fmtMoney(a.requested_amount)}</dd>
            </div>
            <div className="contents">
              <dt className="text-ink-faint pr-3">Term</dt>
              <dd className="text-ink text-right">{a.requested_term_months} mo</dd>
            </div>
          </dl>
        </div>

        {/* Decision */}
        <div>
          <div className="roman font-display mb-3">decision</div>
          <dl className="font-mono text-[13px] grid grid-cols-[1fr_auto] gap-y-1.5 max-w-prose">
            <div className="contents">
              <dt className="text-ink-faint pr-3">Model score</dt>
              <dd className="text-ink text-right">{d.model_score}</dd>
            </div>
            <div className="contents">
              <dt className="text-ink-faint pr-3">P(default)</dt>
              <dd className="text-ink text-right">{d.model_prob_default.toFixed(4)}</dd>
            </div>
            <div className="contents">
              <dt className="text-ink-faint pr-3">Model version</dt>
              <dd className="text-ink text-right">{d.model_version}</dd>
            </div>
          </dl>

          <div className="roman font-display mt-6 mb-3">policy rules</div>
          <ul className="font-mono text-[12.5px] space-y-1.5 max-w-prose">
            {d.policy_rules_evaluated.map((r) => (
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
        </div>

        {/* Outcome panel */}
        <div>
          {isApprove && d.offer ? (
            <>
              <div className="roman font-display mb-3">offer</div>
              <div className="font-mono text-[14px] space-y-2">
                <div className="flex justify-between"><span className="text-ink-faint">APR</span><span className="text-ink">{fmtPct(d.offer.apr)}</span></div>
                <div className="flex justify-between"><span className="text-ink-faint">Monthly payment</span><span className="text-ink">{fmtMoney(d.offer.monthly_payment)}</span></div>
                <div className="flex justify-between"><span className="text-ink-faint">Total repayment</span><span className="text-ink">{fmtMoney(d.offer.total_repayment)}</span></div>
                <div className="flex justify-between"><span className="text-ink-faint">Pricing tier</span><span className="text-ink">{d.offer.pricing_tier}</span></div>
              </div>

              {loan && (
                <>
                  <div className="roman font-display mt-6 mb-3">servicing state</div>
                  <ServicingState loan={loan} />
                </>
              )}
            </>
          ) : d.notice ? (
            <AdverseActionNoticeView notice={d.notice} />
          ) : null}
        </div>
      </div>
    </article>
  );
}

function ServicingState({ loan }: { loan: import("@/lib/underwriting").LoanRecord }) {
  const stages = ["current", "30dpd", "60dpd", "90dpd", "charged_off"];
  const ix = stages.indexOf(loan.state);
  return (
    <div>
      <div className="font-mono text-[13px] text-ink-faint mb-2">
        loan {loan.loan_id} · {loan.months_paid} on-time · {loan.missed_payments_in_row} missed in a row
      </div>
      <div className="flex items-center gap-x-1 mb-2">
        {stages.map((s, i) => (
          <div key={s} className="flex items-center gap-x-1">
            <span
              className={
                "font-mono text-[11px] uppercase tracking-wide " +
                (i === ix ? "text-accent-dp" : i < ix ? "text-ink-2" : "text-ink-faint")
              }
            >
              {s}
            </span>
            {i < stages.length - 1 && (
              <span className="text-ink-faint">→</span>
            )}
          </div>
        ))}
      </div>
      <div className="font-mono text-[12.5px] text-ink-faint">
        balance remaining: ${loan.balance_remaining.toLocaleString()}
      </div>
    </div>
  );
}

function AdverseActionNoticeView({ notice }: { notice: import("@/lib/underwriting").AdverseActionNotice }) {
  return (
    <div>
      <div className="roman font-display mb-3 text-accent-dp">adverse-action notice</div>
      <div className="font-mono text-[12.5px] text-ink-faint mb-3">{notice.notice_id}</div>

      {notice.fired_policy_rules.length > 0 && (
        <>
          <div className="font-serif italic text-[13px] text-ink-2 mb-2">policy rules cited</div>
          <ul className="font-mono text-[12.5px] space-y-1 mb-4">
            {notice.fired_policy_rules.map((r) => (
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

      {notice.primary_reason_codes.length > 0 && (
        <>
          <div className="font-serif italic text-[13px] text-ink-2 mb-2">primary reason codes (FCRA)</div>
          <ul className="font-mono text-[12.5px] space-y-1">
            {notice.primary_reason_codes.map((rf, i) => (
              <li key={i} className="text-ink">
                <span className="text-accent-dp">·</span> {rf.reason_code}
                <div className="text-ink-faint pl-3 font-serif italic text-[12px] not-italic">
                  {rf.reason_description}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-4 pt-3 border-t border-rule-soft font-serif italic text-[11.5px] text-ink-faint">
        score {notice.credit_score_disclosure.score} · range {notice.credit_score_disclosure.score_range_lo}–{notice.credit_score_disclosure.score_range_hi} · {notice.credit_score_disclosure.model}
      </div>
    </div>
  );
}
