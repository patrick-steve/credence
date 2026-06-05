/**
 * Visual of how the Dirichlet alpha parameter turns the dial from
 * sharp label-skew to near-IID. Three stacked bars per alpha; within
 * each bar, the dark segment is the positive class share.
 *
 * The proportions match the actual partition outputs at the seeds used
 * elsewhere; see data/generate_banks.py.
 */
export function DirichletPartitionDiagram() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";
  const fill = "oklch(0.92 0.012 75)";

  // Each row: (alpha, bank size + positive class rate per bank)
  const rows: { alpha: string; banks: { size: number; posRate: number; label: string }[] }[] = [
    { alpha: "α = 0.1",  banks: [
      { size: 2734,  posRate: 1.000, label: "bank a" },
      { size: 904,   posRate: 0.029, label: "bank b" },
      { size: 20362, posRate: 0.015, label: "bank c" },
    ] },
    { alpha: "α = 1.0",  banks: [
      { size: 1286,  posRate: 0.475, label: "bank a" },
      { size: 2013,  posRate: 0.833, label: "bank b" },
      { size: 20701, posRate: 0.037, label: "bank c" },
    ] },
    { alpha: "α = 10",   banks: [
      { size: 10302, posRate: 0.140, label: "bank a" },
      { size: 6811,  posRate: 0.106, label: "bank b" },
      { size: 6887,  posRate: 0.130, label: "bank c" },
    ] },
  ];

  // Geometry: bar area must leave horizontal room for the trailing count label,
  // which can be ~130 viewBox units at mono 10.5px ("n=20,362 · pos=100.0%").
  const W = 960;
  const rowH = 100;
  const headerH = 40;
  const footerH = 36;
  const totalH = headerH + rowH * rows.length + footerH;

  const labelColW = 100;            // alpha + bank-label column
  const barAreaX = labelColW + 20;
  const labelRightW = 160;          // reserved space for trailing count label
  const rightMargin = 20;
  const barAreaW = W - barAreaX - labelRightW - rightMargin;

  const maxBank = Math.max(...rows.flatMap((r) => r.banks.map((b) => b.size)));

  return (
    <svg
      viewBox={`0 0 ${W} ${totalH}`}
      className="w-full h-auto"
      role="img"
      aria-label="Three Dirichlet partitions of the same training pool at alphas 0.1, 1.0, and 10. Each row shows the three banks as horizontal bars; the bar length is the bank size, the dark portion is the positive class share. Small alpha produces extreme label skew; large alpha approaches the global rate of 12.8 percent."
    >
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 12px;   fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 10.5px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono),  monospace;     font-size: 10.5px; fill: ${ink}; }
        .a  { font-family: var(--font-display), Georgia, serif; font-size: 20px; fill: ${ink}; }
      `}</style>

      {/* Header */}
      <text x="0" y="14" className="lf">positive class share within each bank</text>
      <text x={barAreaX} y="32" className="lf">bar length = bank size · dark portion = defaulters</text>

      {rows.map((row, ri) => {
        const yBase = headerH + ri * rowH;
        return (
          <g key={ri}>
            {/* Alpha label */}
            <text x="0" y={yBase + 22} className="a">{row.alpha}</text>

            {row.banks.map((b, bi) => {
              const w = Math.max(2, (b.size / maxBank) * barAreaW);
              const y = yBase + bi * 22;
              const posW = w * b.posRate;
              return (
                <g key={bi}>
                  {/* bank label */}
                  <text x={labelColW - 6} y={y + 11} textAnchor="end" className="lf">{b.label}</text>
                  {/* total bar (light fill) */}
                  <rect x={barAreaX} y={y} width={w} height={14} fill={fill} stroke={ink} strokeWidth={0.5} />
                  {/* positive class share (accent) */}
                  <rect x={barAreaX} y={y} width={posW} height={14} fill={accent} />
                  {/* trailing count label — within the reserved right column */}
                  <text x={barAreaX + w + 8} y={y + 11} className="n">
                    n={b.size.toLocaleString()} · pos={(b.posRate * 100).toFixed(1)}%
                  </text>
                </g>
              );
            })}

            {/* per-row caption */}
            <text x={barAreaX} y={yBase + 92} className="lf">
              {ri === 0 && "one bank holds almost all the defaulters, two see almost none"}
              {ri === 1 && "still skewed; a single bank dominates the row count"}
              {ri === 2 && "near-IID: every bank sees roughly the global 12.8 percent positive rate"}
            </text>
          </g>
        );
      })}

      {/* Footer legend */}
      <g transform={`translate(0, ${totalH - 10})`}>
        <rect x="0" y="-10" width="14" height="10" fill={accent} />
        <text x="20" y="0" className="lf">positive class (default = 1)</text>
        <rect x="220" y="-10" width="14" height="10" fill={fill} stroke={ink} strokeWidth={0.5} />
        <text x="240" y="0" className="lf">negative class</text>
      </g>
    </svg>
  );
}
