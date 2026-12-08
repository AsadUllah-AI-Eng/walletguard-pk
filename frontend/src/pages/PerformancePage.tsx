import type { UseQueryResult } from "@tanstack/react-query";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { useCurves, useFeatureTiers, useMetrics } from "@/api/queries";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCount } from "@/lib/format";

import { AccuracyCallout } from "./performance/AccuracyCallout";
import { ConfusionMatrices } from "./performance/ConfusionMatrices";
import { CurveCharts } from "./performance/CurveCharts";
import { FeatureImportance } from "./performance/FeatureImportance";
import { FeatureTiers } from "./performance/FeatureTiers";
import { FitCheck } from "./performance/FitCheck";
import { MetricsTable } from "./performance/MetricsTable";

const TABS = [
  { value: "metrics", label: "Metrics" },
  { value: "confusion", label: "Confusion matrices" },
  { value: "curves", label: "Curves" },
  { value: "importance", label: "Feature importance" },
  { value: "tiers", label: "Feature tiers" },
  { value: "fit", label: "Fit check" },
] as const;

interface LoadedProps<T> {
  query: UseQueryResult<T>;
  what: string;
  skeleton?: "panel" | "cards";
  children: (data: T) => ReactNode;
}

/** Skeleton while loading, error with retry on failure, otherwise the content. */
function Loaded<T>({ query, what, skeleton = "panel", children }: LoadedProps<T>) {
  if (query.isPending) return <LoadingSkeleton variant={skeleton} count={skeleton === "cards" ? 2 : 4} label={`Loading ${what}`} />;
  if (query.isError) {
    return <ErrorState title={`Could not load ${what}`} error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  }
  return <>{children(query.data)}</>;
}

export function PerformancePage() {
  const metrics = useMetrics();
  const curves = useCurves();
  const tiers = useFeatureTiers();

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Model Performance"
        description="The Random Forest against the Logistic Regression baseline on the full test period, as exported by the notebook pipeline."
      />
      <Tabs defaultValue="metrics">
        <TabsList aria-label="Model performance views">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="metrics">
          <Loaded query={metrics} what="the model metrics">
            {(data) => (
              <>
                <Card className="space-y-4 p-6">
                  <div>
                    <h3 className="text-base font-semibold text-foreground">Test-period metrics</h3>
                    <p className="text-xs text-muted-foreground">
                      {formatCount(data.data_profile.test.rows)} transfers, {formatCount(data.data_profile.test.fraud)} of them
                      fraud. A transfer is flagged when its risk is at or above the threshold.
                    </p>
                  </div>
                  <MetricsTable metrics={data} />
                </Card>
                <AccuracyCallout metrics={data} />
              </>
            )}
          </Loaded>
        </TabsContent>

        <TabsContent value="confusion">
          <Loaded query={metrics} what="the confusion matrices" skeleton="cards">
            {(data) => <ConfusionMatrices metrics={data} />}
          </Loaded>
        </TabsContent>

        <TabsContent value="curves">
          <Loaded query={curves} what="the ROC and precision–recall curves" skeleton="cards">
            {(data) => <CurveCharts curves={data} />}
          </Loaded>
        </TabsContent>

        <TabsContent value="importance">
          <Loaded query={metrics} what="the feature importances">
            {(data) => <FeatureImportance metrics={data} />}
          </Loaded>
        </TabsContent>

        <TabsContent value="tiers">
          <Loaded query={tiers} what="the feature tiers">
            {(tierData) => (
              <Loaded query={metrics} what="the simulator signature">
                {(metricData) => <FeatureTiers tiers={tierData} metrics={metricData} />}
              </Loaded>
            )}
          </Loaded>
        </TabsContent>

        <TabsContent value="fit">
          <Loaded query={metrics} what="the fit check">
            {(data) => <FitCheck metrics={data} />}
          </Loaded>
        </TabsContent>
      </Tabs>
      <Card className="flex gap-3 p-5">
        <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Every figure on this page is read from the exported metrics, curves and feature-tier files. The automated tests check
          the research article&apos;s headline results at 0.8 against these files.
        </p>
      </Card>
    </div>
  );
}
