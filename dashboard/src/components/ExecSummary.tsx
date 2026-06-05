import type { Results } from "@/lib/types";
import { auc, eps } from "@/lib/format";

/**
 * Three findings, side by side, at the top of the page. Each one is a short
 * statement plus the one number that backs it. No giant hero metric; no
 * gradient text; readable on a phone and on a 27-inch monitor.
 */
export function ExecSummary({ results }: { results: Results }) {
  const baseline = results.baseline?.results;
  const dpEps = baseline?.dp_fedavg?.epsilon;
  const dpAuc = baseline?.dp_fedavg?.auc;
  const fedAuc = baseline?.fedavg?.auc;
  const centAuc = baseline?.centralized?.auc;

  const fedAvgVsCent = centAuc && fedAuc ? centAuc - fedAuc : null;
  const dpVsFed = fedAuc && dpAuc ? fedAuc - dpAuc : null;

  // From the non-IID sweep
  const ni = results.non_iid?.by_alpha;
  const niGapHigh = ni?.["0.1"]
    ? (ni["0.1"].fedavg.auc - ni["0.1"].dp_fedavg.auc)
    : null;
  const niGapLow = ni?.["10.0"]
    ? (ni["10.0"].fedavg.auc - ni["10.0"].dp_fedavg.auc)
    : null;

  const findings = [
    {
      ord: "I",
      title: "Federation costs little",
      number: fedAvgVsCent !== null ? `−${(fedAvgVsCent * 100).toFixed(1)} pts` : "—",
      body: (
        <>
          FedAvg drops {fedAvgVsCent !== null ? `${(fedAvgVsCent * 100).toFixed(1)}` : "—"} AUC points vs centralized training while never moving a row across institutions.
        </>
      ),
    },
    {
      ord: "II",
      title: "Privacy is moderate but real",
      number:
        dpEps && dpVsFed !== null
          ? `−${(dpVsFed * 100).toFixed(1)} pts @ ε=${eps(dpEps)}`
          : "—",
      body: (
        <>
          DP-FedAvg gives up {dpVsFed !== null ? `${(dpVsFed * 100).toFixed(1)}` : "—"} more AUC points for a single-digit privacy budget; returns to loosening ε flatten past ε ≈ 10.
        </>
      ),
    },
    {
      ord: "III",
      title: "DP hurts most under skew",
      number:
        niGapHigh !== null && niGapLow !== null
          ? `${(niGapHigh * 100).toFixed(1)} → ${(niGapLow * 100).toFixed(1)} pts`
          : "—",
      body: (
        <>
          The privacy cost widens from {niGapLow !== null ? `${(niGapLow * 100).toFixed(1)}` : "—"} AUC points in the near-IID regime to {niGapHigh !== null ? `${(niGapHigh * 100).toFixed(1)}` : "—"} under severe Dirichlet skew (α = 0.1).
        </>
      ),
    },
  ];

  return (
    <section className="border-b border-rule">
      <div className="roman font-display py-4">findings · in three sentences</div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-12 gap-y-8 pb-10 pt-2">
        {findings.map((f) => (
          <div key={f.ord} className="border-t border-rule-soft pt-5">
            <div className="flex items-baseline gap-3 mb-3">
              <span className="font-display text-[14px] text-ink-faint tracking-widest">{f.ord}</span>
              <span className="font-display text-[19px] text-ink">{f.title}</span>
            </div>
            <div className="font-mono text-[16px] text-accent-dp mb-3">{f.number}</div>
            <p className="font-serif text-[15px] text-ink-2 leading-relaxed">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
