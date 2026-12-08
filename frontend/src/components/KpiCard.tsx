import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { CountUp } from "./CountUp";

export type Tone = "safe" | "review" | "hold" | "info";

const TONE_ICON: Record<Tone, string> = {
  safe: "bg-safe-soft text-safe",
  review: "bg-review-soft text-review",
  hold: "bg-hold-soft text-hold",
  info: "bg-info-soft text-info",
};

interface KpiCardProps {
  label: string;
  value: number;
  format: (value: number) => string;
  icon: LucideIcon;
  tone?: Tone;
  caption?: ReactNode;
  /** Secondary comparison under a divider, e.g. the same figure for another set-up. */
  footer?: ReactNode;
  className?: string;
}

export function KpiCard({ label, value, format, icon: Icon, tone = "info", caption, footer, className }: KpiCardProps) {
  const labelId = useId();
  return (
    <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 24 }} className="h-full">
      <Card
        role="group"
        aria-labelledby={labelId}
        className={cn("flex h-full flex-col gap-4 p-5 transition-colors hover:border-info/30", className)}
      >
        <div className="flex items-center gap-3">
          <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONE_ICON[tone])}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </div>
          <h3 id={labelId} className="text-sm font-medium leading-snug text-muted-foreground">
            {label}
          </h3>
        </div>
        <p className="text-[2rem] leading-none font-semibold tracking-tight tabular-nums text-foreground">
          <CountUp value={value} format={format} />
        </p>
        {caption && <p className="text-xs leading-relaxed text-muted-foreground">{caption}</p>}
        {footer && <div className="mt-auto border-t border-border pt-3 text-xs text-muted-foreground">{footer}</div>}
      </Card>
    </motion.div>
  );
}
