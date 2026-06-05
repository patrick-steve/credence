"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell, ErrorBar, LabelList,
  ResponsiveContainer,
} from "recharts";
import type { SeedRobustness } from "@/lib/types";
import { auc } from "@/lib/format";

const ink = "oklch(0.345 0.012 75)";
const inkFaint = "oklch(0.62 0.010 75)";
const rule = "oklch(0.87 0.010 75)";
const cCent = "oklch(0.38 0.025 245)";
const cFed = "oklch(0.50 0.025 70)";
const cDp = "oklch(0.55 0.140 50)";

export function SeedErrorBars({ data }: { data: SeedRobustness }) {
  const rows = [
    { key: "centralized", label: "Centralized", mean: data.centralized.auc.mean, std: data.centralized.auc.std, color: cCent },
    { key: "fedavg",      label: "FedAvg",      mean: data.fedavg.auc.mean,      std: data.fedavg.auc.std,      color: cFed  },
    { key: "dp_fedavg",   label: "DP-FedAvg",   mean: data.dp_fedavg.auc.mean,   std: data.dp_fedavg.auc.std,   color: cDp   },
  ].map((r) => ({ ...r, mean: r.mean ?? 0, std: r.std ?? 0 }));

  const yMin = Math.max(0.5, Math.min(...rows.map((r) => r.mean - r.std)) - 0.03);
  const yMax = Math.min(1.0, Math.max(...rows.map((r) => r.mean + r.std)) + 0.03);

  return (
    <div className="w-full h-[320px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 24, right: 24, left: 8, bottom: 16 }}>
          <CartesianGrid stroke={rule} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: ink, fontFamily: "var(--font-serif), Georgia, serif", fontSize: 14 }}
            tickLine={false}
            axisLine={{ stroke: ink, strokeWidth: 1 }}
          />
          <YAxis
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono)", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={false}
            domain={[yMin, yMax]}
            tickFormatter={(v) => v.toFixed(3)}
            label={{ value: `AUC (n=${data.seeds.length} seeds, mean ± σ)`, angle: -90, position: "insideLeft", offset: 18, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          <Bar dataKey="mean" isAnimationActive={false} barSize={56}>
            {rows.map((r) => (
              <Cell key={r.key} fill={r.color} />
            ))}
            <ErrorBar dataKey="std" width={20} strokeWidth={1.25} stroke={ink} />
            <LabelList
              dataKey="mean"
              position="top"
              content={(props) => {
                const { x, y, width, value } = props as { x: number; y: number; width: number; value: number };
                return (
                  <text
                    x={x + width / 2}
                    y={y - 8}
                    textAnchor="middle"
                    fontFamily="var(--font-mono)"
                    fontSize={13}
                    fill={ink}
                  >
                    {auc(value, 3)}
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
