import type { FitCheckRow, MetricsResponse, ModelKey, StabilityRow } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount, formatDecimal, formatPercent } from "@/lib/format";

import { formatMetric, MODEL_NAME, MODELS } from "./labels";
import { HeaderCell, NumberCell } from "./TableParts";

const PERIOD_NAME: Record<FitCheckRow["period"], string> = { train_period: "Training period", test_period: "Test period" };
const HALF_NAME: Record<StabilityRow["half"], string> = { first_half: "First half", second_half: "Second half" };

function row(rows: FitCheckRow[], model: ModelKey, period: FitCheckRow["period"]): FitCheckRow | undefined {
  return rows.find((r) => r.model === model && r.period === period);
}

function FitTable({ rows }: { rows: FitCheckRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Training-period and test-period metrics for both models</caption>
        <thead>
          <tr>
            <HeaderCell align="left">Model</HeaderCell>
            <HeaderCell align="left">Period</HeaderCell>
            <HeaderCell>Precision</HeaderCell>
            <HeaderCell>Recall</HeaderCell>
            <HeaderCell>F1</HeaderCell>
            <HeaderCell>ROC-AUC</HeaderCell>
            <HeaderCell>PR-AUC</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {MODELS.flatMap((model) =>
            (["train_period", "test_period"] as const).map((period) => {
              const r = row(rows, model, period);
              if (!r) return null;
              return (
                <tr key={`${model}-${period}`} data-fit={`${model}/${period}`}>
                  <th scope="row" className="border-b border-border px-3 py-3 text-left font-medium whitespace-nowrap text-foreground">
                    {MODEL_NAME[model]}
                  </th>
                  <td className="border-b border-border px-3 py-3 text-muted-foreground">{PERIOD_NAME[period]}</td>
                  <NumberCell>{formatMetric(r.precision)}</NumberCell>
                  <NumberCell>{formatMetric(r.recall)}</NumberCell>
                  <NumberCell>{formatMetric(r.f1)}</NumberCell>
                  <NumberCell>{formatMetric(r.roc_auc)}</NumberCell>
                  <NumberCell>{formatMetric(r.pr_auc)}</NumberCell>
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

function FitInterpretation({ rows }: { rows: FitCheckRow[] }) {
  const rfTrain = row(rows, "random_forest", "train_period");
  const rfTest = row(rows, "random_forest", "test_period");
  const lrTrain = row(rows, "logistic_regression", "train_period");
  const lrTest = row(rows, "logistic_regression", "test_period");
  if (!rfTrain || !rfTest || !lrTrain || !lrTest) return null;
  return (
    <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
      <p>
        <strong>The Random Forest generalises.</strong> Its F1 at {rfTest.threshold} is {formatDecimal(rfTrain.f1, 3)} on the
        training period and {formatDecimal(rfTest.f1, 3)} on the unseen test period, so its hold decisions carry over to new
        hours. Its training ROC-AUC ({formatDecimal(rfTrain.roc_auc, 3)}) is higher than on the test period (
        {formatDecimal(rfTest.roc_auc, 3)}) because a forest partly memorises the rows it was trained on; that is why every
        result in the app is measured on the test period only.
      </p>
      <p>
        <strong>The Logistic Regression underfits.</strong> Its F1 is low on both periods ({formatDecimal(lrTrain.f1, 3)} train,{" "}
        {formatDecimal(lrTest.f1, 3)} test) and its PR-AUC stays at {formatDecimal(lrTrain.pr_auc, 3)}–
        {formatDecimal(lrTest.pr_auc, 3)}: a single linear boundary over these four features cannot separate fraud, even on the
        data it was fitted to.
      </p>
    </div>
  );
}

function HalvesCards({ halves }: { halves: StabilityRow[] }) {
  const first = halves.find((h) => h.half === "first_half");
  const second = halves.find((h) => h.half === "second_half");
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {halves.map((half) => (
          <div key={half.half} className="rounded-xl border border-border p-4" data-half={half.half}>
            <h4 className="text-sm font-semibold text-foreground">
              {HALF_NAME[half.half]}{" "}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                steps {formatCount(half.steps[0])}–{formatCount(half.steps[1])}
              </span>
            </h4>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Transfers</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{formatCount(half.rows)}</dd>
              <dt className="text-muted-foreground">Fraud share</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{formatPercent(half.fraud_share, 3)}</dd>
              <dt className="text-muted-foreground">Recall</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{formatMetric(half.recall)}</dd>
              <dt className="text-muted-foreground">Precision</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{formatMetric(half.precision)}</dd>
              <dt className="text-muted-foreground">F1</dt>
              <dd className="text-right font-mono tabular-nums text-foreground">{formatMetric(half.f1)}</dd>
            </dl>
          </div>
        ))}
      </div>
      {first && second && first.fraud_share > 0 && (
        <p className="text-sm leading-relaxed text-foreground/90">
          <strong>A base-rate effect, not a weaker model.</strong> Fraud is about{" "}
          {formatDecimal(second.fraud_share / first.fraud_share, 1)} times more common in the second half (
          {formatPercent(second.fraud_share, 3)} against {formatPercent(first.fraud_share, 3)}). Recall, the share of fraud the
          model catches, is similar in both halves ({formatDecimal(first.recall, 3)} and {formatDecimal(second.recall, 3)}). With
          fewer fraud transfers around, the same rate of false alarms makes up a larger part of the holds, so precision and F1
          fall in the first half.
        </p>
      )}
    </div>
  );
}

export function FitCheck({ metrics }: { metrics: MetricsResponse }) {
  const rfHalves = metrics.stability_check.filter((half) => half.model === "random_forest");
  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <div>
          <h3 className="text-base font-semibold text-foreground">Training period vs test period</h3>
          <p className="text-xs text-muted-foreground">
            Both models scored on the full training period (steps {formatCount(metrics.data_profile.train.steps[0])}–
            {formatCount(metrics.data_profile.train.steps[1])}) and on the test period, at a risk of{" "}
            {metrics.fit_check[0]?.threshold ?? "—"} or more.
          </p>
        </div>
        <FitTable rows={metrics.fit_check} />
        <FitInterpretation rows={metrics.fit_check} />
      </Card>
      {rfHalves.length > 0 && (
        <Card className="space-y-4 p-6">
          <div>
            <h3 className="text-base font-semibold text-foreground">Random Forest on the two halves of the test period</h3>
            <p className="text-xs text-muted-foreground">The test period split in two by step, each half scored on its own.</p>
          </div>
          <HalvesCards halves={rfHalves} />
        </Card>
      )}
    </div>
  );
}
