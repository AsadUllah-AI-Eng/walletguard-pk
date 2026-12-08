import { Fingerprint, MessageSquareText } from "lucide-react";

import type { DecisionOut, ScoreResponse } from "@/api/types";
import { DecisionBadge } from "@/components/DecisionBadge";
import { HashText } from "@/components/HashText";
import { RegistryBadge } from "@/components/RegistryBadge";
import { RiskGauge } from "@/components/RiskGauge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function GaugeCard({ title, caption, value, reviewFrom, holdFrom, emphasis }: {
  title: string;
  caption: string;
  value: number;
  reviewFrom: number;
  holdFrom: number;
  emphasis?: boolean;
}) {
  return (
    <Card className={cn("flex flex-col items-center gap-3 p-5", emphasis && "border-info/40")}>
      <div className="text-center">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{caption}</p>
      </div>
      <RiskGauge value={value} label={`${title} risk score`} reviewFrom={reviewFrom} holdFrom={holdFrom} />
    </Card>
  );
}

function DecisionCard({ title, rule, outcome, highlight }: { title: string; rule: string; outcome: DecisionOut; highlight?: boolean }) {
  return (
    <Card
      role="group"
      aria-label={`${title}: ${outcome.decision}`}
      className={cn("space-y-3 p-5", highlight && "border-info/40")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <DecisionBadge decision={outcome.decision} reason={outcome.reason} size="sm" />
      </div>
      <p className="font-mono text-xs leading-relaxed text-muted-foreground">{rule}</p>
    </Card>
  );
}

export function ScoreResult({ result }: { result: ScoreResponse }) {
  const { risk_threshold: holdFrom, registry_min_risk: reviewFrom } = result.thresholds;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <GaugeCard
          title="Random Forest"
          caption="Proposed model · drives the contract"
          value={result.risk_rf}
          reviewFrom={reviewFrom}
          holdFrom={holdFrom}
          emphasis
        />
        <GaugeCard
          title="Logistic Regression"
          caption="Baseline · shown for comparison only"
          value={result.risk_lr}
          reviewFrom={reviewFrom}
          holdFrom={holdFrom}
        />
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Fingerprint className="size-4 shrink-0 text-info" aria-hidden="true" />
          <span className="text-sm text-muted-foreground">Receiver hash</span>
          <HashText value={result.receiver_hash} label="Receiver hash" />
        </div>
        <RegistryBadge inRegistry={result.in_registry} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <DecisionCard
          title="Approved rule"
          rule={`HOLD if risk > ${holdFrom} OR receiver in registry`}
          outcome={result.approved}
        />
        <DecisionCard
          title="Refined rule"
          rule={`HOLD if risk > ${holdFrom} OR (registry AND risk > ${reviewFrom})`}
          outcome={result.refined}
          highlight
        />
      </div>

      <Card className="flex gap-3 p-5">
        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Why</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">{result.explanation}</p>
        </div>
      </Card>
    </div>
  );
}
