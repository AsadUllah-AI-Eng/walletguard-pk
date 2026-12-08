import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { CurvesResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import {
  AXIS_LINE,
  AXIS_TICK,
  GRID_STROKE,
  LEGEND_STYLE,
  legendText,
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_ITEM_STYLE,
  TOOLTIP_LABEL_STYLE,
} from "@/lib/chartStyle";
import { formatDecimal, formatPercent } from "@/lib/format";

import { formatMetric, MODEL_COLOR, MODEL_NAME, MODELS } from "./labels";

interface Point {
  x: number;
  y: number;
}

interface Series {
  key: string;
  name: string;
  color: string;
  points: Point[];
  dashed?: boolean;
}

function zip(xs: number[], ys: number[]): Point[] {
  return xs.map((x, index) => ({ x, y: ys[index] ?? 0 }));
}

interface CurveChartProps {
  title: string;
  description: string;
  xLabel: string;
  yLabel: string;
  series: Series[];
}

const formatTick = (value: number) => formatDecimal(value, 1);

/** One curve chart on a shared 0–1 by 0–1 frame; each series carries its own points. */
function CurveChart({ title, description, xLabel, yLabel, series }: CurveChartProps) {
  return (
    <Card className="space-y-3 p-6">
      <div>
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="h-[340px] w-full" role="img" aria-label={`${title}: ${series.map((s) => s.name).join("; ")}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart margin={{ top: 8, right: 16, bottom: 20, left: 8 }}>
            <CartesianGrid stroke={GRID_STROKE} />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]}
              tickFormatter={formatTick}
              tickLine={false}
              axisLine={AXIS_LINE}
              tick={AXIS_TICK}
              label={{ value: xLabel, position: "insideBottom", offset: -12, fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <YAxis
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]}
              tickFormatter={formatTick}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={AXIS_TICK}
              label={{ value: yLabel, angle: -90, position: "insideLeft", fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <Tooltip
              formatter={(value) => (typeof value === "number" ? formatDecimal(value, 3) : String(value))}
              labelFormatter={(x) => `${xLabel} ${typeof x === "number" ? formatDecimal(x, 3) : String(x)}`}
              contentStyle={TOOLTIP_CONTENT_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
            />
            <Legend verticalAlign="top" align="right" iconType="plainline" itemSorter={null} wrapperStyle={{ ...LEGEND_STYLE, paddingBottom: 8 }} formatter={legendText} />
            {series.map((s) => (
              <Line
                key={s.key}
                data={s.points}
                dataKey="y"
                name={s.name}
                type="linear"
                stroke={s.color}
                strokeWidth={s.dashed ? 1.5 : 2}
                strokeDasharray={s.dashed ? "5 5" : undefined}
                dot={false}
                activeDot={s.dashed ? false : { r: 4 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function CurveCharts({ curves }: { curves: CurvesResponse }) {
  const roc: Series[] = [
    ...MODELS.map((model) => ({
      key: model,
      name: `${MODEL_NAME[model]} (AUC ${formatMetric(curves[model].roc.auc)})`,
      color: MODEL_COLOR[model],
      points: zip(curves[model].roc.fpr, curves[model].roc.tpr),
    })),
    { key: "random", name: "Random guess (AUC 0.5)", color: "var(--chart-baseline)", dashed: true, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
  ];
  const baseline = curves.baseline_fraud_rate;
  const pr: Series[] = [
    ...MODELS.map((model) => ({
      key: model,
      name: `${MODEL_NAME[model]} (AP ${formatMetric(curves[model].pr.average_precision)})`,
      color: MODEL_COLOR[model],
      points: zip(curves[model].pr.recall, curves[model].pr.precision),
    })),
    {
      key: "random",
      name: `Random guess (AP ${formatPercent(baseline, 3)})`,
      color: "var(--chart-baseline)",
      dashed: true,
      points: [{ x: 0, y: baseline }, { x: 1, y: baseline }],
    },
  ];

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <CurveChart
        title="ROC curve"
        description="Share of fraud caught against share of genuine transfers flagged, over every threshold. The diagonal is random guessing."
        xLabel="False positive rate"
        yLabel="True positive rate"
        series={roc}
      />
      <CurveChart
        title="Precision–recall curve"
        description="Share of flags that are fraud against share of fraud caught. A random guess scores the fraud rate everywhere."
        xLabel="Recall"
        yLabel="Precision"
        series={pr}
      />
    </div>
  );
}
