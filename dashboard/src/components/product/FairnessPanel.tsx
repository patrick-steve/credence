import type { FairnessReport } from "@/lib/types";

function pct(n: number, digits = 1) {
  return `${(n * 100).toFixed(digits)}%`;
}

/**
 * Two-group fair-lending panel for one model variant. Renders the
 * approval / base-rate / TPR / FPR comparison plus the demographic
 * parity ratio and the 80% rule pass/fail.
 */
export function FairnessPanel({
  variant,
  report,
}: {
  variant: string;
  report: FairnessReport;
}) {
  const passes = report.disparate_impact_passes_80_rule;
  const groups = report.per_group;

  return (
    <div>
      <div className="flex items-baseline gap-x-4 mb-3">
        <span className="roman font-display">{variant}</span>
        <span className="grow" />
        <span className="font-mono text-[12.5px] text-ink-faint">
          @ threshold {report.threshold}
        </span>
      </div>

      <table className="w-full font-mono text-[13px] mb-3">
        <thead>
          <tr className="text-ink-faint text-[11px] uppercase tracking-[0.14em] font-serif">
            <th className="text-left py-2 font-normal">group</th>
            <th className="text-right py-2 font-normal">n</th>
            <th className="text-right py-2 font-normal">approval</th>
            <th className="text-right py-2 font-normal">true default</th>
            <th className="text-right py-2 font-normal">TPR</th>
            <th className="text-right py-2 font-normal">FPR</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.group} className="border-t border-rule-soft">
              <td className="py-2 text-ink-2">group {g.group}</td>
              <td className="py-2 text-right">{g.n}</td>
              <td className="py-2 text-right text-ink">{pct(g.approval_rate)}</td>
              <td className="py-2 text-right text-ink-faint">{pct(g.base_rate)}</td>
              <td className="py-2 text-right">{pct(g.tpr_approve_given_nondefaulter)}</td>
              <td className="py-2 text-right">{pct(g.fpr_approve_given_defaulter)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="grid grid-cols-2 gap-x-4 text-[13px] font-mono">
        <div>
          <span className="text-ink-faint">DI ratio</span>{" "}
          <span className="text-ink">{report.demographic_parity_ratio.toFixed(3)}</span>
        </div>
        <div className="text-right">
          <span className="text-ink-faint">80% rule</span>{" "}
          <span className={passes ? "text-ink" : "text-accent-dp"}>
            {passes ? "PASS" : "FAIL"}
          </span>
        </div>
        <div>
          <span className="text-ink-faint">TPR gap</span>{" "}
          <span className="text-ink">{pct(report.tpr_gap, 2)}</span>
        </div>
        <div className="text-right">
          <span className="text-ink-faint">FPR gap</span>{" "}
          <span className="text-ink">{pct(report.fpr_gap, 2)}</span>
        </div>
      </div>
    </div>
  );
}
