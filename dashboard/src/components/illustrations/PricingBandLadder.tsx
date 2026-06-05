/**
 * Score-to-APR pricing band ladder.
 *
 *   300 ──────┬──────┬──────┬──────┬──────┬─ 850
 *           deny    sub    near   prime  super
 *           ───    ─prime  ─prime         ─prime
 *           29.99%  19.99% 13.99% 9.99%  6.99%
 *
 * The 600 threshold (policy gate) is highlighted in ochre. Anything below
 * the gate is the deny region — it gets an APR in the table for
 * completeness, but the policy rule engine refuses to originate there.
 */

type Band = { lo: number; hi: number; apr: number; tier: string; deny?: boolean };
const BANDS: Band[] = [
  { lo: 300, hi: 599, apr: 0.2999, tier: "deep_subprime", deny: true },
  { lo: 600, hi: 659, apr: 0.1999, tier: "subprime" },
  { lo: 660, hi: 719, apr: 0.1399, tier: "near_prime" },
  { lo: 720, hi: 779, apr: 0.0999, tier: "prime" },
  { lo: 780, hi: 850, apr: 0.0699, tier: "super_prime" },
];

export function PricingBandLadder() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";
  const accentSoft = "oklch(0.92 0.06 50)";

  const W = 1100;
  const H = 280;
  const margin = { left: 60, right: 60, top: 70, bottom: 70 };
  const axisY = 170;
  const minScore = 300;
  const maxScore = 850;
  const xOf = (s: number) =>
    margin.left + ((s - minScore) / (maxScore - minScore)) * (W - margin.left - margin.right);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="The credit-score axis runs from 300 to 850, divided into five pricing bands. Below 600 is the deny region — the policy gate refuses origination there. Above 600 the APR steps down through subprime, near-prime, prime, to super-prime, from 19.99 percent at 600 to 6.99 percent at 850."
    >
      <defs>
        <pattern id="pbl-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={accent} strokeWidth="0.6" />
        </pattern>
      </defs>
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 13px; fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 11.5px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono), monospace; font-size: 13px; fill: ${ink}; }
        .nf { font-family: var(--font-mono), monospace; font-size: 11px; fill: ${inkFaint}; }
        .nc { font-family: var(--font-mono), monospace; font-size: 13px; fill: ${accent}; }
        .stroke        { stroke: ${ink};      fill: none; stroke-width: 1; }
        .stroke-accent { stroke: ${accent};   fill: none; stroke-width: 1.25; }
        .stroke-faint  { stroke: ${inkFaint}; fill: none; stroke-width: 0.75; }
      `}</style>

      {/* Header */}
      <text x={margin.left} y="28" className="l">score → APR · the lender&apos;s risk-based pricing table</text>
      <text x={margin.left} y="46" className="lf">a single table, five bands; the policy gate at 600 makes the 300–599 band unreachable in practice</text>

      {/* Axis line */}
      <line x1={xOf(minScore)} y1={axisY} x2={xOf(maxScore)} y2={axisY} className="stroke" />

      {/* Bands */}
      {BANDS.map((b, i) => {
        const x1 = xOf(b.lo);
        const x2 = xOf(b.hi);
        const w = x2 - x1;
        const cx = (x1 + x2) / 2;
        return (
          <g key={i}>
            {/* Band background — hatched ochre for deny, plain ink frame otherwise */}
            {b.deny ? (
              <rect x={x1} y={axisY - 14} width={w} height={28} fill="url(#pbl-hatch)" stroke={accent} strokeWidth="0.8" />
            ) : (
              <rect x={x1} y={axisY - 14} width={w} height={28} fill="oklch(0.98 0.005 75)" className="stroke" />
            )}

            {/* APR above */}
            <text x={cx} y={axisY - 30} textAnchor="middle" className={b.deny ? "nc" : "n"}>
              {(b.apr * 100).toFixed(2)}%
            </text>

            {/* Tier name below */}
            <text x={cx} y={axisY + 36} textAnchor="middle" className="l">
              {b.tier.replace("_", " ")}
            </text>

            {/* Range below tier name */}
            <text x={cx} y={axisY + 52} textAnchor="middle" className="nf">
              {b.lo}–{b.hi}
            </text>
          </g>
        );
      })}

      {/* "deny region" callout above the deep_subprime band */}
      <text x={xOf(450)} y={axisY - 50} textAnchor="middle" className="lf" fill={accent}>
        deny region — the policy gate at 600 forbids origination here
      </text>
      <line
        x1={xOf(450)} y1={axisY - 44} x2={xOf(450)} y2={axisY - 36}
        className="stroke-accent"
      />

      {/* Policy gate marker at 600 */}
      <g>
        <line
          x1={xOf(600)} y1={axisY - 30} x2={xOf(600)} y2={axisY + 62}
          stroke={accent} strokeWidth="1.5"
        />
        <circle cx={xOf(600)} cy={axisY - 30} r="4" fill={accent} />
        <text x={xOf(600)} y={axisY - 40} textAnchor="middle" className="nc">600</text>
        <text x={xOf(600) + 8} y={axisY + 78} className="lf" fill={accent}>policy gate</text>
      </g>

      {/* Axis endpoint labels */}
      <text x={xOf(minScore)} y={axisY + 78} textAnchor="middle" className="nf">300</text>
      <text x={xOf(maxScore)} y={axisY + 78} textAnchor="middle" className="nf">850</text>

      {/* Footer note */}
      <text x={margin.left} y={H - 14} className="lf">
        the model trained under ε ≈ 8 puts every approved scenario in the super-prime band — see the recalibration note in §V
      </text>
    </svg>
  );
}
