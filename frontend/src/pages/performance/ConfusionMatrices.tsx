import type { ConfusionMatrix, MetricsResponse, ModelKey } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount, formatPercent } from "@/lib/format";

import { evaluationAt, MAIN_THRESHOLD, MODEL_NAME, MODELS } from "./labels";

type Tone = "safe" | "review" | "hold";

interface CellSpec {
  key: keyof ConfusionMatrix;
  actual: "Genuine" | "Fraud";
  decision: "Released" | "Flagged";
  meaning: string;
  tone: Tone;
}

// Rows: actual class; columns: the model's decision. Correct cells are green; a held genuine
// customer is a cost (amber), a missed fraud the worst outcome (red).
const CELLS: readonly CellSpec[] = [
  { key: "tn", actual: "Genuine", decision: "Released", meaning: "Correctly released", tone: "safe" },
  { key: "fp", actual: "Genuine", decision: "Flagged", meaning: "Genuine transfer held", tone: "review" },
  { key: "fn", actual: "Fraud", decision: "Released", meaning: "Fraud missed", tone: "hold" },
  { key: "tp", actual: "Fraud", decision: "Flagged", meaning: "Fraud caught", tone: "safe" },
];

/** Background strength grows with the cell's share of its row, from a faint tint to 40%. */
function tint(tone: Tone, rowShare: number): string {
  const strength = Math.round(6 + 34 * rowShare);
  return `color-mix(in srgb, var(--${tone}) ${strength}%, transparent)`;
}

function Matrix({ model, matrix }: { model: ModelKey; matrix: ConfusionMatrix }) {
  const rowTotal = { Genuine: matrix.tn + matrix.fp, Fraud: matrix.fn + matrix.tp };
  return (
    <Card className="space-y-4 p-6" data-model={model}>
      <h3 className="text-base font-semibold text-foreground">
        {MODEL_NAME[model]} <span className="font-normal text-muted-foreground">at {MAIN_THRESHOLD}</span>
      </h3>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-sm" role="table" aria-label={`${MODEL_NAME[model]} confusion matrix`}>
        <div role="row" className="contents">
          <span role="columnheader" />
          <span role="columnheader" className="text-center text-xs font-medium text-muted-foreground">
            Released
          </span>
          <span role="columnheader" className="text-center text-xs font-medium text-muted-foreground">
            Flagged
          </span>
        </div>
        {(["Genuine", "Fraud"] as const).map((actual) => (
          <div role="row" key={actual} className="contents">
            <span role="rowheader" className="self-center pr-2 text-xs font-medium text-muted-foreground">
              {actual}
            </span>
            {CELLS.filter((cell) => cell.actual === actual).map((cell) => {
              const count = matrix[cell.key];
              const share = rowTotal[actual] ? count / rowTotal[actual] : 0;
              return (
                <div
                  role="cell"
                  key={cell.key}
                  data-cell={cell.key}
                  className="space-y-1 rounded-xl border border-border px-3 py-4 text-center"
                  style={{ background: tint(cell.tone, share) }}
                >
                  <p className="font-mono text-xl font-semibold tabular-nums text-foreground">{formatCount(count)}</p>
                  <p className="text-xs text-foreground/80">{cell.meaning}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{formatPercent(share, 2)} of {actual.toLowerCase()}</p>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Card>
  );
}

export function ConfusionMatrices({ metrics }: { metrics: MetricsResponse }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-6 lg:grid-cols-2">
        {MODELS.map((model) => {
          const evaluation = evaluationAt(metrics, model, MAIN_THRESHOLD);
          return evaluation ? <Matrix key={model} model={model} matrix={evaluation.confusion_matrix} /> : null;
        })}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Rows are what the transfer really was; columns are the model&apos;s decision at a risk of {MAIN_THRESHOLD} or more. Shading
        grows with each cell&apos;s share of its row. Test period: {formatCount(metrics.data_profile.test.rows)} transfers.
      </p>
    </div>
  );
}
