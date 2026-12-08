import { Star } from "lucide-react";

import type { Evaluation, MetricsResponse, ModelKey } from "@/api/types";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

import { HeaderCell, NumberCell } from "./TableParts";
import { evaluationsByThreshold, formatMetric, MAIN_THRESHOLD, MODEL_NAME, MODELS } from "./labels";

const COLUMNS: readonly { label: string; value: (evaluation: Evaluation) => string }[] = [
  { label: "Accuracy", value: (e) => formatMetric(e.accuracy) },
  { label: "Precision", value: (e) => formatMetric(e.precision) },
  { label: "Recall", value: (e) => formatMetric(e.recall) },
  { label: "F1", value: (e) => formatMetric(e.f1) },
  { label: "ROC-AUC", value: (e) => formatMetric(e.roc_auc) },
  { label: "PR-AUC", value: (e) => formatMetric(e.pr_auc) },
  { label: "Genuine held", value: (e) => formatCount(e.genuine_held) },
];

interface Row {
  model: ModelKey;
  evaluation: Evaluation;
}

/** Both models at each exported threshold; the Random Forest at the contract threshold is highlighted. */
export function MetricsTable({ metrics }: { metrics: MetricsResponse }) {
  const rows: Row[] = MODELS.flatMap((model) => evaluationsByThreshold(metrics, model).map((evaluation) => ({ model, evaluation })));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">
          Test-period metrics of both models at each threshold ({formatCount(metrics.data_profile.test.rows)} transfers)
        </caption>
        <thead>
          <tr>
            <HeaderCell align="left">Model</HeaderCell>
            <HeaderCell align="right">Threshold</HeaderCell>
            {COLUMNS.map((column) => (
              <HeaderCell key={column.label} align="right">
                {column.label}
              </HeaderCell>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ model, evaluation }) => {
            const highlighted = model === "random_forest" && evaluation.threshold === MAIN_THRESHOLD;
            return (
              <tr
                key={`${model}-${evaluation.threshold}`}
                data-row={`${model}@${evaluation.threshold}`}
                data-highlighted={highlighted || undefined}
                className={cn(highlighted && "bg-info-soft")}
              >
                <th scope="row" className={cn("border-b border-border px-3 py-3 text-left font-medium text-foreground", highlighted && "border-l-2 border-l-info")}>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    {MODEL_NAME[model]}
                    {highlighted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-medium text-info">
                        <Star className="size-3" aria-hidden="true" />
                        Reported
                      </span>
                    )}
                  </span>
                </th>
                <NumberCell>{evaluation.threshold.toFixed(1)}</NumberCell>
                {COLUMNS.map((column) => (
                  <NumberCell key={column.label}>{column.value(evaluation)}</NumberCell>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
