import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { useBlocksPage } from "@/api/queries";
import type { BlockOut } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { formatCount, formatTimestamp, shortenHash } from "@/lib/format";
import { countRecordTypes, RECORD_SHORT_LABEL } from "@/lib/records";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;

/** Every block, newest first, one page at a time. A row opens the block in the drawer. */
export function BlockTable({ onSelect }: { onSelect: (block: BlockOut) => void }) {
  const [page, setPage] = useState(0);
  const query = useBlocksPage(page * PAGE_SIZE, PAGE_SIZE);

  if (query.isPending) return <LoadingSkeleton variant="panel" count={6} label="Loading blocks" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isFetching} />;

  const { total, blocks } = query.data;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The chain can shrink (reset) while a later page is open.
  const current = Math.min(page, pages - 1);
  const first = blocks[0]?.index;
  const last = blocks[blocks.length - 1]?.index;

  function openOnKey(event: KeyboardEvent<HTMLTableRowElement>, block: BlockOut): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(block);
    }
  }

  return (
    <div className="space-y-3">
      <div className={cn("relative overflow-x-auto transition-opacity", query.isPlaceholderData && "opacity-60")}>
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Blocks of the live chain, newest first. Select a row to see its records.</caption>
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              {["Index", "Time", "Validator", "Records", "Hash"].map((column) => (
                <th key={column} scope="col" className="border-b border-border px-3 py-2.5 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks.map((block) => (
              <tr
                key={block.index}
                tabIndex={0}
                onClick={() => onSelect(block)}
                onKeyDown={(event) => openOnKey(event, block)}
                aria-label={`Block ${block.index}, open details`}
                className="cursor-pointer transition-colors hover:bg-accent/60 focus-visible:bg-accent/60"
              >
                <td className="border-b border-border px-3 py-2.5 font-mono font-semibold text-foreground">#{block.index}</td>
                <td className="border-b border-border px-3 py-2.5 whitespace-nowrap text-muted-foreground">{formatTimestamp(block.timestamp)}</td>
                <td className="border-b border-border px-3 py-2.5 text-foreground/90">{block.validator}</td>
                <td className="border-b border-border px-3 py-2.5">
                  <span className="flex flex-wrap gap-1">
                    {countRecordTypes(block.records).map(([type, count]) => (
                      <span key={type} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {RECORD_SHORT_LABEL[type] ?? type} <span className="font-mono text-foreground">{formatCount(count)}</span>
                      </span>
                    ))}
                  </span>
                </td>
                <td className="border-b border-border px-3 py-2.5 font-mono text-[13px] text-foreground/90" title={block.hash}>
                  {shortenHash(block.hash, 10, 6)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <p aria-live="polite">
          {first !== undefined && last !== undefined
            ? `Blocks #${first}–#${last} of ${formatCount(total)} · page ${current + 1} of ${pages}`
            : `${formatCount(total)} blocks`}
        </p>
        <nav aria-label="Block pages" className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Newest blocks" disabled={current === 0} onClick={() => setPage(0)}>
            <ChevronsLeft aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Newer blocks" disabled={current === 0} onClick={() => setPage(current - 1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Older blocks" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Oldest blocks" disabled={current >= pages - 1} onClick={() => setPage(pages - 1)}>
            <ChevronsRight aria-hidden="true" />
          </Button>
        </nav>
      </div>
    </div>
  );
}
