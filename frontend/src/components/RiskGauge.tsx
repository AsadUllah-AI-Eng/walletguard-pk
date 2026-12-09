import { motion, useReducedMotionConfig } from "framer-motion";
import { OctagonAlert, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";

import { formatDecimal } from "@/lib/format";
import { riskZone, ZONE_LABEL, type RiskZone } from "@/lib/risk";
import { cn } from "@/lib/utils";

// The contract's thresholds (CLAUDE.md section 2). Pages pass the API's values when they have them.
const DEFAULT_REVIEW_FROM = 0.5;
const DEFAULT_HOLD_FROM = 0.8;

const CENTER_X = 100;
const CENTER_Y = 100;
const RADIUS = 80;
const STROKE = 14;
// The threshold labels sit outside the arc (up to y ≈ -3 for a 0.5 marker) and the 0 / 1 labels
// below the ends; the view box includes both, so they never spill into the card's caption.
const VIEW_BOX = "0 -14 200 138";
const END_LABEL_Y = CENTER_Y + 20;

const ZONE_STROKE: Record<RiskZone, string> = { safe: "stroke-safe", review: "stroke-review", hold: "stroke-hold" };
const ZONE_TEXT: Record<RiskZone, string> = { safe: "text-safe", review: "text-review", hold: "text-hold" };
const ZONE_ICON: Record<RiskZone, LucideIcon> = { safe: ShieldCheck, review: TriangleAlert, hold: OctagonAlert };

/** Point on the semicircle: 0 is the left end, 1 the right end, 0.5 the top. */
function pointAt(fraction: number, radius = RADIUS): { x: number; y: number } {
  const angle = Math.PI * (1 - fraction);
  return { x: CENTER_X + radius * Math.cos(angle), y: CENTER_Y - radius * Math.sin(angle) };
}

function arcPath(from: number, to: number): string {
  const start = pointAt(from);
  const end = pointAt(to);
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

interface RiskGaugeProps {
  value: number;
  label?: string;
  reviewFrom?: number;
  holdFrom?: number;
  className?: string;
}

export function RiskGauge({
  value,
  label = "Risk score",
  reviewFrom = DEFAULT_REVIEW_FROM,
  holdFrom = DEFAULT_HOLD_FROM,
  className,
}: RiskGaugeProps) {
  const reduceMotion = useReducedMotionConfig();
  const risk = clamp01(value);
  const zone = riskZone(risk, reviewFrom, holdFrom);
  const ZoneIcon = ZONE_ICON[zone];
  const needle = pointAt(risk);
  const markers = [reviewFrom, holdFrom];

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={risk}
      aria-valuetext={`${formatDecimal(risk)}, ${ZONE_LABEL[zone].toLowerCase()}`}
      data-zone={zone}
      className={cn("flex w-full max-w-xs flex-col items-center", className)}
    >
      <svg viewBox={VIEW_BOX} className="w-full overflow-visible" aria-hidden="true">
        <path d={arcPath(0, 1)} className="stroke-muted" strokeWidth={STROKE} fill="none" strokeLinecap="round" />
        <path d={arcPath(0, reviewFrom)} className="stroke-safe opacity-20" strokeWidth={STROKE} fill="none" />
        <path d={arcPath(reviewFrom, holdFrom)} className="stroke-review opacity-20" strokeWidth={STROKE} fill="none" />
        <path d={arcPath(holdFrom, 1)} className="stroke-hold opacity-20" strokeWidth={STROKE} fill="none" />
        {risk > 0 && (
          <motion.path
            key={risk}
            d={arcPath(0, risk)}
            className={ZONE_STROKE[zone]}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            initial={{ pathLength: reduceMotion ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
        {markers.map((marker) => {
          const inner = pointAt(marker, RADIUS - STROKE);
          const outer = pointAt(marker, RADIUS + STROKE);
          const text = pointAt(marker, RADIUS + STROKE + 9);
          return (
            <g key={marker}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} className="stroke-foreground/70" strokeWidth={1.5} />
              <text x={text.x} y={text.y} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground font-mono text-[9px]">
                {marker}
              </text>
            </g>
          );
        })}
        <circle cx={needle.x} cy={needle.y} r={6} className={cn("fill-background", ZONE_STROKE[zone])} strokeWidth={3} />
        <text x={pointAt(0).x} y={END_LABEL_Y} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
          0
        </text>
        <text x={pointAt(1).x} y={END_LABEL_Y} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
          1
        </text>
      </svg>
      <div className="-mt-16 flex flex-col items-center gap-1">
        <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">{formatDecimal(risk)}</span>
        <span className={cn("inline-flex items-center gap-1 text-xs font-medium", ZONE_TEXT[zone])}>
          <ZoneIcon className="size-3.5" aria-hidden="true" />
          {ZONE_LABEL[zone]}
        </span>
      </div>
    </div>
  );
}
