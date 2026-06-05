/**
 * One DP-SGD step: where the privacy guarantee actually lives.
 *
 *   minibatch B → per-example gradients g_i
 *               → clip each to L2 norm ≤ C  (clip)
 *               → sum
 *               → add Gaussian noise N(0, σ²C² I)
 *               → divide by |B|   (averaged, noisy gradient)
 *               → SGD step
 *
 * Two of the three knobs (C, σ) are what the Opacus accountant turns
 * into ε; the third is the sampling rate q = |B| / N.
 */
export function DPSGDStepDiagram() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";

  // Geometry — keeping it explicit so the math/box fit can be reasoned about.
  // viewBox width: 880 (was 760). The clip formula needed ~190 viewBox units
  // of horizontal space; the old 160-wide box clipped it on the right.
  const W = 880;
  const boxY = 60;
  const boxH = 80;

  const b1 = { x: 20,  w: 110 };  // per-example
  const b2 = { x: 170, w: 240 };  // clip          ← widened
  const b3 = { x: 450, w: 220 };  // noise
  const b4 = { x: 710, w: 150 };  // averaged
  const c = (b: { x: number; w: number }) => b.x + b.w / 2;
  const right = (b: { x: number; w: number }) => b.x + b.w;

  return (
    <svg
      viewBox={`0 0 ${W} 280`}
      className="w-full h-auto"
      role="img"
      aria-label="One DP-SGD step inside a single client: per-example gradients are computed, each clipped to L2 norm at most C, summed, perturbed by Gaussian noise with standard deviation sigma times C, and divided by the batch size to give an averaged noisy gradient. The accountant turns C, sigma, and the sampling rate into the reported epsilon."
    >
      <defs>
        <marker id="dps-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
      </defs>
      <style>{`
        .l-d  { font-family: var(--font-serif), Georgia, serif; font-size: 12px;   fill: ${ink}; }
        .lf-d { font-family: var(--font-serif), Georgia, serif; font-size: 10.5px; fill: ${inkFaint}; font-style: italic; }
        .n-d  { font-family: var(--font-mono),  monospace;     font-size: 11px;   fill: ${ink}; }
        .nc-d { font-family: var(--font-mono),  monospace;     font-size: 11px;   fill: ${accent}; }
        .stroke         { stroke: ${ink};    fill: none; stroke-width: 1; }
        .stroke-accent  { stroke: ${accent}; fill: none; stroke-width: 1; }
        .box            { fill: oklch(0.98 0.005 75); }
      `}</style>

      {/* Step 1: per-example gradients */}
      <g>
        <rect x={b1.x} y={boxY} width={b1.w} height={boxH} rx="2" className="stroke box" />
        <text x={c(b1)} y={boxY + 22} textAnchor="middle" className="l-d">per-example</text>
        <text x={c(b1)} y={boxY + 38} textAnchor="middle" className="n-d">g_i = ∇L(x_i)</text>
        <text x={c(b1)} y={boxY + 60} textAnchor="middle" className="lf-d">one per row</text>
        <text x={c(b1)} y={boxY + 76} textAnchor="middle" className="lf-d">in the minibatch</text>
      </g>

      {/* Arrow → clip */}
      <path d={`M ${right(b1)} ${boxY + 40} L ${b2.x} ${boxY + 40}`} className="stroke" markerEnd="url(#dps-arr)" />
      <text x={(right(b1) + b2.x) / 2} y={boxY + 32} textAnchor="middle" className="lf-d">clip</text>

      {/* Step 2: clip — widened to fit the bounding formula */}
      <g>
        <rect x={b2.x} y={boxY} width={b2.w} height={boxH} rx="2" className="stroke box" />
        <text x={c(b2)} y={boxY + 22} textAnchor="middle" className="l-d">bound each gradient</text>
        <text x={c(b2)} y={boxY + 40} textAnchor="middle" className="n-d">g_i ← g_i · min(1, C / ‖g_i‖)</text>
        <text x={c(b2)} y={boxY + 62} textAnchor="middle" className="lf-d">no single row can move the</text>
        <text x={c(b2)} y={boxY + 76} textAnchor="middle" className="lf-d">gradient by more than C</text>
      </g>

      {/* Arrow → sum */}
      <path d={`M ${right(b2)} ${boxY + 40} L ${b3.x} ${boxY + 40}`} className="stroke" markerEnd="url(#dps-arr)" />
      <text x={(right(b2) + b3.x) / 2} y={boxY + 32} textAnchor="middle" className="lf-d">sum</text>

      {/* Step 3: noise injection */}
      <g>
        <rect x={b3.x} y={boxY - 20} width={b3.w} height={boxH + 40} rx="2" className="stroke-accent box" />
        <text x={c(b3)} y={boxY + 4} textAnchor="middle" className="l-d">add Gaussian noise</text>
        <text x={c(b3)} y={boxY + 24} textAnchor="middle" className="nc-d">g̃ = Σ g_i + 𝒩(0, σ²C² I)</text>
        <text x={c(b3)} y={boxY + 46} textAnchor="middle" className="lf-d">the calibrated noise here is</text>
        <text x={c(b3)} y={boxY + 60} textAnchor="middle" className="lf-d">what bounds any single row&apos;s</text>
        <text x={c(b3)} y={boxY + 74} textAnchor="middle" className="lf-d">influence on the released model</text>
        <text x={c(b3)} y={boxY + 92} textAnchor="middle" className="lf-d" fill={accent}>★ the privacy step</text>
      </g>

      {/* Arrow → divide */}
      <path d={`M ${right(b3)} ${boxY + 40} L ${b4.x} ${boxY + 40}`} className="stroke" markerEnd="url(#dps-arr)" />
      <text x={(right(b3) + b4.x) / 2} y={boxY + 32} textAnchor="middle" className="lf-d">avg</text>

      {/* Step 4: divide */}
      <g>
        <rect x={b4.x} y={boxY} width={b4.w} height={boxH} rx="2" className="stroke box" />
        <text x={c(b4)} y={boxY + 22} textAnchor="middle" className="l-d">averaged</text>
        <text x={c(b4)} y={boxY + 40} textAnchor="middle" className="n-d">g̃ / |B|</text>
        <text x={c(b4)} y={boxY + 62} textAnchor="middle" className="lf-d">SGD step uses</text>
        <text x={c(b4)} y={boxY + 76} textAnchor="middle" className="lf-d">this noisy gradient</text>
      </g>

      {/* Accountant — bottom */}
      <g transform="translate(20, 200)">
        <text x="0" y="0"  className="l-d">privacy accountant</text>
        <text x="0" y="18" className="n-d">(C, σ, q = |B|/N, steps) → ε</text>
        <text x="0" y="38" className="lf-d">Opacus uses the Rényi accountant to turn the three DP knobs</text>
        <text x="0" y="52" className="lf-d">into a tight ε at a chosen δ. We report ε at δ = 10⁻⁵.</text>
      </g>

      {/* Concrete settings on the right */}
      <g transform="translate(480, 200)">
        <text x="0" y="0"  className="l-d">in this project</text>
        <text x="0" y="18" className="n-d">C = 1.0     σ ≈ 0.83     target ε = 8     achieved ε = 7.99</text>
      </g>
    </svg>
  );
}
