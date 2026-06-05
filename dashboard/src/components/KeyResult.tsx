/**
 * A single-line key=value display tuned for research metrics.
 * Used in the masthead and notes sections — NOT as the page's hero metric
 * (the hero is the bar chart, not a giant number).
 */
export function KeyResult({
  label,
  value,
  unit,
  hint,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline gap-2 leading-tight">
      <span className="text-ink-faint text-[12px] uppercase tracking-[0.14em] font-serif">{label}</span>
      <span className="font-mono text-ink text-[14px]">{value}</span>
      {unit && <span className="font-serif italic text-ink-2 text-[12.5px]">{unit}</span>}
      {hint && <span className="font-serif italic text-ink-faint text-[12px]">{hint}</span>}
    </div>
  );
}
