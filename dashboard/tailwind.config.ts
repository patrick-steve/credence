import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper:     "var(--paper)",
        "paper-2": "var(--paper-2)",
        rule:      "var(--rule)",
        ink:       "var(--ink)",
        "ink-2":   "var(--ink-2)",
        "ink-faint": "var(--ink-faint)",
        accent:    "var(--accent-dp)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        serif:   ["var(--font-serif)", "Georgia", "serif"],
        mono:    ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        smcp: "0.14em",
      },
      maxWidth: {
        prose: "720px",
        chart: "1024px",
      },
    },
  },
  plugins: [],
};
export default config;
