import { BadgeCheck, Flag, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import type { ReplayResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";

import { approvedVsRefined, matchesExportedTotals, RULE_COLOR, RULE_NAME, RULES, type ReplayFrame } from "./replayData";

function plural(count: number, word: string): string {
  return `${formatCount(count)} ${word}${Math.abs(count) === 1 ? "" : "s"}`;
}

function MatchBadge({ matches }: { matches: boolean }) {
  return matches ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-safe/35 bg-safe-soft px-2.5 py-1 text-xs font-medium text-safe">
      <BadgeCheck className="size-3.5" aria-hidden="true" />
      Matches the exported simulation totals
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-review/35 bg-review-soft px-2.5 py-1 text-xs font-medium text-review">
      <TriangleAlert className="size-3.5" aria-hidden="true" />
      Differs from the exported simulation totals
    </span>
  );
}

function Total({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-mono text-sm font-medium tabular-nums text-foreground">{children}</dd>
    </div>
  );
}

/** Final totals once the replay reaches the last hour, checked against the exported results. */
export function ReplaySummary({ final, replay }: { final: ReplayFrame; replay: ReplayResponse }) {
  const { extraFraudCaught, extraGenuineHeld } = approvedVsRefined(final);
  const matches = matchesExportedTotals(final, replay);

  return (
    <Card role="region" aria-labelledby="replay-summary-title" className="space-y-5 border-info/30 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="replay-summary-title" className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Flag className="size-4 text-info" aria-hidden="true" />
          Test period complete: {plural(final.hour, "hour")}
        </h2>
        <MatchBadge matches={matches} />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {RULES.map((rule) => (
          <div key={rule} data-testid={`summary-${rule}`}>
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="h-2 w-4 rounded-full" style={{ background: RULE_COLOR[rule] }} aria-hidden="true" />
              {RULE_NAME[rule]}
            </h3>
            <dl className="divide-y divide-border">
              <Total label="Transfers held">{formatCount(final.rules[rule].held)}</Total>
              <Total label="Fraud caught">{formatCount(final.rules[rule].fraudCaught)}</Total>
              <Total label="Genuine held">{formatCount(final.rules[rule].genuineHeld)}</Total>
            </dl>
          </div>
        ))}
        <div data-testid="summary-registry">
          <h3 className="mb-1 text-sm font-semibold text-foreground">Shared registry</h3>
          <dl className="divide-y divide-border">
            <Total label="Blocks">{formatCount(final.blocks)}</Total>
            <Total label="Hashed accounts">{formatCount(final.flaggedAccounts)}</Total>
            <Total label="Chain">{replay.registry.chain_valid ? "valid" : "invalid"}</Total>
          </dl>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-foreground/90">
        <p>
          Holding every registry match (approved rule) catches{" "}
          <strong>{plural(extraFraudCaught, "extra fraud transfer")}</strong> compared with the refined rule, but holds{" "}
          <strong>{plural(extraGenuineHeld, "extra genuine customer")}</strong>
          {extraFraudCaught > 0 && (
            <>
              : about <strong>{formatCount(extraGenuineHeld / extraFraudCaught)}</strong> genuine customers held for each extra
              fraud caught
            </>
          )}
          .
        </p>
      </div>
    </Card>
  );
}
