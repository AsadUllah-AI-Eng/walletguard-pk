import { Blocks, Fingerprint, ShieldAlert, ShieldCheck, UserX } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type { ReplayResponse, ReplayRuleKey } from "@/api/types";
import { TweenNumber } from "@/components/TweenNumber";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

import { RULE_COLOR, RULE_NAME, RULES, type ReplayFrame } from "./replayData";

function ruleDefinition(rule: ReplayRuleKey, replay: ReplayResponse): string {
  return rule === "approved"
    ? `HOLD if risk > ${replay.risk_threshold} or the receiver is in the registry`
    : `HOLD if risk > ${replay.risk_threshold} or (registry and risk > ${replay.registry_min_risk})`;
}

interface CounterProps {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClass: string;
  className?: string;
}

function Counter({ label, value, icon: Icon, iconClass, className }: CounterProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0", className)}>
      <span className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <span className={cn("grid size-7 place-items-center rounded-lg", iconClass)}>
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        {label}
      </span>
      <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        <TweenNumber value={value} format={formatCount} />
      </span>
    </div>
  );
}

/** Approved and refined rule side by side, then the registry both rules read from. */
export function RuleColumns({ frame, replay }: { frame: ReplayFrame; replay: ReplayResponse }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {RULES.map((rule) => {
          const totals = frame.rules[rule];
          return (
            <Card key={rule} role="group" aria-label={`${RULE_NAME[rule]} so far`} className="space-y-4 p-5" data-rule={rule}>
              <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <span className="h-2.5 w-5 rounded-full" style={{ background: RULE_COLOR[rule] }} aria-hidden="true" />
                  {RULE_NAME[rule]}
                </h3>
                <p className="font-mono text-[11px] text-muted-foreground">{ruleDefinition(rule, replay)}</p>
              </div>
              <div>
                <Counter label="Transfers held" value={totals.held} icon={ShieldAlert} iconClass="bg-info-soft text-info" />
                <Counter label="Fraud caught" value={totals.fraudCaught} icon={ShieldCheck} iconClass="bg-safe-soft text-safe" />
                <Counter label="Genuine customers held" value={totals.genuineHeld} icon={UserX} iconClass="bg-hold-soft text-hold" />
              </div>
            </Card>
          );
        })}
      </div>
      <Card role="group" aria-label="Shared fraud registry so far" className="grid gap-4 p-5 sm:grid-cols-2">
        <Counter label="Blocks added so far" value={frame.blocksAdded} icon={Blocks} iconClass="bg-info-soft text-info" className="border-t-0 py-0" />
        <Counter className="border-t-0 py-0" label="Receivers added to the registry" value={frame.accountsAdded} icon={Fingerprint} iconClass="bg-review-soft text-review" />
        <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
          Both rules read the same registry: {formatCount(frame.blocks)} blocks and {formatCount(frame.flaggedAccounts)} hashed
          accounts at this point. The notebook writes one chain, recording hold alerts under the approved rule, so the block
          count is shared rather than given per rule.
        </p>
      </Card>
    </div>
  );
}
