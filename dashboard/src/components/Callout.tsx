/**
 * "What this means" callout — a brief gloss after a chart or formula.
 * No side stripes, no card boxes. Just a small label + body with restrained
 * spacing. Optional `tone` = "accent" for DP/privacy observations.
 */
export function Callout({
  label = "what this means",
  children,
  tone = "neutral",
}: {
  label?: string;
  children: React.ReactNode;
  tone?: "neutral" | "accent";
}) {
  const labelColor = tone === "accent" ? "text-accent-dp" : "text-ink-faint";
  return (
    <div className="my-6 max-w-prose">
      <div className={`font-serif italic text-[11px] uppercase tracking-[0.18em] mb-1 ${labelColor}`}>
        {label}
      </div>
      <div className="font-serif text-ink text-[15.5px] leading-relaxed">{children}</div>
    </div>
  );
}
