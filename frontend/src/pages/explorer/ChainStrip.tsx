import { ArrowRight, ChevronLeft, ChevronRight, Link2Off } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { useLatestBlocks } from "@/api/queries";
import type { BlockOut } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { HashText } from "@/components/HashText";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import { countRecordTypes, RECORD_SHORT_LABEL } from "@/lib/records";
import { cn } from "@/lib/utils";

import { fittedCardWidth, MIN_CARD_WIDTH_PX } from "./stripLayout";

const STRIP_BLOCKS = 8;
// Sub-pixel layout can leave scrollLeft a fraction short of either end.
const EDGE_TOLERANCE_PX = 2;

function Connector({ linked }: { linked: boolean }) {
  return (
    <div className="flex w-12 shrink-0 flex-col items-center justify-center gap-1" aria-hidden="true">
      {linked ? <ArrowRight className="size-4 text-safe" /> : <Link2Off className="size-4 text-hold" />}
      <span className={cn("h-px w-8", linked ? "bg-safe/60" : "bg-hold/60")} />
    </div>
  );
}

function StripCard({ block, width, onSelect }: { block: BlockOut; width: number; onSelect: (block: BlockOut) => void }) {
  return (
    <div
      data-strip-card=""
      style={{ width }}
      className="shrink-0 snap-start space-y-3 rounded-2xl border border-border bg-card-solid/60 p-4 text-left transition-colors hover:border-info/40"
    >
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

/** Distance from one card to the next, so a button press moves exactly one block. */
function cardStep(scroller: HTMLElement): number {
  const [first, second] = scroller.querySelectorAll<HTMLElement>("[data-strip-card]");
  return first && second ? second.offsetLeft - first.offsetLeft : scroller.clientWidth;
}

/**
 * The latest blocks, oldest on the left. Each arrow is drawn green only if the right block's
 * previous_hash really equals the left block's hash, so the link shown is the link checked.
 * Only this strip scrolls sideways; the page never does.
 */
export function ChainStrip({ onSelect }: { onSelect: (block: BlockOut) => void }) {
  const latest = useLatestBlocks(STRIP_BLOCKS);
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });
  const [cardWidth, setCardWidth] = useState(MIN_CARD_WIDTH_PX);
  const blockCount = latest.data?.blocks.length ?? 0;

  const updateEdges = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setEdges({ atStart: element.scrollLeft <= EDGE_TOLERANCE_PX, atEnd: element.scrollLeft >= max - EDGE_TOLERANCE_PX });
  }, []);

  // Re-fit the cards whenever the strip's visible width changes (window resize, sidebar toggle).
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const fit = (): void => setCardWidth(fittedCardWidth(element.clientWidth, blockCount));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [blockCount]);

  // Before paint: show the newest block, fully, at the right edge.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    element.scrollLeft = element.scrollWidth;
    updateEdges();
  }, [latest.data, cardWidth, updateEdges]);

  function scrollByCards(direction: -1 | 1): void {
    const element = scroller.current;
    if (element) element.scrollBy({ left: direction * cardStep(element), behavior: "smooth" });
  }

  if (latest.isPending) return <LoadingSkeleton variant="lines" count={3} label="Loading latest blocks" />;
  if (latest.isError) return <ErrorState error={latest.error} onRetry={() => void latest.refetch()} retrying={latest.isFetching} />;
  const blocks = [...latest.data.blocks].reverse();

  return (
    <Card className="min-w-0 space-y-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {/* The strip holds more blocks than fit on narrow screens, so say how to reach the rest. */}
          Blocks #{blocks[0]?.index}–#{blocks[blocks.length - 1]?.index}, oldest on the left
          {edges.atStart ? "" : " · scroll or use the arrows for older blocks"}
        </p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" className="size-8" aria-label="Scroll to older blocks" disabled={edges.atStart} onClick={() => scrollByCards(-1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Scroll to newer blocks" disabled={edges.atEnd} onClick={() => scrollByCards(1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div
        ref={scroller}
        onScroll={updateEdges}
        data-testid="chain-strip-scroller"
        className="relative snap-x snap-proximity overflow-x-auto overscroll-x-contain pb-2"
      >
        <ol className="flex w-max items-stretch" aria-label={`Latest ${blocks.length} blocks, oldest first`}>
          {blocks.map((block, index) => {
            const previous = blocks[index - 1];
            return (
              <li key={block.index} className="flex items-stretch">
                {previous && <Connector linked={block.previous_hash === previous.hash} />}
                <StripCard block={block} width={cardWidth} onSelect={onSelect} />
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
