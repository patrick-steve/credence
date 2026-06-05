/**
 * Adverse-action notice anatomy.
 *
 * Shows how a denied application becomes a notice. Each field of the
 * notice gets one branch indicating its data source and the
 * regulatory regime that requires it (FCRA-required = file disclosure,
 * ECOA / Reg B-required = principal reasons).
 *
 *                  ┌─ notice_id, issued_at         (process)
 *                  ├─ application_id               (audit trail)
 *   denied  ───→   ├─ primary_reason_codes         ← model attributions  [ECOA]
 *   appn            ├─ fired_policy_rules           ← policy engine       [ECOA]
 *                  ├─ credit_score_disclosure     ← model output         [FCRA]
 *                  └─ consumer_reporting_agency   ← (FCRA scope only)    [FCRA]
 */

export function AdverseActionAnatomy() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";

  const W = 1120;
  const H = 440;

  // Vertical anchor for the central notice
  const noticeBox = { x: 380, y: 80, w: 220, h: 280 };

  // Six fields, evenly distributed along the notice height
  const fields = [
    { label: "notice_id, issued_at",       source: "process",                            regime: null      },
    { label: "application_id",             source: "audit trail",                        regime: null      },
    { label: "primary_reason_codes[]",     source: "model attributions",                 regime: "ECOA"    },
    { label: "fired_policy_rules[]",       source: "policy rule engine",                 regime: "ECOA"    },
    { label: "credit_score_disclosure",    source: "model output (300–850 score)",       regime: "FCRA"    },
    { label: "consumer_reporting_agency",  source: "CRA record (not used here)",         regime: "FCRA"    },
  ];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="A denied application produces an adverse-action notice. The notice has six structured fields: notice id and issued at; application id; primary reason codes from model attributions; fired policy rules from the policy engine; credit score disclosure; and consumer reporting agency. The reason codes and fired policy rules are ECOA-required principal reasons; the score disclosure and CRA fields are FCRA-required."
    >
      <defs>
        <marker id="aan-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
      </defs>
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 13px;  fill: ${ink}; }
        .l-big  { font-family: var(--font-display), Georgia, serif; font-size: 16px; fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 11.5px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono),  monospace;     font-size: 12px;  fill: ${ink}; }
        .nf { font-family: var(--font-mono),  monospace;     font-size: 11px;  fill: ${inkFaint}; }
        .badge {
          font-family: var(--font-mono), monospace;
          font-size: 10.5px;
          fill: ${accent};
        }
        .stroke         { stroke: ${ink};      fill: none; stroke-width: 1; }
        .stroke-accent  { stroke: ${accent};   fill: none; stroke-width: 1.25; }
        .stroke-faint   { stroke: ${inkFaint}; fill: none; stroke-width: 0.75; }
      `}</style>

      {/* Header */}
      <text x="40" y="34" className="l-big">how a denied application becomes a notice</text>
      <text x="40" y="54" className="lf">six structured fields, two regulatory regimes; the same shape every time</text>

      {/* Left: input box */}
      <g>
        <rect x="40" y={noticeBox.y + 90} width="180" height="100" rx="2" className="stroke" fill="oklch(0.985 0.005 75)" />
        <text x="130" y={noticeBox.y + 116} textAnchor="middle" className="l">denied application</text>
        <text x="130" y={noticeBox.y + 138} textAnchor="middle" className="nf">outcome = &quot;deny&quot;</text>
        <text x="130" y={noticeBox.y + 156} textAnchor="middle" className="nf">score, prob, rules</text>
        <text x="130" y={noticeBox.y + 174} textAnchor="middle" className="lf">at the bottom of one</text>
      </g>

      {/* Arrow: input → notice */}
      <path
        d={`M 220 ${noticeBox.y + 140} L ${noticeBox.x - 4} ${noticeBox.y + 140}`}
        className="stroke"
        markerEnd="url(#aan-arr)"
      />
      <text
        x={(220 + noticeBox.x) / 2}
        y={noticeBox.y + 132}
        textAnchor="middle"
        className="lf"
      >
        build_notice()
      </text>

      {/* Central notice box */}
      <g>
        <rect
          x={noticeBox.x}
          y={noticeBox.y}
          width={noticeBox.w}
          height={noticeBox.h}
          rx="2"
          fill="oklch(0.985 0.005 75)"
          className="stroke-accent"
        />
        <text x={noticeBox.x + noticeBox.w / 2} y={noticeBox.y + 30} textAnchor="middle" className="l-big">
          AdverseActionNotice
        </text>
        <text x={noticeBox.x + noticeBox.w / 2} y={noticeBox.y + 50} textAnchor="middle" className="lf">
          one immutable record per denial
        </text>

        {/* Field labels listed inside */}
        {fields.map((f, i) => {
          const y = noticeBox.y + 80 + i * 32;
          return (
            <g key={i}>
              <text x={noticeBox.x + 16} y={y} className="n">·</text>
              <text x={noticeBox.x + 28} y={y} className="n">{f.label}</text>
            </g>
          );
        })}
      </g>

      {/* Right: branches from each field to source + regime */}
      {fields.map((f, i) => {
        const y = noticeBox.y + 76 + i * 32;
        const tipX = noticeBox.x + noticeBox.w;
        const sourceX = noticeBox.x + noticeBox.w + 40;
        const badgeX = W - 70;
        return (
          <g key={`branch-${i}`}>
            {/* L-shaped connector */}
            <path
              d={`M ${tipX} ${y} L ${sourceX - 6} ${y}`}
              className="stroke-faint"
            />
            <text x={sourceX} y={y + 4} className="lf">
              ← {f.source}
            </text>
            {/* Regime badge */}
            {f.regime && (
              <g>
                <rect
                  x={badgeX - 6}
                  y={y - 9}
                  width="38"
                  height="14"
                  rx="2"
                  className="stroke-accent"
                />
                <text x={badgeX + 13} y={y + 1} textAnchor="middle" className="badge">
                  {f.regime}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Footer captions */}
      <g>
        <text x="40" y={H - 32} className="lf">
          <tspan fill={accent}>ECOA / Reg B</tspan> requires the principal reasons for denial; the model gives us attributions, the policy engine gives us fired rules.
        </text>
        <text x="40" y={H - 14} className="lf">
          <tspan fill={accent}>FCRA</tspan> requires the credit-score disclosure when a score was used and the CRA record when one informed the decision (left empty here — synthetic data).
        </text>
      </g>
    </svg>
  );
}
