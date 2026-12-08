import { ShieldAlert, ShieldCheck } from "lucide-react";

import type { Decision, Reason } from "@/api/types";
import { REASON_LABEL } from "@/lib/risk";
import { cn } from "@/lib/utils";

interface DecisionBadgeProps {
  decision: Decision;
  reason: Reason;
  size?: "sm" | "md";
  className?: string;
}

const STYLE: Record<Decision, string> = {
  HOLD: "border-hold/35 bg-hold-soft text-hold",
  RELEASE: "border-safe/35 bg-safe-soft text-safe",
};

/** Contract decision with its reason; icon + words carry the meaning, colour only reinforces it. */
export function DecisionBadge({ decision, reason, size = "md", className }: DecisionBadgeProps) {
  const Icon = decision === "HOLD" ? ShieldAlert : ShieldCheck;
  return (
    <span
      data-decision={decision}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium",
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
        STYLE[decision],
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden="true" />
      <span className="font-semibold tracking-wide">{decision}</span>
      <span aria-hidden="true" className="opacity-60">
        ·
      </span>
      <span className="sr-only">, reason: </span>
      <span className="text-foreground/80">{REASON_LABEL[reason]}</span>
    </span>
  );
}
