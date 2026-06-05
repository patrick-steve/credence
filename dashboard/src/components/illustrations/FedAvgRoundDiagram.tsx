/**
 * Single FedAvg round, drawn as a four-step protocol diagram.
 *   1. broadcast: server pushes global weights to each bank
 *   2. local train: each bank runs E epochs on its private rows
 *   3. return: each bank ships back its updated weights + sample count
 *   4. average: server computes weighted mean → next global weights
 *
 * Thin-line ink schematic. No animations; the diagram is read, not watched.
 * Geometry is named so labels stay inside their boxes / the viewBox.
 */
export function FedAvgRoundDiagram() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";

  // viewBox widened so step-4 averaging formula has space at the right edge.
  const W = 860;
  const H = 320;

  // Server box (top center)
  const server = { x: 360, y: 20, w: 140, h: 44 };

  // Three bank boxes (bottom row)
  const bankY = 220;
  const bankW = 130;
  const bankH = 68;
  const banks = [
    { x: 60,  letter: "a" },
    { x: 365, letter: "b" },  // centered horizontally with server
    { x: 670, letter: "c" },
  ];
  const cBank = (b: { x: number }) => b.x + bankW / 2;
  const cServer = server.x + server.w / 2;
  const serverBottom = server.y + server.h;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="One round of FedAvg: server broadcasts global weights to each bank, each bank trains locally on its private rows, each bank ships back its updated weights and sample count, and the server averages weighted by sample count to produce the next global model."
    >
      <defs>
        <marker id="far-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
      </defs>
      <style>{`
        .l-far  { font-family: var(--font-serif), Georgia, serif; font-size: 12px;   fill: ${ink}; }
        .lf-far { font-family: var(--font-serif), Georgia, serif; font-size: 10.5px; fill: ${inkFaint}; font-style: italic; }
        .n-far  { font-family: var(--font-mono),  monospace;     font-size: 11px;   fill: ${ink}; }
        .step-num { font-family: var(--font-display), Georgia, serif; font-size: 30px; fill: ${ink}; }
        .stroke         { stroke: ${ink};    fill: none; stroke-width: 1; }
        .stroke-dashed  { stroke: ${inkFaint}; fill: none; stroke-width: 0.75; stroke-dasharray: 2 3; }
      `}</style>

      {/* Server */}
      <rect x={server.x} y={server.y} width={server.w} height={server.h} rx="2" className="stroke" />
      <text x={cServer} y={server.y + 22} textAnchor="middle" className="l-far">global  w_t</text>
      <text x={cServer} y={server.y + 38} textAnchor="middle" className="lf-far">server</text>

      {/* Banks */}
      {banks.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={bankY} width={bankW} height={bankH} rx="2" className="stroke" />
          <text x={cBank(b)} y={bankY + 22} textAnchor="middle" className="l-far">bank {b.letter}</text>
          <text x={cBank(b)} y={bankY + 40} textAnchor="middle" className="n-far">{`w_t+1^${b.letter}`}</text>
          <text x={cBank(b)} y={bankY + 58} textAnchor="middle" className="lf-far">n=8000</text>
        </g>
      ))}

      {/* Arrows: server → banks (broadcast, step 1, dashed) */}
      {banks.map((b, i) => {
        const x1 = cServer - 30 + i * 30;            // slight horizontal fan from server bottom
        const y1 = serverBottom;
        const x2 = cBank(b);
        const y2 = bankY;
        return (
          <path
            key={`bcast-${i}`}
            d={`M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`}
            className="stroke-dashed"
            markerEnd="url(#far-arr)"
          />
        );
      })}

      {/* Arrows: banks → server (return, step 3, solid). Offset slightly so they don't
          render on top of the broadcast arrows. */}
      {banks.map((b, i) => {
        const x1 = cBank(b) + 8;
        const y1 = bankY;
        const x2 = cServer - 18 + i * 18;
        const y2 = serverBottom;
        return (
          <path
            key={`ret-${i}`}
            d={`M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`}
            className="stroke"
            markerEnd="url(#far-arr)"
          />
        );
      })}

      {/* Step legend column: numbers + short captions in the middle band */}
      <g transform="translate(40, 110)">
        <text x="0"  y="0"  className="step-num">1</text>
        <text x="32" y="-4" className="l-far">broadcast w_t</text>
        <text x="32" y="12" className="lf-far">dashed lines, server to banks</text>

        <text x="0"  y="46" className="step-num">2</text>
        <text x="32" y="42" className="l-far">local train, E epochs</text>
        <text x="32" y="58" className="lf-far">each bank trains on its own rows</text>

        <text x="0"  y="92" className="step-num">3</text>
        <text x="32" y="88" className="l-far">return w_t+1^i, n_i</text>
        <text x="32" y="104" className="lf-far">solid lines, banks back to server</text>
      </g>

      {/* Step 4 — placed on the right-hand side, anchored so the formula stays
          inside the viewBox no matter how wide it is in mono characters. */}
      <g>
        <text x="500" y="110" className="step-num">4</text>
        <text x="532" y="106" className="l-far">weighted average</text>
        <text x="532" y="122" className="lf-far">server forms the next global model</text>
        <text
          x={W - 20}
          y="150"
          textAnchor="end"
          className="n-far"
          style={{ fontSize: 13 }}
        >
          w_t+1 = Σ (n_i / N) · w_t+1^i
        </text>
        <text
          x={W - 20}
          y="168"
          textAnchor="end"
          className="lf-far"
        >
          weighted by each bank&apos;s sample count
        </text>
      </g>

      {/* Footer */}
      <g transform={`translate(40, ${H - 12})`}>
        <text x="0" y="0" className="lf-far" fill={accent}>
          rows never leave a bank · only weights move
        </text>
      </g>
    </svg>
  );
}
