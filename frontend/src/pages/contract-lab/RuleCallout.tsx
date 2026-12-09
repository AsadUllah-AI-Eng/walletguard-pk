import { Lightbulb } from "lucide-react";

import type { RulesLabResponse } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";

import { compareWithModelOnly, type RuleComparison } from "./setups";

function describe(comparison: RuleComparison): { fraud: string; genuine: string } {
  const { extraFraudCaught: fraud, extraGenuineHeld: genuine } = comparison;
  return {
    fraud: `${formatCount(Math.abs(fraud))} ${fraud >= 0 ? "more" : "fewer"} fraud transfer${Math.abs(fraud) === 1 ? "" : "s"}`,
    genuine: `${formatCount(Math.abs(genuine))} ${genuine >= 0 ? "more" : "fewer"} genuine transfer${Math.abs(genuine) === 1 ? "" : "s"}`,
  };
}

/** Plain-language comparison with the model alone, built only from the returned counts. */
export function RuleCallout({ lab }: { lab: RulesLabResponse }) {
  const approved = compareWithModelOnly(lab, "approved");
  const refined = compareWithModelOnly(lab, "refined");
  if (!approved || !refined) return null;
  const a = describe(approved);
  const r = describe(refined);
  return (
    <Card className="flex gap-3 border-info/30 p-5">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-info" aria-hidden="true" />
      <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
        <p>
          Compared with the model alone, the <strong>approved rule</strong> catches <strong>{a.fraud}</strong> and
          holds <strong>{a.genuine}</strong>.
        </p>
        <p>
          The <strong>refined rule</strong> catches <strong>{r.fraud}</strong> and holds <strong>{r.genuine}</strong>.
        </p>
      </div>
    </Card>
  );
}
