"use client";

import {
  ComposedChart, Line, Scatter, XAxis, YAxis, CartesianGrid,
  ReferenceLine, ResponsiveContainer,
} from "recharts";
import type { PrivacyUtility } from "@/lib/types";
import { auc, eps as fmtEps } from "@/lib/format";

const ink = "oklch(0.345 0.012 75)";
const inkFaint = "oklch(0.62 0.010 75)";
const rule = "oklch(0.87 0.010 75)";
const accent = "oklch(0.55 0.140 50)";

export function PrivacyUtilityCurve({ data }: { data: PrivacyUtility }) {
  // Separate DP points (finite eps) from the FedAvg baseline (eps = inf)
  const dpPoints = data.points
    .filter((p) => p.achieved_epsilon !== null)
    .map((p) => ({ eps: p.achieved_epsilon as number, auc: p.auc }))
    .sort((a, b) => a.eps - b.eps);

  const baseline = data.points.find((p) => p.achieved_epsilon === null);

  // x-domain: from min eps × 0.7 to max eps × 1.2, log-scale-ish via log10
  if (dpPoints.length === 0) return null;
  const xs = dpPoints.map((p) => p.eps);
  const xMin = Math.min(...xs) * 0.7;
  const xMax = Math.max(...xs) * 1.2;
  const ys = [...dpPoints.map((p) => p.auc), ...(baseline ? [baseline.auc] : [])];
  const yMin = Math.max(0.5, Math.min(...ys) - 0.04);
  const yMax = Math.min(1.0, Math.max(...ys) + 0.04);

  // For a smooth line, just plot points in order (no spline magic)
  const lineData = dpPoints.map((p) => ({ eps: p.eps, auc: p.auc }));

  return (
    <div className="w-full h-[360px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={lineData} margin={{ top: 24, right: 32, left: 8, bottom: 36 }}>
          <CartesianGrid stroke={rule} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="eps"
            type="number"
            scale="log"
            domain={[xMin, xMax]}
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={{ stroke: ink, strokeWidth: 1 }}
            tickFormatter={(v) => fmtEps(v as number, v < 10 ? 1 : 0)}
            label={{ value: "privacy budget  ε  (log)", position: "insideBottom", offset: -22, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          <YAxis
            type="number"
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={false}
            domain={[yMin, yMax]}
            tickFormatter={(v) => v.toFixed(2)}
            label={{ value: "AUC", angle: -90, position: "insideLeft", offset: 18, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          {baseline && (
            <ReferenceLine
              y={baseline.auc}
              stroke={ink}
              strokeDasharray="3 3"
              strokeWidth={0.75}
              label={{
                value: `FedAvg, ε = ∞   ·   ${auc(baseline.auc, 3)}`,
                position: "right",
                fill: ink,
                fontFamily: "var(--font-mono)",
                fontSize: 11,
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="auc"
            stroke={accent}
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
          <Scatter
            data={lineData}
            dataKey="auc"
            fill={accent}
            shape={(props: { cx?: number; cy?: number }) => {
              const cx = props.cx ?? 0;
              const cy = props.cy ?? 0;
              return (
                <g>
                  <circle cx={cx} cy={cy} r={3.5} fill={accent} />
                  <circle cx={cx} cy={cy} r={6} fill="none" stroke={accent} strokeWidth={0.5} opacity={0.4} />
                </g>
              );
            }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
