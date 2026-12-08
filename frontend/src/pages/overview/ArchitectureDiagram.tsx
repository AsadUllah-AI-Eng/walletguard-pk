import { motion, useReducedMotionConfig } from "framer-motion";
import {
  ArrowLeftRight,
  Blocks,
  CircleCheck,
  CirclePause,
  FileCode2,
  TreePine,
  type LucideIcon,
} from "lucide-react";

import type { OverviewResponse } from "@/api/types";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Stage {
  title: string;
  caption: string;
  icon: LucideIcon;
  tone: "info" | "review";
}

function buildStages(overview: OverviewResponse): Stage[] {
  const { risk_threshold: riskThreshold, registry_min_risk: registryMinRisk } = overview.contract;
  const { flagged_accounts: flagged, blocks } = overview.live_chain;
  return [
    {
      title: "Transfer",
      caption: "Type, amount, hour of day and how often the receiver was paid before. No balance columns.",
      icon: ArrowLeftRight,
      tone: "info",
    },
    {
      title: "Random Forest risk score",
      caption: "A probability between 0 and 1 that the transfer is fraud.",
      icon: TreePine,
      tone: "info",
    },
    {
      title: "Shared fraud registry",
      caption: `Banks and wallets share ${formatCount(flagged)} salted receiver hashes in ${formatCount(blocks)} hash-chained blocks.`,
      icon: Blocks,
      tone: "info",
    },
    {
      title: "Smart contract",
      caption: `Hold if risk > ${riskThreshold}, or the receiver is flagged (refined rule: and risk > ${registryMinRisk}).`,
      icon: FileCode2,
      tone: "review",
    },
  ];
}

const TONE_STYLE = {
  info: "bg-info-soft text-info",
  review: "bg-review-soft text-review",
} as const;

/** Line between two stages with a pulse travelling along it; static when motion is reduced. */
function Connector({ index, vertical }: { index: number; vertical: boolean }) {
  const reduceMotion = useReducedMotionConfig();
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative shrink-0",
        vertical ? "mx-auto h-8 w-px" : "my-auto h-px w-10 2xl:w-14",
        vertical ? "flex xl:hidden" : "hidden xl:flex",
      )}
    >
      <span className="absolute inset-0 bg-gradient-to-r from-border via-info/40 to-border" />
      {!reduceMotion && (
        <motion.span
          className="absolute size-1.5 rounded-full bg-info shadow-[0_0_10px_2px] shadow-info/60"
          style={vertical ? { left: "-2.5px" } : { top: "-2.5px" }}
          animate={vertical ? { top: ["0%", "100%"], opacity: [0, 1, 0] } : { left: ["0%", "100%"], opacity: [0, 1, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: index * 0.45, repeatDelay: 0.4 }}
        />
      )}
    </div>
  );
}

function StageCard({ stage, index }: { stage: Stage; index: number }) {
  const Icon = stage.icon;
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
      className="flex flex-col xl:min-w-0 xl:flex-1 xl:flex-row"
    >
      <div className="flex-1 rounded-xl border border-border bg-background/40 p-4 xl:min-w-0">
        <div className="mb-3 flex items-center gap-2.5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONE_STYLE[stage.tone])}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">0{index + 1}</span>
        </div>
        <h3 className="text-sm font-semibold leading-snug text-foreground">{stage.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{stage.caption}</p>
      </div>
      <Connector index={index} vertical={false} />
      <Connector index={index} vertical />
    </motion.li>
  );
}

function OutcomeCard({ index }: { index: number }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
      className="flex flex-1 flex-col justify-center gap-2 rounded-xl border border-border bg-background/40 p-4 xl:min-w-0"
    >
      <span className="font-mono text-[11px] text-muted-foreground">0{index + 1}</span>
      <h3 className="sr-only">Outcome</h3>
      <div className="flex items-center gap-2 rounded-lg border border-safe/30 bg-safe-soft px-3 py-2 text-sm font-medium text-safe">
        <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
        Release
      </div>
      <div className="flex items-center gap-2 rounded-lg border border-hold/30 bg-hold-soft px-3 py-2 text-sm font-medium text-hold">
        <CirclePause className="size-4 shrink-0" aria-hidden="true" />
        Hold for review
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">Every decision records its reason.</p>
    </motion.li>
  );
}

export function ArchitectureDiagram({ overview }: { overview: OverviewResponse }) {
  const stages = buildStages(overview);
  return (
    <Card className="space-y-6 p-6 lg:p-8">
      <SectionHeader
        id="architecture-heading"
        eyebrow="Architecture"
        title="From transfer to decision in five steps"
        description="Each transfer is scored, checked against the shared registry and passed to the smart contract before any money moves."
      />
      <ol aria-labelledby="architecture-heading" className="flex flex-col xl:flex-row xl:items-stretch">
        {stages.map((stage, index) => (
          <StageCard key={stage.title} stage={stage} index={index} />
        ))}
        <OutcomeCard index={stages.length} />
      </ol>
    </Card>
  );
}
