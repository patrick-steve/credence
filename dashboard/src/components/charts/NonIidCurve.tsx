"use client";

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, ReferenceLine, Legend,
  ResponsiveContainer,
} from "recharts";
import type { NonIid } from "@/lib/types";
import { auc } from "@/lib/format";

const ink = "oklch(0.345 0.012 75)";
const inkFaint = "oklch(0.62 0.010 75)";
const rule = "oklch(0.87 0.010 75)";
const cFed = "oklch(0.50 0.025 70)";
const cDp = "oklch(0.55 0.140 50)";

export function NonIidCurve({ data }: { data: NonIid }) {
  const rows = data.alphas
    .sort((a, b) => a - b)
    .map((alpha) => {
      const e = data.by_alpha[String(alpha)];
      return {
        alpha,
        fedavg: e?.fedavg.auc ?? null,
        dp_fedavg: e?.dp_fedavg.auc ?? null,
      };
    });

  const ref = data.centralized_reference?.auc;

  return (
    <div className="w-full h-[340px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 24, right: 32, left: 8, bottom: 36 }}>
          <CartesianGrid stroke={rule} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="alpha"
            type="number"
            scale="log"
            domain={[Math.min(...data.alphas) * 0.7, Math.max(...data.alphas) * 1.3]}
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={{ stroke: ink, strokeWidth: 1 }}
            tickFormatter={(v) => (v < 1 ? (v as number).toFixed(1) : (v as number).toFixed(0))}
            label={{ value: "Dirichlet α   (smaller = more skewed)", position: "insideBottom", offset: -22, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          <YAxis
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={false}
            domain={[0.5, 1.0]}
            tickFormatter={(v) => v.toFixed(2)}
            label={{ value: "AUC", angle: -90, position: "insideLeft", offset: 18, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          {ref !== undefined && (
            <ReferenceLine
              y={ref}
              stroke={ink}
              strokeDasharray="3 3"
              strokeWidth={0.75}
              label={{
                value: `centralized ceiling   ${auc(ref, 3)}`,
                position: "right",
                fill: ink,
                fontFamily: "var(--font-mono)",
                fontSize: 11,
              }}
            />
          )}
          <Line type="monotone" dataKey="fedavg"    stroke={cFed} strokeWidth={1.5} dot={{ r: 3.5, fill: cFed }} isAnimationActive={false} name="FedAvg" />
          <Line type="monotone" dataKey="dp_fedavg" stroke={cDp}  strokeWidth={1.5} dot={{ r: 3.5, fill: cDp  }} isAnimationActive={false} name="DP-FedAvg" />
          <Legend
            verticalAlign="top"
            align="right"
            iconSize={10}
            wrapperStyle={{ fontFamily: "var(--font-serif), Georgia, serif", fontSize: 13, color: ink, paddingBottom: 8 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
