import { Banknote, Crosshair, Radar, UserRoundX } from "lucide-react";

import type { OverviewResponse } from "@/api/types";
import { KpiCard } from "@/components/KpiCard";
import { formatCount, formatDecimal, formatPercent } from "@/lib/format";

const formatPercentValue = (ratio: number): string => formatPercent(ratio);
const formatMetric = (value: number): string => formatDecimal(value, 4);

export function KpiGrid({ overview }: { overview: OverviewResponse }) {
  const { threshold, models, contract, dataset } = overview;
  const forest = models.random_forest;
  const baseline = models.logistic_regression;
  const modelOnly = contract.setups.model_only;
  const approved = contract.setups.approved;

  return (
    <section aria-labelledby="kpi-heading" className="space-y-4">
      <h2 id="kpi-heading" className="sr-only">
        Headline results on the test period
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Fraud value stopped (model only)"
          value={modelOnly.fraud_value_stopped_pct}
          format={formatPercentValue}
          icon={Banknote}
          tone="safe"
          caption={`Share of the test period's fraud money held when the Random Forest risk is above ${contract.risk_threshold}.`}
          footer={
            <span>
              <span className="font-mono text-foreground">{formatCount(modelOnly.fraud_caught)}</span> of{" "}
              <span className="font-mono text-foreground">{formatCount(dataset.test.fraud)}</span> fraud transfers held
            </span>
          }
        />
        <KpiCard
          label={`Random Forest precision at ${threshold}`}
          value={forest.precision}
          format={formatMetric}
          icon={Crosshair}
          tone="info"
          caption={`Share of transfers flagged (risk ≥ ${threshold}) that were really fraud.`}
          footer={
            <span>
              Logistic Regression baseline:{" "}
              <span className="font-mono text-foreground">{formatMetric(baseline.precision)}</span>
            </span>
          }
        />
        <KpiCard
          label={`Random Forest recall at ${threshold}`}
          value={forest.recall}
          format={formatMetric}
          icon={Radar}
          tone="info"
          caption={`Share of all test-period fraud transfers flagged at risk ≥ ${threshold}.`}
          footer={
            <span>
              Logistic Regression baseline:{" "}
              <span className="font-mono text-foreground">{formatMetric(baseline.recall)}</span>
            </span>
          }
        />
        <KpiCard
          label="Genuine transfers held"
          value={modelOnly.genuine_held}
          format={formatCount}
          icon={UserRoundX}
          tone="review"
          caption="Customers inconvenienced by a hold with the model alone."
          footer={
            <dl className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <dt>Model only (risk &gt; {contract.risk_threshold})</dt>
                <dd className="font-mono text-foreground">{formatCount(modelOnly.genuine_held)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt>Approved rule (risk or registry)</dt>
                <dd className="font-mono text-foreground">{formatCount(approved.genuine_held)}</dd>
              </div>
            </dl>
          }
        />
      </div>
    </section>
  );
}
