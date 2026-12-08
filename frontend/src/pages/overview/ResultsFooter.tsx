import { FlaskRound } from "lucide-react";

import { useHealth } from "@/api/queries";
import type { OverviewResponse } from "@/api/types";
import { formatCount } from "@/lib/format";

export function ResultsFooter({ overview }: { overview: OverviewResponse }) {
  const health = useHealth();
  const sklearn = health.data?.versions.scikit_learn;
  const sklearnText = typeof sklearn === "string" ? `scikit-learn ${sklearn}` : "scikit-learn version unavailable";
  const { test } = overview.dataset;

  return (
    <footer className="flex items-start gap-2 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
      <FlaskRound className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <p>
        Results reproduce the research article ({sklearnText}, PaySim test period:{" "}
        <span className="font-mono text-foreground/80">{formatCount(test.rows)}</span> transfers).
      </p>
    </footer>
  );
}
