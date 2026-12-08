import { ArrowRight, Link2Off } from "lucide-react";
import { useEffect, useRef } from "react";

import { useLatestBlocks } from "@/api/queries";
import type { BlockOut } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { HashText } from "@/components/HashText";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { formatCount } from "@/lib/format";
import { countRecordTypes, RECORD_SHORT_LABEL } from "@/lib/records";
import { cn } from "@/lib/utils";

const STRIP_BLOCKS = 8;

function Connector({ linked }: { linked: boolean }) {
  return (
    <div className="flex shrink-0 flex-col items-center justify-center gap-1 px-1" aria-hidden="true">
      {linked ? <ArrowRight className="size-4 text-safe" /> : <Link2Off className="size-4 text-hold" />}
      <span className={cn("h-px w-8", linked ? "bg-safe/60" : "bg-hold/60")} />
    </div>
  );
}

function StripCard({ block, onSelect }: { block: BlockOut; onSelect: (block: BlockOut) => void }) {
  return (
    <div className="w-60 shrink-0 space-y-3 rounded-2xl border border-border bg-card p-4 text-left shadow-card transition-colors hover:border-info/40">
      <button
        type="button"
        onClick={() => onSelect(block)}
        className="flex w-full items-baseline justify-between gap-2 rounded-lg text-left"
        aria-label={`Open block ${block.index}`}
      >
        <span className="font-mono text-base font-semibold text-foreground">#{block.index}</span>
        <span className="truncate text-xs text-muted-foreground">{block.validator}</span>
      </button>
      <ul className="flex flex-wrap gap-1" aria-label="Records">
        {countRecordTypes(block.records).map(([type, count]) => (
          <li key={type} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
            {RECORD_SHORT_LABEL[type] ?? type} <span className="font-mono text-foreground">{formatCount(count)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 text-[11px]">
        <div>
          <dt className="text-muted-foreground">previous hash</dt>
          <dd>
            <HashText value={block.previous_hash} label={`Block ${block.index} previous hash`} head={6} tail={4} copyable={false} />
          </dd>
        </div>
        <div aria-hidden="true" className="text-muted-foreground">
          ↓
        </div>
        <div>
          <dt className="text-muted-foreground">hash</dt>
          <dd>
            <HashText value={block.hash} label={`Block ${block.index} hash`} head={6} tail={4} copyable={false} />
          </dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * The latest blocks, oldest on the left. Each arrow is drawn green only if the right block's
 * previous_hash really equals the left block's hash, so the link shown is the link checked.
 */
export function ChainStrip({ onSelect }: { onSelect: (block: BlockOut) => void }) {
  const latest = useLatestBlocks(STRIP_BLOCKS);
  const scroller = useRef<HTMLDivElement>(null);

  // Oldest is on the left, but the newest block is what changes; keep it in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollLeft = element.scrollWidth;
  }, [latest.data]);

  if (latest.isPending) return <LoadingSkeleton variant="lines" count={3} label="Loading latest blocks" />;
  if (latest.isError) return <ErrorState error={latest.error} onRetry={() => void latest.refetch()} retrying={latest.isFetching} />;
  const blocks = [...latest.data.blocks].reverse();
  return (
    <div ref={scroller} className="overflow-x-auto pb-2">
      <ol className="flex items-stretch" aria-label={`Latest ${blocks.length} blocks, oldest first`}>
        {blocks.map((block, index) => {
          const previous = blocks[index - 1];
          return (
            <li key={block.index} className="flex items-stretch">
              {previous && <Connector linked={block.previous_hash === previous.hash} />}
              <StripCard block={block} onSelect={onSelect} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
