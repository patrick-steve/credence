"use client";

import { useEffect, useState } from "react";

const sections = [
  { id: "headline",    roman: "I",   label: "Headline" },
  { id: "privacy",     roman: "II",  label: "Privacy-utility" },
  { id: "seeds",       roman: "III", label: "Seed robustness" },
  { id: "noniid",      roman: "IV",  label: "Non-IID severity" },
  { id: "onchain",     roman: "V",   label: "On-chain gate" },
  { id: "methodology", roman: "VI",  label: "Methodology" },
  { id: "glossary",    roman: "VII", label: "Glossary" },
];

/**
 * Sticky vertical nav. Track the active section with IntersectionObserver
 * so the highlight follows the scroll naturally; clicking jumps via the
 * default anchor behaviour.
 */
export function SectionNav() {
  const [active, setActive] = useState("headline");

  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((e): e is HTMLElement => e !== null);
    if (!els.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, []);

  return (
    <nav className="hidden xl:block sticky top-24 self-start">
      <div className="font-display text-[11px] uppercase tracking-[0.18em] text-ink-faint mb-4">
        contents
      </div>
      <ol className="space-y-2.5">
        {sections.map((s) => {
          const isActive = active === s.id;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={
                  "flex items-baseline gap-3 font-serif text-[13.5px] transition-opacity " +
                  (isActive ? "text-ink opacity-100" : "text-ink-2 opacity-70 hover:opacity-100")
                }
              >
                <span className="font-display text-[11px] tracking-widest text-ink-faint w-5">
                  {s.roman}
                </span>
                <span>{s.label}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
