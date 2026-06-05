/**
 * Loan-servicing state machine.
 *
 *   ┌──[origination]──→ current ─miss→ 30dpd ─miss→ 60dpd ─miss→ 90dpd ─miss→ charged_off (terminal)
 *                         │↑─on-time────┘     │↑─on-time────┘     │↑─on-time────┘
 *                         ↓ on-time × balance=0
 *                       paid_off (terminal)
 *
 * Transitions:
 *   - missed payment: advances delinquency one tick toward charged_off
 *   - on-time payment: resets state to current (re-aging, simplified)
 *   - balance reaches 0: terminates as paid_off
 */

export function ServicingStateMachine() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";
  const good = "oklch(0.52 0.12 145)";   // muted forest green, only used once for paid_off

  const W = 1100;
  const H = 320;

  // Five linear states in a row, paid_off below
  const stateY = 130;
  const states = [
    { id: "current",     x: 100, label: "current" },
    { id: "30dpd",       x: 290, label: "30 dpd" },
    { id: "60dpd",       x: 480, label: "60 dpd" },
    { id: "90dpd",       x: 670, label: "90 dpd" },
    { id: "charged_off", x: 870, label: "charged off", terminal: true },
  ];
  const boxW = 130;
  const boxH = 60;
  const cx = (x: number) => x + boxW / 2;
  const right = (x: number) => x + boxW;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="Loan-servicing state machine. Each missed payment advances delinquency one step from current to 30 dpd, 60 dpd, 90 dpd, and finally charged off. Each on-time payment resets state to current. When the balance reaches zero, the loan transitions to paid off."
    >
      <defs>
        <marker id="ssm-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
        </marker>
        <marker id="ssm-arr-ink" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
        <marker id="ssm-arr-good" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={good} />
        </marker>
      </defs>
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 13px; fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 11.5px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono), monospace; font-size: 12px; fill: ${ink}; }
        .nf { font-family: var(--font-mono), monospace; font-size: 11px; fill: ${inkFaint}; }
        .l-good   { font-family: var(--font-serif), Georgia, serif; font-size: 11.5px; fill: ${good}; font-style: italic; }
        .l-accent { font-family: var(--font-serif), Georgia, serif; font-size: 11.5px; fill: ${accent}; font-style: italic; }
        .stroke         { stroke: ${ink};      fill: none; stroke-width: 1; }
        .stroke-accent  { stroke: ${accent};   fill: none; stroke-width: 1.25; }
        .stroke-good    { stroke: ${good};     fill: none; stroke-width: 1.25; }
        .stroke-faint   { stroke: ${inkFaint}; fill: none; stroke-width: 0.6; stroke-dasharray: 2 3; }
      `}</style>

      {/* Header */}
      <text x="40" y="30" className="l">loan-servicing state machine</text>
      <text x="40" y="50" className="lf">delinquency advances on missed payments; on-time payments reset state; balance = 0 terminates as paid_off</text>

      {/* Origination arrow into "current" */}
      <text x="20" y={stateY + 36} className="nf">POST /loans/originate</text>
      <path
        d={`M 16 ${stateY + 50} C 40 ${stateY + 50}, 60 ${stateY + 30}, ${states[0].x - 4} ${stateY + 30}`}
        className="stroke"
        markerEnd="url(#ssm-arr-ink)"
      />

      {/* State boxes */}
      {states.map((s) => (
        <g key={s.id}>
          <rect
            x={s.x}
            y={stateY}
            width={boxW}
            height={boxH}
            rx="2"
            fill="oklch(0.985 0.005 75)"
            className={s.terminal ? "stroke-accent" : "stroke"}
          />
          <text x={cx(s.x)} y={stateY + 24} textAnchor="middle" className="l">{s.label}</text>
          <text x={cx(s.x)} y={stateY + 44} textAnchor="middle" className="nf">
            {s.id === "current" ? "regular billing" :
             s.id === "charged_off" ? "loss recognized" :
             "grace period"}
          </text>
          {s.terminal && (
            <text x={cx(s.x)} y={stateY + 76} textAnchor="middle" className="l-accent">terminal</text>
          )}
        </g>
      ))}

      {/* Forward (missed) arrows */}
      {states.slice(0, -1).map((s, i) => {
        const next = states[i + 1];
        return (
          <g key={`miss-${i}`}>
            <path
              d={`M ${right(s.x) + 2} ${stateY + boxH / 2 - 4} L ${next.x - 4} ${stateY + boxH / 2 - 4}`}
              className="stroke-accent"
              markerEnd="url(#ssm-arr)"
            />
            <text
              x={(right(s.x) + next.x) / 2}
              y={stateY + boxH / 2 - 12}
              textAnchor="middle"
              className="l-accent"
            >
              miss
            </text>
          </g>
        );
      })}

      {/* Backward (on-time) arrows — each from intermediate state back to "current" */}
      {states.slice(1, -1).map((s, i) => {
        // Loop above the state row, return to "current"
        const startX = cx(s.x);
        const startY = stateY;
        const endX = cx(states[0].x);
        const endY = stateY;
        const arch = Math.min(40 + i * 12, 84);
        return (
          <g key={`on-${i}`}>
            <path
              d={`M ${startX} ${startY} C ${startX} ${startY - arch}, ${endX} ${startY - arch}, ${endX} ${startY - 4}`}
              className="stroke-faint"
              markerEnd="url(#ssm-arr-ink)"
            />
            <text
              x={(startX + endX) / 2}
              y={startY - arch + 6}
              textAnchor="middle"
              className="lf"
            >
              on-time payment → current
            </text>
          </g>
        );
      })}

      {/* Paid-off (terminal good) — branches off "current" */}
      <g>
        <path
          d={`M ${cx(states[0].x)} ${stateY + boxH + 2} C ${cx(states[0].x)} ${stateY + boxH + 36}, ${cx(states[0].x) + 80} ${stateY + boxH + 56}, ${cx(states[0].x) + 130} ${stateY + boxH + 64}`}
          className="stroke-good"
          markerEnd="url(#ssm-arr-good)"
        />
        <rect
          x={cx(states[0].x) + 130}
          y={stateY + boxH + 44}
          width={120}
          height={40}
          rx="2"
          fill="oklch(0.985 0.005 75)"
          className="stroke-good"
        />
        <text x={cx(states[0].x) + 190} y={stateY + boxH + 60} textAnchor="middle" className="l">paid off</text>
        <text x={cx(states[0].x) + 190} y={stateY + boxH + 76} textAnchor="middle" className="l-good">terminal</text>
        <text x={cx(states[0].x) + 12} y={stateY + boxH + 36} className="l-good">balance ≤ 0</text>
      </g>

      {/* Legend */}
      <g transform={`translate(40, ${H - 24})`}>
        <line x1="0" y1="-3" x2="22" y2="-3" className="stroke-accent" />
        <text x="28" y="0" className="lf">missed payment (delinquency advances)</text>
        <line x1="280" y1="-3" x2="302" y2="-3" className="stroke-faint" />
        <text x="308" y="0" className="lf">on-time payment (state resets to current)</text>
        <line x1="560" y1="-3" x2="582" y2="-3" className="stroke-good" />
        <text x="588" y="0" className="lf">balance reaches 0 (loan paid off)</text>
      </g>
    </svg>
  );
}
