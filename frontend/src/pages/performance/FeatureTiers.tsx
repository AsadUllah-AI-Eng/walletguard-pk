import { TriangleAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { FeatureSetKey, FeatureTierRow, FeatureTiersResponse, MetricsResponse, ModelKey } from "@/api/types";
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
import { formatCount, formatDecimal, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

import { FEATURE_SET_INFO, FEATURE_SET_ORDER, formatMetric, MODEL_COLOR, MODEL_NAME, MODELS } from "./labels";
import { HeaderCell, NumberCell } from "./TableParts";

function findTier(tiers: FeatureTierRow[], set: FeatureSetKey, model: ModelKey): FeatureTierRow | undefined {
  return tiers.find((tier) => tier.feature_set === set && tier.model === model);
}

function setsPresent(tiers: FeatureTierRow[]): FeatureSetKey[] {
  return FEATURE_SET_ORDER.filter((set) => tiers.some((tier) => tier.feature_set === set));
}

function TiersTable({ tiers }: { tiers: FeatureTierRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Test-period metrics of both models on each feature set</caption>
        <thead>
          <tr>
            <HeaderCell align="left">Feature set</HeaderCell>
            <HeaderCell align="left">Model</HeaderCell>
            <HeaderCell>Precision</HeaderCell>
            <HeaderCell>Recall</HeaderCell>
            <HeaderCell>F1</HeaderCell>
            <HeaderCell>ROC-AUC</HeaderCell>
            <HeaderCell>PR-AUC</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {setsPresent(tiers).flatMap((set) =>
            MODELS.map((model, index) => {
              const tier = findTier(tiers, set, model);
              if (!tier) return null;
              const main = set === "main";
              return (
                <tr key={`${set}-${model}`} data-tier={`${set}/${model}`} className={cn(main && "bg-info-soft")}>
                  {index === 0 && (
                    <th scope="rowgroup" rowSpan={MODELS.length} className={cn("border-b border-border px-3 py-3 text-left align-top font-normal", main && "border-l-2 border-l-info")}>
                      <span className="block font-medium text-foreground">{FEATURE_SET_INFO[set].label}</span>
                      <span className="block text-xs text-muted-foreground">{FEATURE_SET_INFO[set].meaning}</span>
                      <span className="mt-1 block font-mono text-[11px] text-muted-foreground">{tier.features.length} features</span>
                    </th>
                  )}
                  <th scope="row" className="border-b border-border px-3 py-3 text-left font-normal whitespace-nowrap text-foreground">
                    {MODEL_NAME[model]}
                  </th>
                  <NumberCell>{formatMetric(tier.precision)}</NumberCell>
                  <NumberCell>{formatMetric(tier.recall)}</NumberCell>
                  <NumberCell>{formatMetric(tier.f1)}</NumberCell>
                  <NumberCell>{formatMetric(tier.roc_auc)}</NumberCell>
                  <NumberCell>{formatMetric(tier.pr_auc)}</NumberCell>
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

function TiersChart({ tiers }: { tiers: FeatureTierRow[] }) {
  const rows = setsPresent(tiers).map((set) => ({
    set: FEATURE_SET_INFO[set].label,
    random_forest: findTier(tiers, set, "random_forest")?.pr_auc ?? 0,
    logistic_regression: findTier(tiers, set, "logistic_regression")?.pr_auc ?? 0,
  }));
  return (
    <div className="h-[300px] w-full" role="img" aria-label="Bar chart of PR-AUC for both models on each feature set; the same numbers are in the table.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis dataKey="set" tickLine={false} axisLine={AXIS_LINE} tick={{ ...AXIS_TICK, fontSize: 11 }} interval={0} />
          <YAxis domain={[0, 1]} ticks={[0, 0.2, 0.4, 0.6, 0.8, 1]} tickLine={false} axisLine={false} width={40} tick={AXIS_TICK} tickFormatter={(v: number) => formatDecimal(v, 1)} />
          <Tooltip
            cursor={{ fill: "var(--accent)", opacity: 0.6 }}
            formatter={(value) => (typeof value === "number" ? formatMetric(value) : String(value))}
            contentStyle={TOOLTIP_CONTENT_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={TOOLTIP_ITEM_STYLE}
          />
          <Legend verticalAlign="top" align="right" iconType="square" itemSorter={null} wrapperStyle={{ ...LEGEND_STYLE, paddingBottom: 8 }} formatter={legendText} />
          {MODELS.map((model) => (
            <Bar key={model} dataKey={model} name={MODEL_NAME[model]} fill={MODEL_COLOR[model]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function SignatureExplanation({ metrics }: { metrics: MetricsResponse }) {
  const { fraud, genuine } = metrics.data_profile.simulator_signature;
  return (
    <Card className="flex gap-3 border-review/35 p-5" role="note">
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-review" aria-hidden="true" />
      <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
        <p>
          <strong>Near-perfect scores here are a simulator artefact, not better modelling.</strong> In PaySim,{" "}
          <strong>{formatPercent(fraud.share, 2)}</strong> of fraud transfers ({formatCount(fraud.whole_balance_moved)} of{" "}
          {formatCount(fraud.transactions)}) move the sender&apos;s whole balance, against{" "}
          <strong>
            {formatCount(genuine.whole_balance_moved)} of {formatCount(genuine.transactions)}
          </strong>{" "}
          genuine transfers.
        </p>
        <p>
          Any feature built from the balance columns picks up that signature, so the sender-balance and leaky sets almost
          separate fraud by definition. Real wallets do not label fraud this way, so the app&apos;s model uses only the main set.
        </p>
      </div>
    </Card>
  );
}

export function FeatureTiers({ tiers, metrics }: { tiers: FeatureTiersResponse; metrics: MetricsResponse }) {
  return (
    <div className="space-y-6">
      <SignatureExplanation metrics={metrics} />
      <Card className="space-y-4 p-6">
        <div>
          <h3 className="text-base font-semibold text-foreground">Feature sets compared</h3>
          <p className="text-xs text-muted-foreground">
            Same split, sample and model settings; only the features change. Flagged at a risk of {tiers.threshold} or more.
          </p>
        </div>
        <TiersTable tiers={tiers.tiers} />
      </Card>
      <Card className="space-y-2 p-6">
        <h3 className="text-base font-semibold text-foreground">PR-AUC by feature set</h3>
        <TiersChart tiers={tiers.tiers} />
      </Card>
    </div>
  );
}
