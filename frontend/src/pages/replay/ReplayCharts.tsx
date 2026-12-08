import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ReplayRuleKey } from "@/api/types";
import { Card } from "@/components/ui/card";
import {
  AXIS_LINE,
  AXIS_TICK,
  GRID_STROKE,
  LEGEND_STYLE,
  legendText,
  niceTicks,
  TOOLTIP_CONTENT_STYLE,
  TOOLTIP_ITEM_STYLE,
  TOOLTIP_LABEL_STYLE,
} from "@/lib/chartStyle";
import { formatCount } from "@/lib/format";

import { RULE_COLOR, RULE_NAME, RULES, type ReplayTimeline, type RuleTotals } from "./replayData";

const METRICS: readonly { key: keyof RuleTotals; title: string }[] = [
  { key: "held", title: "Transfers held" },
  { key: "fraudCaught", title: "Fraud caught" },
  { key: "genuineHeld", title: "Genuine customers held" },
];

type Point = { step: number } & Record<ReplayRuleKey, number>;

interface MetricChartProps {
  title: string;
  points: Point[];
  current: Point | undefined;
  timeline: ReplayTimeline;
  yTicks: number[];
}

/** Fixed axes over the whole test period, so the lines grow towards their final values. */
function MetricChart({ title, points, current, timeline, yTicks }: MetricChartProps) {
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-medium text-foreground">{title}</figcaption>
      <div
        className="h-[220px] w-full"
        role="img"
        aria-label={`${title} so far, approved rule ${formatCount(current?.approved ?? 0)}, refined rule ${formatCount(current?.refined ?? 0)}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke={GRID_STROKE} />
            <XAxis
              dataKey="step"
              type="number"
              domain={[timeline.firstStep, timeline.lastStep]}
              allowDataOverflow
              tickLine={false}
              axisLine={AXIS_LINE}
              tick={AXIS_TICK}
              tickCount={6}
            />
            <YAxis
              domain={[0, yTicks.at(-1) ?? 1]}
              ticks={yTicks}
              allowDataOverflow
              tickLine={false}
              axisLine={false}
              width={52}
              tick={AXIS_TICK}
              tickFormatter={(value: number) => formatCount(value)}
            />
            <Tooltip
              formatter={(value) => (typeof value === "number" ? formatCount(value) : String(value))}
              labelFormatter={(step) => `PaySim step ${String(step)}`}
              contentStyle={TOOLTIP_CONTENT_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              itemStyle={TOOLTIP_ITEM_STYLE}
              cursor={{ stroke: "var(--chart-baseline)", strokeDasharray: "3 3" }}
            />
            <Legend verticalAlign="top" align="right" iconType="plainline" itemSorter={null} wrapperStyle={{ ...LEGEND_STYLE, paddingBottom: 4 }} formatter={legendText} />
            {current && <ReferenceLine x={current.step} stroke="var(--chart-baseline)" strokeDasharray="4 4" />}
            {RULES.map((rule) => (
              <Line
                key={rule}
                type="monotone"
                dataKey={rule}
                name={RULE_NAME[rule]}
                stroke={RULE_COLOR[rule]}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
            {current &&
              RULES.map((rule) => (
                <ReferenceDot
                  key={rule}
                  x={current.step}
                  y={current[rule]}
                  r={4}
                  fill={RULE_COLOR[rule]}
                  stroke="var(--card-solid)"
                  strokeWidth={2}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

/** Cumulative totals per rule up to the current hour; the dashed line is the replay cursor. */
export function ReplayCharts({ timeline, hour }: { timeline: ReplayTimeline; hour: number }) {
  const series = useMemo(
    () =>
      METRICS.map((metric) => {
        const points: Point[] = timeline.frames.slice(1).map((frame) => ({
          step: frame.step,
          approved: frame.rules.approved[metric.key],
          refined: frame.rules.refined[metric.key],
        }));
        const yMax = Math.max(1, ...points.map((point) => Math.max(point.approved, point.refined)));
        return { ...metric, points, yTicks: niceTicks(yMax) };
      }),
    [timeline],
  );

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Cumulative totals by hour</h2>
        <p className="text-xs text-muted-foreground">
          PaySim steps {formatCount(timeline.firstStep)}–{formatCount(timeline.lastStep)}. Hover a line for the exact count at
          that hour.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {series.map((metric) => {
          const shown = metric.points.slice(0, hour);
          return (
            <MetricChart
              key={metric.key}
              title={metric.title}
              points={shown}
              current={shown.at(-1)}
              timeline={timeline}
              yTicks={metric.yTicks}
            />
          );
        })}
      </div>
    </Card>
  );
}
