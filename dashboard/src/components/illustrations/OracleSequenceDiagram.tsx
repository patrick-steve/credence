/**
 * Sequence diagram for the oracle bridge:
 *   results.json (off-chain)
 *     → bridge/write_score.py (signs)
 *     → batchSetScore tx
 *     → CreditRegistry storage (mapping address → uint16)
 *     → canBorrow(addr, threshold) view (lender)
 *
 * The named trust boundary is highlighted: the private key in .env is
 * what the contract trusts. Nothing verifies that the score corresponds
 * to a correctly-trained federated model.
 *
 * Geometry is laid out with named constants so any label that needs more
 * horizontal room can be accommodated without re-doing arithmetic by hand.
 */
export function OracleSequenceDiagram() {
  const ink = "oklch(0.345 0.012 75)";
  const inkFaint = "oklch(0.62 0.010 75)";
  const accent = "oklch(0.55 0.140 50)";

  // viewBox widened so batchSetScore(...) fits inside its arrow span.
  const W = 1100;
  const H = 280;

  // Lane x-positions. Chosen so the longest arrow-label fits between the
  // adjacent box edges.
  const lane = {
    source: 80,
    bridge: 320,
    contract: 680,
    lender: 1020,
  };

  // Box geometry. Width chosen to be large enough that the largest label
  // sitting *inside* (sign, storage) fits comfortably.
  const trustBox = { x: 260, y: 84, w: 120, h: 60 };           // around bridge lane
  const storageBox = { x: 610, y: 144, w: 140, h: 50 };        // around contract lane

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      role="img"
      aria-label="The bridge reads borrower scores from results.json, signs a batchSetScore transaction with the oracle private key, the transaction lands in CreditRegistry's address-to-score storage, and a lender calls canBorrow with a threshold to receive a yes or no. The trust boundary is the private key."
    >
      <defs>
        <marker id="osd-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ink} />
        </marker>
        <marker id="osd-arr-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={accent} />
        </marker>
      </defs>
      <style>{`
        .l  { font-family: var(--font-serif), Georgia, serif; font-size: 12px;   fill: ${ink}; }
        .lf { font-family: var(--font-serif), Georgia, serif; font-size: 10.5px; fill: ${inkFaint}; font-style: italic; }
        .n  { font-family: var(--font-mono),  monospace;     font-size: 11px;   fill: ${ink}; }
        .h  { font-family: var(--font-display), Georgia, serif; font-size: 13px; fill: ${ink}; }
        .stroke         { stroke: ${ink};    fill: none; stroke-width: 1; }
        .stroke-accent  { stroke: ${accent}; fill: none; stroke-width: 1.25; }
        .lane           { stroke: ${inkFaint}; fill: none; stroke-width: 0.5; stroke-dasharray: 2 4; }
      `}</style>

      {/* Lane headers */}
      <text x={lane.source}   y="20" textAnchor="middle" className="h">results.json</text>
      <text x={lane.source}   y="36" textAnchor="middle" className="lf">off-chain</text>

      <text x={lane.bridge}   y="20" textAnchor="middle" className="h">bridge</text>
      <text x={lane.bridge}   y="36" textAnchor="middle" className="lf">signer</text>

      <text x={lane.contract} y="20" textAnchor="middle" className="h">CreditRegistry</text>
      <text x={lane.contract} y="36" textAnchor="middle" className="lf">on-chain</text>

      <text x={lane.lender}   y="20" textAnchor="middle" className="h">lender</text>
      <text x={lane.lender}   y="36" textAnchor="middle" className="lf">caller</text>

      {/* Lanes (vertical dashed) */}
      {[lane.source, lane.bridge, lane.contract, lane.lender].map((x, i) => (
        <line key={i} x1={x} y1="46" x2={x} y2={H - 30} className="lane" />
      ))}

      {/* Step 1: results.json → bridge */}
      <path
        d={`M ${lane.source + 12} 70 L ${trustBox.x - 4} 70`}
        className="stroke"
        markerEnd="url(#osd-arr)"
      />
      <text
        x={(lane.source + trustBox.x) / 2}
        y={64}
        textAnchor="middle"
        className="n"
      >
        read borrowers, scores
      </text>

      {/* Trust boundary callout (vertical box around bridge lane) */}
      <rect
        x={trustBox.x}
        y={trustBox.y}
        width={trustBox.w}
        height={trustBox.h}
        rx="2"
        className="stroke-accent"
      />
      <text x={lane.bridge} y={trustBox.y + 22} textAnchor="middle" className="n"  fill={accent}>sign(tx, sk)</text>
      <text x={lane.bridge} y={trustBox.y + 38} textAnchor="middle" className="lf" fill={accent}>trust boundary</text>
      <text x={lane.bridge} y={trustBox.y + 52} textAnchor="middle" className="lf" fill={accent}>private key in .env</text>

      {/* Step 2: bridge (trust box right edge) → contract (storage box left edge) */}
      <path
        d={`M ${trustBox.x + trustBox.w} ${trustBox.y + 30} L ${storageBox.x - 4} ${trustBox.y + 30}`}
        className="stroke-accent"
        markerEnd="url(#osd-arr-a)"
      />
      <text
        x={(trustBox.x + trustBox.w + storageBox.x) / 2}
        y={trustBox.y + 22}
        textAnchor="middle"
        className="n"
      >
        batchSetScore(addrs[], scores[])
      </text>

      {/* Contract storage block */}
      <rect
        x={storageBox.x}
        y={storageBox.y}
        width={storageBox.w}
        height={storageBox.h}
        rx="2"
        className="stroke"
      />
      <text x={lane.contract} y={storageBox.y + 20} textAnchor="middle" className="l">storage</text>
      <text x={lane.contract} y={storageBox.y + 36} textAnchor="middle" className="n">addr → uint16</text>

      {/* Step 3: lender → contract (request, forward) */}
      <path
        d={`M ${storageBox.x + storageBox.w + 4} 220 L ${lane.lender - 4} 220`}
        className="stroke"
        markerEnd="url(#osd-arr)"
      />
      <text
        x={(storageBox.x + storageBox.w + lane.lender) / 2}
        y={214}
        textAnchor="middle"
        className="n"
      >
        canBorrow(addr, 600)
      </text>

      {/* Step 4: contract → lender (return) */}
      <path
        d={`M ${lane.lender - 4} 244 L ${storageBox.x + storageBox.w + 4} 244`}
        className="stroke"
        markerEnd="url(#osd-arr)"
      />
      <text
        x={(storageBox.x + storageBox.w + lane.lender) / 2}
        y={238}
        textAnchor="middle"
        className="lf"
      >
        → allow / deny &nbsp; (free view call, no gas)
      </text>

      {/* Footer caption */}
      <text x="0" y={H - 8} className="lf">
        the contract has no opinion about the score · the privacy guarantee lives upstream of the oracle
      </text>
    </svg>
  );
}
