"use client";

import {
  LineChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceLine,
} from "recharts";
import type { Baseline } from "@/lib/types";

const ink = "oklch(0.345 0.012 75)";
const inkFaint = "oklch(0.62 0.010 75)";
const rule = "oklch(0.87 0.010 75)";
const cCent = "oklch(0.38 0.025 245)";
const cFed = "oklch(0.50 0.025 70)";
const cDp = "oklch(0.55 0.140 50)";

/**
 * Per-round AUC trajectory for all three configurations on one set of axes.
 * Shows that centralized converges fast, FedAvg climbs steadily, and
 * DP-FedAvg lags because each round's noise injection partially undoes the
 * previous step's progress. Anchored to the test set, one point per round.
 */
export function HistorySparklines({ baseline }: { baseline: Baseline }) {
  const cent = baseline.results.centralized.history ?? [];
  const fed = baseline.results.fedavg.history ?? [];
  const dp = baseline.results.dp_fedavg.history ?? [];
  const n = Math.max(cent.length, fed.length, dp.length);
  if (n === 0) return null;

  const rows = Array.from({ length: n }, (_, i) => ({
    round: i,
    centralized: cent[i]?.auc,
    fedavg: fed[i]?.auc,
    dp_fedavg: dp[i]?.auc,
  }));

  return (
    <div className="w-full h-[200px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 16, right: 16, left: 8, bottom: 24 }}>
          <XAxis
            dataKey="round"
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 11 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={{ stroke: ink, strokeWidth: 1 }}
            tickFormatter={(v) => `r${v}`}
            label={{ value: "round", position: "insideBottom", offset: -10, style: { fill: inkFaint, fontStyle: "italic", fontSize: 11 } }}
          />
          <YAxis
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 11 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={false}
            domain={[0.5, 1.0]}
            tickFormatter={(v) => v.toFixed(2)}
            width={36}
          />
          <ReferenceLine y={0.5} stroke={rule} strokeWidth={0.5} />
          <Line type="monotone" dataKey="centralized" stroke={cCent} strokeWidth={1.4} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="fedavg"      stroke={cFed}  strokeWidth={1.4} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="dp_fedavg"   stroke={cDp}   strokeWidth={1.4} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-1 font-serif text-[11.5px] text-ink-2">
        <span><span className="inline-block w-3 h-[2px] mr-2 align-middle" style={{ backgroundColor: cCent }} />centralized</span>
        <span><span className="inline-block w-3 h-[2px] mr-2 align-middle" style={{ backgroundColor: cFed }} />fedavg</span>
        <span><span className="inline-block w-3 h-[2px] mr-2 align-middle" style={{ backgroundColor: cDp }} />dp-fedavg</span>
      </div>
    </div>
  );
}
