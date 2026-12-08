import { Pause, Play, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { formatCount } from "@/lib/format";

import type { ReplayFrame } from "./replayData";
import { SPEEDS, type ReplayPlayer, type Speed } from "./useReplayPlayer";

const SPEED_OPTIONS = SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}x` }));

interface ReplayControlsProps {
  player: ReplayPlayer;
  frame: ReplayFrame;
  totalHours: number;
}

export function ReplayControls({ player, frame, totalHours }: ReplayControlsProps) {
  const position =
    frame.hour === 0
      ? `Start · registry seeded from the training period (steps up to ${formatCount(frame.step)})`
      : `Hour ${formatCount(frame.hour)} of ${formatCount(totalHours)} · PaySim step ${formatCount(frame.step)}`;

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        {player.playing ? (
          <Button onClick={player.pause} className="w-28">
            <Pause aria-hidden="true" />
            Pause
          </Button>
        ) : (
          <Button onClick={player.play} className="w-28">
            <Play aria-hidden="true" />
            {player.atEnd ? "Replay" : "Play"}
          </Button>
        )}
        <Button variant="outline" onClick={player.restart}>
          <RotateCcw aria-hidden="true" />
          Restart
        </Button>
        <SegmentedControl
          label="Replay speed"
          value={String(player.speed)}
          onValueChange={(value) => player.setSpeed(Number(value) as Speed)}
          options={SPEED_OPTIONS}
        />
        <p className="ml-auto font-mono text-sm tabular-nums text-foreground" aria-live="off" data-testid="replay-position">
          {position}
        </p>
      </div>
      <Slider
        thumbLabel="Replay position (test hour)"
        min={0}
        max={totalHours}
        step={1}
        value={[player.hour]}
        onValueChange={([value = player.hour]) => player.seek(value)}
        aria-valuetext={position}
      />
      <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
        <span>Seeded registry</span>
        <span>Hour {formatCount(totalHours)}</span>
      </div>
    </Card>
  );
}
