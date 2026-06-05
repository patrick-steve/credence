import type { ServiceMetrics } from "@/lib/underwriting";

function fmtPct(n: number | null | undefined, digits = 1) {
  if (n === null || n === undefined) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function PortfolioMetrics({ m }: { m: ServiceMetrics }) {
  const tierOrder = ["super_prime", "prime", "near_prime", "subprime", "deep_subprime"];
  const stateOrder = ["current", "30dpd", "60dpd", "90dpd", "charged_off", "paid_off"];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-12 gap-y-10">
      <div>
        <div className="roman font-display mb-3">decisions</div>
        <div className="font-mono text-[14px] space-y-2">
          <div className="flex justify-between"><span className="text-ink-faint">total</span><span className="text-ink">{m.decisions.total}</span></div>
          <div className="flex justify-between"><span className="text-ink-faint">approve</span><span className="text-ink">{m.decisions.approve}</span></div>
          <div className="flex justify-between"><span className="text-ink-faint">deny</span><span className="text-ink">{m.decisions.deny}</span></div>
          <div className="flex justify-between pt-2 border-t border-rule-soft"><span className="text-ink-faint">approval rate</span><span className="text-ink">{fmtPct(m.decisions.approval_rate)}</span></div>
        </div>
      </div>

      <div>
        <div className="roman font-display mb-3">pricing</div>
        <div className="font-mono text-[14px] space-y-2">
          <div className="flex justify-between"><span className="text-ink-faint">offers</span><span className="text-ink">{m.pricing.n_offers}</span></div>
          <div className="flex justify-between"><span className="text-ink-faint">mean APR</span><span className="text-ink">{m.pricing.apr_mean !== null ? fmtPct(m.pricing.apr_mean, 2) : "—"}</span></div>
        </div>
        <div className="font-serif italic text-[12px] text-ink-faint mt-3 mb-1">tier distribution</div>
        <div className="font-mono text-[13px] space-y-1">
          {tierOrder.map((tier) => {
            const v = m.pricing.tier_distribution[tier] ?? 0;
            return v ? (
              <div key={tier} className="flex justify-between"><span className="text-ink-2">{tier}</span><span className="text-ink">{v}</span></div>
            ) : null;
          })}
        </div>
      </div>

      <div>
        <div className="roman font-display mb-3">portfolio</div>
        <div className="font-mono text-[14px] mb-2">
          <div className="flex justify-between"><span className="text-ink-faint">loans</span><span className="text-ink">{m.portfolio.n_loans}</span></div>
        </div>
        <div className="font-serif italic text-[12px] text-ink-faint mb-1">state distribution</div>
        <div className="font-mono text-[13px] space-y-1">
          {stateOrder.map((s) => {
            const v = m.portfolio.state_distribution[s] ?? 0;
            return v ? (
              <div key={s} className="flex justify-between">
                <span className={s === "current" || s === "paid_off" ? "text-ink-2" : "text-accent-dp"}>{s}</span>
                <span className="text-ink">{v}</span>
              </div>
            ) : null;
          })}
        </div>
      </div>
    </div>
  );
}
