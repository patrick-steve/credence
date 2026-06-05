"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell, LabelList,
  ResponsiveContainer,
} from "recharts";
import type { Baseline } from "@/lib/types";
import { auc, eps } from "@/lib/format";

const ink = "oklch(0.345 0.012 75)";
const inkFaint = "oklch(0.62 0.010 75)";
const rule = "oklch(0.87 0.010 75)";
const cCent = "oklch(0.38 0.025 245)";
const cFed = "oklch(0.50 0.025 70)";
const cDp = "oklch(0.55 0.140 50)";

const labelFor = (key: string) =>
  ({ centralized: "Centralized", fedavg: "FedAvg", dp_fedavg: "DP-FedAvg" }[key] || key);

const colorFor = (key: string) =>
  ({ centralized: cCent, fedavg: cFed, dp_fedavg: cDp }[key] || ink);

export function HeadlineBars({ baseline }: { baseline: Baseline }) {
  const r = baseline.results;
  const data = [
    { key: "centralized", label: labelFor("centralized"), auc: r.centralized.auc, suffix: "" },
    { key: "fedavg",      label: labelFor("fedavg"),      auc: r.fedavg.auc,      suffix: "" },
    {
      key: "dp_fedavg",
      label: labelFor("dp_fedavg"),
      auc: r.dp_fedavg.auc,
      suffix: `  eps=${eps(r.dp_fedavg.epsilon)}`,
    },
  ];

  const yMin = Math.max(0.5, Math.min(...data.map((d) => d.auc)) - 0.08);
  const yMax = Math.min(1.0, Math.max(...data.map((d) => d.auc)) + 0.05);

  return (
    <div className="w-full h-[360px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 36, right: 24, left: 8, bottom: 16 }}>
          <CartesianGrid stroke={rule} strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="label"
            stroke={ink}
            tick={{ fill: ink, fontFamily: "var(--font-serif), Georgia, serif", fontSize: 14 }}
            tickLine={false}
            axisLine={{ stroke: ink, strokeWidth: 1 }}
          />
          <YAxis
            stroke={ink}
            tick={{ fill: inkFaint, fontFamily: "var(--font-mono), monospace", fontSize: 12 }}
            tickLine={{ stroke: ink, strokeWidth: 0.5 }}
            axisLine={false}
            domain={[yMin, yMax]}
            tickCount={5}
            tickFormatter={(v) => v.toFixed(2)}
            label={{ value: "AUC", angle: -90, position: "insideLeft", offset: 18, style: { fill: inkFaint, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 12 } }}
          />
          <Bar dataKey="auc" isAnimationActive={false} barSize={64}>
            {data.map((d) => (
              <Cell key={d.key} fill={colorFor(d.key)} />
            ))}
            <LabelList
              dataKey="auc"
              position="top"
              content={(props) => {
                const { x, y, width, value, index } = props as {
                  x: number; y: number; width: number; value: number; index: number;
                };
                const d = data[index];
                return (
                  <g>
                    <text
                      x={x + width / 2}
                      y={y - 18}
                      textAnchor="middle"
                      fontFamily="var(--font-mono), monospace"
                      fontSize={14}
                      fill={ink}
                    >
                      {auc(value, 3)}
                    </text>
                    {d.suffix && (
                      <text
                        x={x + width / 2}
                        y={y - 4}
                        textAnchor="middle"
                        fontFamily="var(--font-mono), monospace"
                        fontSize={11}
                        fill={cDp}
                      >
                        {d.suffix.trim()}
                      </text>
                    )}
                  </g>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
