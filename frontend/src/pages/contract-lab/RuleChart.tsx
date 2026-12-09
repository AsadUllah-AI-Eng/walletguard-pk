import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { RulesLabResponse } from "@/api/types";
import { formatCount } from "@/lib/format";

import { SETUP_NAME, SETUP_ORDER } from "./setups";

const SERIES = [
  { key: "fraudCaught", name: "Fraud caught", color: "var(--chart-caught)" },
  { key: "genuineHeld", name: "Genuine held", color: "var(--chart-genuine)" },
] as const;

/** Grouped bars: fraud caught vs genuine held per rule. One count axis; the table above is the table view. */
export function RuleChart({ lab }: { lab: RulesLabResponse }) {
  const rows = SETUP_ORDER.flatMap((key) => {
    const outcome = lab.setups[key];
    return outcome ? [{ rule: SETUP_NAME[key], fraudCaught: outcome.fraud_caught, genuineHeld: outcome.genuine_held }] : [];
  });

  return (
    <figure className="space-y-2">
      <div className="h-[300px] w-full" role="img" aria-label="Bar chart of fraud caught and genuine transfers held for each rule; the same numbers are in the table above.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="rule" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickFormatter={(value: number) => formatCount(value)}
            />
            <Tooltip
              cursor={{ fill: "var(--accent)", opacity: 0.6 }}
              formatter={(value) => (typeof value === "number" ? formatCount(value) : String(value))}
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                color: "var(--popover-foreground)",
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
              itemStyle={{ color: "var(--foreground)" }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="square"
              wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
              formatter={(value: string) => <span style={{ color: "var(--foreground)" }}>{value}</span>}
            />
            {SERIES.map((series) => (
              <Bar key={series.key} dataKey={series.key} name={series.name} fill={series.color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-xs text-muted-foreground">
        Counts over the full test period. Hover a bar for its exact value.
      </figcaption>
    </figure>
  );
}
