/**
 * Thin-line ink schematic of the system.
 * Three banks → averaging server → DP noise → off-chain model → oracle → contract.
 * Kept SVG-native and deterministic so it renders identically on the server.
 */
export function ArchitectureDiagram() {
  // Color tokens — read from CSS vars where possible. We use literal
  // oklch() values here so the SVG renders with no JS / no var resolution.
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.550 0.140 50)";

  return (
    <svg
      viewBox="0 0 880 180"
      className="w-full h-auto"
      role="img"
      aria-label="Architecture: three banks federate weights into an averaging server, DP noise is added per client, the resulting model scores borrowers off-chain, and an oracle writes those scores into an on-chain registry."
    >
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
        <marker id="arr-accent" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
        </marker>
      </defs>

      <style>{`
        .lbl { font-family: var(--font-serif), Georgia, serif; font-size: 11px; fill: ${ink}; }
        .lbl-faint { font-family: var(--font-serif), Georgia, serif; font-size: 10px; fill: ${inkFaint}; font-style: italic; }
        .num { font-family: var(--font-mono), monospace; font-size: 10px; fill: ${ink}; }
        .stroke { stroke: ${ink}; fill: none; stroke-width: 1; }
        .stroke-faint { stroke: ${inkFaint}; fill: none; stroke-width: 0.75; stroke-dasharray: 2 3; }
        .stroke-accent { stroke: ${accent}; fill: none; stroke-width: 1; }
      `}</style>

      {/* Three banks (column left) */}
      {[40, 90, 140].map((y, i) => (
        <g key={i}>
          <circle cx="60" cy={y} r="10" className="stroke" />
          <text x="60" y={y + 3} textAnchor="middle" className="num">{["A", "B", "C"][i]}</text>
          <text x="78" y={y + 3} className="lbl">bank {["a", "b", "c"][i]}</text>
        </g>
      ))}
      <text x="60" y="170" textAnchor="middle" className="lbl-faint">private data</text>

      {/* Lines: banks → server, dashed (weights, not data) */}
      {[40, 90, 140].map((y, i) => (
        <path key={i} d={`M 145 ${y} C 220 ${y}, 250 90, 300 90`} className="stroke-faint" markerEnd="url(#arr)" />
      ))}

      {/* DP noise glyph */}
      <text x="225" y={32} className="lbl-faint" textAnchor="middle">+ DP noise</text>
      <path d="M 200 38 Q 215 30 230 38 T 260 38" className="stroke-accent" />

      {/* Averaging server */}
      <g>
        <rect x="300" y="60" width="120" height="60" rx="2" className="stroke" />
        <text x="360" y="86" textAnchor="middle" className="lbl">FedAvg</text>
        <text x="360" y="102" textAnchor="middle" className="lbl-faint">weighted by n_i</text>
      </g>

      {/* Server → off-chain model */}
      <path d="M 420 90 L 480 90" className="stroke" markerEnd="url(#arr)" />

      {/* Off-chain model */}
      <g>
        <rect x="480" y="60" width="120" height="60" rx="2" className="stroke" />
        <text x="540" y="86" textAnchor="middle" className="lbl">global model</text>
        <text x="540" y="102" textAnchor="middle" className="lbl-faint">off-chain inference</text>
      </g>

      {/* Model → oracle */}
      <path d="M 600 90 L 660 90" className="stroke" markerEnd="url(#arr)" />
      <text x="630" y="80" textAnchor="middle" className="lbl-faint">scores</text>

      {/* Oracle */}
      <g>
        <polygon points="660,90 690,70 720,90 690,110" className="stroke" />
        <text x="690" y="93" textAnchor="middle" className="lbl">oracle</text>
        <text x="690" y="130" textAnchor="middle" className="lbl-faint">trust boundary</text>
      </g>

      {/* Oracle → contract */}
      <path d="M 720 90 L 780 90" className="stroke" markerEnd="url(#arr)" />

      {/* Contract */}
      <g>
        <rect x="780" y="65" width="90" height="50" rx="2" className="stroke" />
        <text x="825" y="86" textAnchor="middle" className="lbl">CreditRegistry</text>
        <text x="825" y="102" textAnchor="middle" className="num">setScore()</text>
      </g>
    </svg>
  );
}
