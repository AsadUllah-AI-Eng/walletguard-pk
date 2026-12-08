import { History, Info } from "lucide-react";
import { useMemo } from "react";

import { useReplay } from "@/api/queries";
import type { ReplayResponse } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";

import { ReplayCharts } from "./replay/ReplayCharts";
import { ReplayControls } from "./replay/ReplayControls";
import { buildTimeline } from "./replay/replayData";
import { ReplaySummary } from "./replay/ReplaySummary";
import { RuleColumns } from "./replay/RuleColumns";
import { useReplayPlayer } from "./replay/useReplayPlayer";

const TITLE = "Test-Period Replay";
const DESCRIPTION =
  "Watch the notebook's hour-by-hour simulation of the test period: what each hold rule stops, and how the shared fraud registry grows.";

function ReplayNote({ replay }: { replay: ReplayResponse }) {
  return (
    <Card className="flex gap-3 p-5">
      <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <p className="text-xs leading-relaxed text-muted-foreground">
        The replay steps through the notebook simulation, not a new run. Each hour, receivers are looked up in the registry as
        it stood at the start of the hour; after review, that hour&apos;s confirmed fraud receivers are added as new blocks. That
        is how the registry grows from {formatCount(replay.registry.seed_flagged_accounts)} seeded accounts (
        {formatCount(replay.registry.seed_blocks)} blocks) to {formatCount(replay.registry.final_flagged_accounts)} (
        {formatCount(replay.registry.final_blocks)} blocks).
      </p>
    </Card>
  );
}

export function ReplayView({ replay }: { replay: ReplayResponse }) {
  const timeline = useMemo(() => buildTimeline(replay), [replay]);
  const player = useReplayPlayer(timeline.hours);
  const frame = timeline.frames[player.hour] ?? timeline.frames[0];
  if (!frame) return null;

  return (
    <div className="space-y-6">
      <ReplayControls player={player} frame={frame} totalHours={timeline.hours} />
      <RuleColumns frame={frame} replay={replay} />
      {player.atEnd && <ReplaySummary final={frame} replay={replay} />}
      <ReplayCharts timeline={timeline} hour={player.hour} />
      <ReplayNote replay={replay} />
    </div>
  );
}

export function ReplayPage() {
  const replay = useReplay();

  return (
    <div className="space-y-6">
      <SectionHeader title={TITLE} description={DESCRIPTION} />
      {replay.isPending ? (
        <div className="space-y-6">
          <LoadingSkeleton variant="panel" count={1} label="Loading the simulation" />
          <LoadingSkeleton variant="cards" count={2} label="Loading the rule totals" />
        </div>
      ) : replay.isError ? (
        <ErrorState title="Could not load the simulation" error={replay.error} onRetry={() => void replay.refetch()} retrying={replay.isFetching} />
      ) : replay.data.hourly.length === 0 ? (
        <EmptyState
          icon={History}
          title="No simulation hours exported"
          description="The simulation artifact has no test-period hours. Run ml/simulate.py to export them."
        />
      ) : (
        <ReplayView replay={replay.data} />
      )}
    </div>
  );
}
