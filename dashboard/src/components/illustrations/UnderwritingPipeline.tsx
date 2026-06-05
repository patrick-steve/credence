/**
 * End-to-end underwriting pipeline for the product page.
 *
 *   Application → (Model + Policy) → Decision
 *                                       ├── Approve → Pricing → Origination → Servicing
 *                                       └── Deny    → Adverse-action notice (FCRA)
 *
 * Same ink-line aesthetic as the other diagrams; the diamond is the only
 * branching glyph in the system, so the eye knows that's where the decision
 * happens.
 */
export function UnderwritingPipeline() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";

  const W = 1180;
  const H = 360;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="A loan application is scored by the DP-trained model and run through a policy rule engine. If both pass, the score is mapped to an APR via the pricing band table and the loan is originated and entered into the servicing state machine. If either fails, an FCRA-shaped adverse-action notice is generated with feature-level reasons and fired policy-rule codes."
    >
      <defs>
        <marker id="up-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
        <marker id="up-arr-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
        </marker>
      </defs>
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 13px; fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 11px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono),  monospace;     font-size: 11px; fill: ${ink}; }
        .nc { font-family: var(--font-mono),  monospace;     font-size: 11px; fill: ${accent}; }
        .h  { font-family: var(--font-display), Georgia, serif; font-size: 14px; fill: ${ink}; }
        .stroke         { stroke: ${ink};    fill: none; stroke-width: 1; }
        .stroke-accent  { stroke: ${accent}; fill: none; stroke-width: 1.25; }
        .box            { fill: oklch(0.985 0.005 75); }
      `}</style>

      {/* 1. Application */}
      <g>
        <rect x="20" y="150" width="150" height="80" rx="2" className="stroke box" />
        <text x="95" y="172" textAnchor="middle" className="h">Application</text>
        <text x="95" y="192" textAnchor="middle" className="n">POST /applications</text>
        <text x="95" y="210" textAnchor="middle" className="lf">8 borrower features +</text>
        <text x="95" y="222" textAnchor="middle" className="lf">amount + term</text>
      </g>

      {/* arrow → scoring */}
      <path d="M 170 190 L 220 190" className="stroke" markerEnd="url(#up-arr)" />

      {/* 2. Model score */}
      <g>
        <rect x="220" y="120" width="180" height="60" rx="2" className="stroke box" />
        <text x="310" y="142" textAnchor="middle" className="h">DP-FedAvg model</text>
        <text x="310" y="162" textAnchor="middle" className="lf">score 300–850, ε ≈ 8</text>
      </g>

      {/* 3. Policy engine */}
      <g>
        <rect x="220" y="200" width="180" height="60" rx="2" className="stroke box" />
        <text x="310" y="222" textAnchor="middle" className="h">Policy engine</text>
        <text x="310" y="242" textAnchor="middle" className="lf">DTI · income · delinquency · ceiling</text>
      </g>

      {/* Combine arrows into decision diamond */}
      <path d="M 400 150 L 460 195" className="stroke" markerEnd="url(#up-arr)" />
      <path d="M 400 230 L 460 195" className="stroke" markerEnd="url(#up-arr)" />

      {/* 4. Decision diamond */}
      <g>
        <polygon points="500,190 560,160 620,190 560,220" className="stroke box" />
        <text x="560" y="194" textAnchor="middle" className="h">Decision</text>
      </g>

      {/* Approve branch (upper right) */}
      <path d="M 620 175 L 680 110" className="stroke" markerEnd="url(#up-arr)" />
      <text x="650" y="135" className="lf">approve</text>

      {/* 5. Pricing */}
      <g>
        <rect x="680" y="60" width="160" height="60" rx="2" className="stroke box" />
        <text x="760" y="82" textAnchor="middle" className="h">Risk-based pricing</text>
        <text x="760" y="102" textAnchor="middle" className="lf">band table → APR + amort</text>
      </g>

      <path d="M 840 90 L 890 90" className="stroke" markerEnd="url(#up-arr)" />

      {/* 6. Origination */}
      <g>
        <rect x="890" y="60" width="140" height="60" rx="2" className="stroke box" />
        <text x="960" y="82" textAnchor="middle" className="h">Origination</text>
        <text x="960" y="102" textAnchor="middle" className="n">POST /loans/originate</text>
      </g>

      <path d="M 1030 90 L 1080 90" className="stroke" markerEnd="url(#up-arr)" />

      {/* 7. Servicing */}
      <g>
        <rect x="1080" y="50" width="90" height="80" rx="2" className="stroke box" />
        <text x="1125" y="74" textAnchor="middle" className="h">Servicing</text>
        <text x="1125" y="92" textAnchor="middle" className="lf">current</text>
        <text x="1125" y="106" textAnchor="middle" className="lf">↓</text>
        <text x="1125" y="120" textAnchor="middle" className="lf">30/60/90 dpd</text>
      </g>

      {/* Deny branch (lower right, accent) */}
      <path d="M 620 205 L 680 270" className="stroke-accent" markerEnd="url(#up-arr-a)" />
      <text x="650" y="265" className="lf" fill={accent}>deny</text>

      {/* 8. Adverse-action notice */}
      <g>
        <rect x="680" y="240" width="220" height="80" rx="2" className="stroke-accent box" />
        <text x="790" y="262" textAnchor="middle" className="h">Adverse-action notice</text>
        <text x="790" y="280" textAnchor="middle" className="nc">FCRA / Reg-B shaped</text>
        <text x="790" y="298" textAnchor="middle" className="lf">top reason codes (model attributions)</text>
        <text x="790" y="312" textAnchor="middle" className="lf">+ fired policy rules</text>
      </g>

      {/* 9. Decision log (background spine, append-only) */}
      <g>
        <text x="560" y="320" textAnchor="middle" className="lf">every decision is recorded immutably → /metrics</text>
        <line x1="180" y1="335" x2="940" y2="335" className="stroke" strokeDasharray="2 4" />
      </g>

      {/* Footer note */}
      <g>
        <text x="20" y="355" className="lf">
          policy rules are the layer between score and decision · model alone wouldn&apos;t deny the high-risk applicants under DP compression
        </text>
      </g>
    </svg>
  );
}
