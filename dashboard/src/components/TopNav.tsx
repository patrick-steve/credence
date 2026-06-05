"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/",         label: "Product"  },
  { href: "/research", label: "Research" },
];

/**
 * Top nav. One row, generous height, large editorial wordmark, two
 * single-word section links with an ochre underline on the active page.
 *
 * Lives in the root layout so it persists across both pages.
 */
export function TopNav() {
  const path = usePathname();
  return (
    <nav className="sticky top-0 z-30 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75 border-b border-rule-soft">
      <div className="px-6 md:px-10 lg:px-14 2xl:px-20 h-16 md:h-20 flex items-center gap-x-8">
        {/* Wordmark */}
        <Link
          href="/"
          className="font-display italic text-ink leading-none text-[28px] md:text-[34px] tracking-tight"
        >
          Credence
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent ml-1.5 align-[0.3em]" />
        </Link>

        {/* Subtle context line, only on wider screens */}
        <span className="hidden lg:inline font-serif italic text-[14px] text-ink-faint">
          privacy-preserving credit
        </span>

        <div className="grow" />

        {/* Section links */}
        <ul className="flex items-stretch gap-x-1 md:gap-x-2">
          {NAV.map((n) => {
            const active =
              path === n.href ||
              (n.href === "/research" && path?.startsWith("/research"));
            return (
              <li key={n.href} className="flex">
                <Link
                  href={n.href}
                  className={
                    "relative px-3 md:px-4 flex items-center font-display text-[17px] md:text-[19px] " +
                    "transition-colors " +
                    (active
                      ? "text-ink"
                      : "text-ink-2 hover:text-ink")
                  }
                >
                  {n.label}
                  {active && (
                    <span className="absolute left-3 right-3 md:left-4 md:right-4 -bottom-px h-[2px] bg-accent" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
