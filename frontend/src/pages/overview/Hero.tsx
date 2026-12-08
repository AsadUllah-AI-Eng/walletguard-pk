import { motion } from "framer-motion";
import { ArrowRight, Link2, Link2Off } from "lucide-react";
import { Link } from "react-router";

import { useLatestBlocks } from "@/api/queries";
import type { ChainSummary } from "@/api/types";
import { BlockCard } from "@/components/BlockCard";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

function LatestBlock() {
  const latest = useLatestBlocks(1);
  if (latest.isPending) return <LoadingSkeleton variant="panel" count={2} label="Loading latest block" />;
  if (latest.isError) {
    return <ErrorState title="Latest block unavailable" error={latest.error} onRetry={() => void latest.refetch()} retrying={latest.isFetching} />;
  }
  const block = latest.data.blocks[0];
  return block ? <BlockCard block={block} className="bg-card-solid/60" /> : null;
}

export function Hero({ liveChain }: { liveChain: ChainSummary }) {
  return (
    <Card className="relative overflow-hidden p-8 lg:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-info/10 blur-3xl"
      />
      <div className="relative grid items-center gap-10 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="space-y-6"
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-info" aria-hidden="true" />
            MSc research demo · MGT16503
          </p>
          <h2 className="max-w-2xl text-4xl leading-[1.1] font-semibold tracking-tight text-balance text-foreground lg:text-[2.75rem]">
            Stop fraudulent wallet transfers{" "}
            <span className="bg-gradient-to-r from-info to-safe bg-clip-text text-transparent">before the money leaves</span>
          </h2>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            A Random Forest risk score, a shared blockchain fraud registry and a smart-contract payment hold,
            working together on mobile-wallet transfers in Pakistan.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/simulator">
                Score a transfer
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/explorer">Explore the registry</Link>
            </Button>
          </div>
        </motion.div>

        <motion.section
          aria-labelledby="live-registry-heading"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="live-registry-heading" className="text-sm font-semibold text-foreground">
              Shared fraud registry, live
            </h3>
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-medium",
                liveChain.valid ? "text-safe" : "text-hold",
              )}
            >
              {liveChain.valid ? <Link2 className="size-3.5" aria-hidden="true" /> : <Link2Off className="size-3.5" aria-hidden="true" />}
              {liveChain.message}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-background/40 px-4 py-3">
              <dt className="text-xs text-muted-foreground">Blocks</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">{formatCount(liveChain.blocks)}</dd>
            </div>
            <div className="rounded-xl border border-border bg-background/40 px-4 py-3">
              <dt className="text-xs text-muted-foreground">Flagged accounts (hashed)</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">{formatCount(liveChain.flagged_accounts)}</dd>
            </div>
          </dl>
          <LatestBlock />
        </motion.section>
      </div>
    </Card>
  );
}
