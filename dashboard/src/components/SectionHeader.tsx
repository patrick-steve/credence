import { ReactNode } from "react";

export function SectionHeader({
  roman,
  title,
  caption,
  children,
}: {
  roman: string;
  title: string;
  caption?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-14 mt-32 first:mt-0">
      <div className="roman font-display mb-6 md:mb-8">
        <span>{roman}</span>
        <span className="mx-3 text-ink-faint">·</span>
        <span>{title}</span>
      </div>
      {children && (
        <h2 className="font-display text-5xl md:text-6xl lg:text-[4.5rem] leading-[1.04] text-ink max-w-prose tracking-tight">
          {children}
        </h2>
      )}
      {caption && (
        <p className="mt-7 max-w-prose text-ink-2 italic text-[17px] leading-relaxed">
          {caption}
        </p>
      )}
      <hr className="rule mt-12" />
    </header>
  );
}
