import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { MetricsResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { AXIS_LINE, AXIS_TICK, GRID_STROKE, niceTicks, TOOLTIP_CONTENT_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "@/lib/chartStyle";
import { formatPercent } from "@/lib/format";

import { FEATURE_MEANING, featureLabel } from "./labels";

/** The forest's impurity-based importances, largest first, with what each feature means. */
export function FeatureImportance({ metrics }: { metrics: MetricsResponse }) {
  const rows = Object.entries(metrics.rf_feature_importance)
    .map(([feature, importance]) => ({ feature, label: featureLabel(feature), importance }))
    .sort((a, b) => b.importance - a.importance);
  const ticks = niceTicks(rows[0]?.importance ?? 1, 5);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card className="space-y-3 p-6">
        <div>
          <h3 className="text-base font-semibold text-foreground">Random Forest feature importance</h3>
          <p className="text-xs text-muted-foreground">
            Mean decrease in impurity across the trees; the four shares add up to 100%.
          </p>
        </div>
        <div className="h-[260px] w-full" role="img" aria-label={`Feature importance: ${rows.map((r) => `${r.label} ${formatPercent(r.importance)}`).join(", ")}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 8 }} barCategoryGap="28%">
              <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
              <XAxis type="number" domain={[0, ticks.at(-1) ?? 1]} ticks={ticks} tickFormatter={(v: number) => formatPercent(v, 0)} tickLine={false} axisLine={AXIS_LINE} tick={AXIS_TICK} />
              <YAxis type="category" dataKey="label" width={130} tickLine={false} axisLine={false} tick={{ ...AXIS_TICK, fill: "var(--foreground)" }} />
              <Tooltip
                cursor={{ fill: "var(--accent)", opacity: 0.6 }}
                formatter={(value) => (typeof value === "number" ? formatPercent(value) : String(value))}
                contentStyle={TOOLTIP_CONTENT_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                itemStyle={TOOLTIP_ITEM_STYLE}
              />
              <Bar dataKey="importance" name="Importance" fill="var(--chart-1)" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                <LabelList
                  dataKey="importance"
                  position="right"
                  formatter={(value) => (typeof value === "number" ? formatPercent(value) : "")}
                  style={{ fill: "var(--foreground)", fontSize: 12 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="p-6">
        <h3 className="mb-3 text-base font-semibold text-foreground">What the features mean</h3>
        <dl className="space-y-3">
          {rows.map((row) => (
            <div key={row.feature}>
              <dt className="text-sm font-medium text-foreground">
                {row.label} <span className="font-mono text-[11px] font-normal text-muted-foreground">{row.feature}</span>
              </dt>
              <dd className="text-sm text-muted-foreground">{FEATURE_MEANING[row.feature]?.meaning ?? "No description."}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
