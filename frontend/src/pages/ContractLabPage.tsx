import { BadgeCheck, Info, LoaderCircle, RotateCcw, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { useOverview, useRulesLab } from "@/api/queries";
import type { RulesLabResponse } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { FormField } from "@/components/FormField";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { formatCount, formatDecimal } from "@/lib/format";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

import { RuleCallout } from "./contract-lab/RuleCallout";
import { RuleChart } from "./contract-lab/RuleChart";
import { RuleTable } from "./contract-lab/RuleTable";
import {
  isResearchSetting,
  matchesResearch,
  RESEARCH_REGISTRY_MIN_RISK,
  RESEARCH_RISK_THRESHOLD,
  roundToStep,
} from "./contract-lab/setups";

const RISK_STEP = 0.01;
const REGISTRY_STEP = 0.05;
const DEBOUNCE_MS = 250;

function ResearchBadge({ lab }: { lab: RulesLabResponse }) {
  const overview = useOverview();
  if (!isResearchSetting(lab.risk_threshold, lab.registry_min_risk) || !overview.data) return null;
  if (matchesResearch(lab, overview.data.contract.setups)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-safe/35 bg-safe-soft px-2.5 py-1 text-xs font-medium text-safe">
        <BadgeCheck className="size-3.5" aria-hidden="true" />
        Matches the research article
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-review/35 bg-review-soft px-2.5 py-1 text-xs font-medium text-review">
      <TriangleAlert className="size-3.5" aria-hidden="true" />
      Differs from the exported research results
    </span>
  );
}

export function ContractLabPage() {
  const [riskThreshold, setRiskThreshold] = useState(RESEARCH_RISK_THRESHOLD);
  const [registryMinRisk, setRegistryMinRisk] = useState(RESEARCH_REGISTRY_MIN_RISK);
  // Debounced as primitives: a fresh object each render would restart the timer forever.
  const settings = {
    riskThreshold: useDebouncedValue(riskThreshold, DEBOUNCE_MS),
    registryMinRisk: useDebouncedValue(registryMinRisk, DEBOUNCE_MS),
  };
  const lab = useRulesLab(settings.riskThreshold, settings.registryMinRisk);
  const atResearch = isResearchSetting(riskThreshold, registryMinRisk);
  // True while the sliders have moved but the table still shows the previous settings.
  const updating = lab.isFetching || settings.riskThreshold !== riskThreshold || settings.registryMinRisk !== registryMinRisk;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart-Contract Lab"
        description="Move the contract's thresholds and re-apply the hold rules to every test-period transfer. Model risk and registry status come from the notebook simulation."
      />

      {/* items-start: the two hints wrap to different line counts, and items-end would shift the sliders apart. */}
      <Card className="grid gap-6 p-6 lg:grid-cols-[1fr_1fr_auto] lg:items-start">
        <FormField
          id="risk-threshold"
          label="Risk threshold"
          labelAside={<span className="font-mono text-sm tabular-nums">{formatDecimal(riskThreshold, 2)}</span>}
          hint="HOLD when the Random Forest risk is above this (0.50–0.95)."
        >
          <Slider
            id="risk-threshold"
            thumbLabel="Risk threshold"
            min={0.5}
            max={0.95}
            step={RISK_STEP}
            value={[riskThreshold]}
            onValueChange={([value = riskThreshold]) => setRiskThreshold(roundToStep(value, RISK_STEP))}
            aria-describedby="risk-threshold-hint"
          />
        </FormField>
        <FormField
          id="registry-min-risk"
          label="Registry minimum risk"
          labelAside={<span className="font-mono text-sm tabular-nums">{formatDecimal(registryMinRisk, 2)}</span>}
          hint="Refined rule: a registry hit holds only above this risk (0.00–0.80)."
        >
          <Slider
            id="registry-min-risk"
            thumbLabel="Registry minimum risk"
            min={0}
            max={0.8}
            step={REGISTRY_STEP}
            value={[registryMinRisk]}
            onValueChange={([value = registryMinRisk]) => setRegistryMinRisk(roundToStep(value, REGISTRY_STEP))}
            aria-describedby="registry-min-risk-hint"
          />
        </FormField>
        <Button
          variant="outline"
          className="lg:self-center"
          disabled={atResearch}
          onClick={() => {
            setRiskThreshold(RESEARCH_RISK_THRESHOLD);
            setRegistryMinRisk(RESEARCH_REGISTRY_MIN_RISK);
          }}
        >
          <RotateCcw aria-hidden="true" />
          Reset to research settings
        </Button>
      </Card>

      {lab.isPending ? (
        <LoadingSkeleton variant="panel" count={4} label="Applying the rules to the test period" />
      ) : lab.isError ? (
        <ErrorState title="Could not run the rules lab" error={lab.error} onRetry={() => void lab.refetch()} retrying={lab.isFetching} />
      ) : (
        <div className="space-y-6" aria-busy={updating}>
          <Card className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Rules over the test period</h2>
                <p className="text-xs text-muted-foreground">
                  {formatCount(lab.data.test_rows)} transfers, {formatCount(lab.data.test_fraud)} of them fraud · risk &gt;{" "}
                  <span className="font-mono">{lab.data.risk_threshold}</span>, registry minimum{" "}
                  <span className="font-mono">{lab.data.registry_min_risk}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {updating && (
                  <span role="status" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                    Updating
                  </span>
                )}
                {!updating && <ResearchBadge lab={lab.data} />}
              </div>
            </div>
            <div className={updating ? "opacity-60 transition-opacity" : "transition-opacity"}>
              <RuleTable lab={lab.data} />
            </div>
          </Card>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Card className="p-6">
              <h2 className="mb-2 text-base font-semibold text-foreground">Fraud caught vs genuine transfers held</h2>
              <RuleChart lab={lab.data} />
            </Card>
            <div className="space-y-4">
              <RuleCallout lab={lab.data} />
              <Card className="flex gap-3 p-5">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-muted-foreground">{lab.data.note}</p>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
