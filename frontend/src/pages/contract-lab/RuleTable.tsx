import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import type { RulesLabResponse } from "@/api/types";
import { formatCount, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

import { ruleCondition, SETUP_NAME, SETUP_ORDER } from "./setups";

const COLUMNS = [
  "Rule",
  "Held",
  "Fraud caught",
  "Fraud value stopped",
  "Genuine held",
  "False-hold rate",
  "Holds that were fraud",
] as const;

/** The four contract set-ups over the full test period, refined rule highlighted. */
export function RuleTable({ lab }: { lab: RulesLabResponse }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">
          Hold outcomes of each rule over {formatCount(lab.test_rows)} test-period transfers ({formatCount(lab.test_fraud)} fraud)
        </caption>
        <thead>
          <tr>
            {COLUMNS.map((column, index) => (
              <th
                key={column}
                scope="col"
                className={cn(
                  "border-b border-border px-3 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground",
                  index === 0 ? "text-left" : "text-right",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SETUP_ORDER.map((key) => {
            const outcome = lab.setups[key];
            if (!outcome) return null;
            const highlighted = key === "refined";
            const condition = ruleCondition(outcome.label, SETUP_NAME[key]);
            return (
              <tr
                key={key}
                data-setup={key}
                data-highlighted={highlighted || undefined}
                className={cn(highlighted && "bg-info-soft")}
              >
                <th scope="row" className={cn("border-b border-border px-3 py-3 text-left font-normal", highlighted && "border-l-2 border-l-info")}>
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    {SETUP_NAME[key]}
                    {highlighted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-medium text-info">
                        <Sparkles className="size-3" aria-hidden="true" />
                        Proposed
                      </span>
                    )}
                  </span>
                  {condition && <span className="block font-mono text-[11px] text-muted-foreground">{condition}</span>}
                </th>
                <Cell>{formatCount(outcome.transfers_held)}</Cell>
                <Cell>
                  {formatCount(outcome.fraud_caught)}
                  <span className="ml-1.5 text-muted-foreground">({formatPercent(outcome.fraud_caught_pct)})</span>
                </Cell>
                <Cell>{formatPercent(outcome.fraud_value_stopped_pct)}</Cell>
                <Cell>{formatCount(outcome.genuine_held)}</Cell>
                <Cell>{formatPercent(outcome.false_hold_rate, 2)}</Cell>
                <Cell>{formatPercent(outcome.share_of_holds_fraud)}</Cell>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Cell({ children }: { children: ReactNode }) {
  return <td className="border-b border-border px-3 py-3 text-right font-mono whitespace-nowrap tabular-nums text-foreground">{children}</td>;
}
