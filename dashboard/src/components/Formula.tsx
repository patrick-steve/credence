/**
 * Tiny inline equation block — mono numerals with a plain-English subtitle.
 * Not LaTeX; just typographically careful ASCII math. The point is that the
 * reader can map every symbol to the prose.
 */
export function Formula({
  expr,
  caption,
  align = "center",
}: {
  expr: string;
  caption: string;
  align?: "center" | "left";
}) {
  const alignClass = align === "center" ? "text-center" : "text-left";
  return (
    <div className={`my-6 ${alignClass}`}>
      <div className="font-mono text-[15px] text-ink whitespace-pre tracking-tight inline-block">
        {expr}
      </div>
      <div className="mt-2 font-serif italic text-[13px] text-ink-faint max-w-prose mx-auto">
        {caption}
      </div>
    </div>
  );
}
