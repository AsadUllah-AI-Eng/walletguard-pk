import { Lightbulb } from "lucide-react";

import type { MetricsResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount, formatPercent } from "@/lib/format";

import { evaluationAt, MAIN_THRESHOLD } from "./labels";

/** Why accuracy says little here, using the test period's own fraud rate. */
export function AccuracyCallout({ metrics }: { metrics: MetricsResponse }) {
  const test = metrics.data_profile.test;
  const releaseAllAccuracy = 1 - test.fraud_rate;
  const rf = evaluationAt(metrics, "random_forest", MAIN_THRESHOLD);
  const lr = evaluationAt(metrics, "logistic_regression", MAIN_THRESHOLD);

  return (
    <Card className="flex gap-3 border-info/30 p-5" role="note">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-info" aria-hidden="true" />
      <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
        <p>
          <strong>Why accuracy is misleading here.</strong> Only <strong>{formatPercent(test.fraud_rate, 3)}</strong> of the{" "}
          {formatCount(test.rows)} test transfers are fraud. A &ldquo;model&rdquo; that releases every transfer would be{" "}
          <strong>{formatPercent(releaseAllAccuracy, 2)}</strong> accurate and catch none of the {formatCount(test.fraud)} fraud
          transfers.
        </p>
        {rf && lr && (
          <p>
            At {MAIN_THRESHOLD} the two models&apos; accuracies are close ({formatPercent(rf.accuracy, 2)} and{" "}
            {formatPercent(lr.accuracy, 2)}), yet the Logistic Regression holds {formatCount(lr.genuine_held)} genuine customers
            against the forest&apos;s {formatCount(rf.genuine_held)}. Precision, recall, F1 and PR-AUC show that difference;
            accuracy hides it.
          </p>
        )}
      </div>
    </Card>
  );
}
