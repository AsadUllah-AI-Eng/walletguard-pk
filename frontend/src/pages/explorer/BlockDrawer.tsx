import type { BlockOut } from "@/api/types";
import { HashText } from "@/components/HashText";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { formatCount, formatTimestamp } from "@/lib/format";
import { countRecordTypes, RECORD_LABEL } from "@/lib/records";

interface BlockDrawerProps {
  block: BlockOut | null;
  onClose: () => void;
}

/** Every field of one block and its records as formatted JSON, exactly as stored. */
export function BlockDrawer({ block, onClose }: BlockDrawerProps) {
  return (
    <Sheet open={block !== null} onOpenChange={(open) => !open && onClose()}>
      {block && (
        <SheetContent
          title={`Block #${block.index}`}
          description={`Written by ${block.validator} · ${formatCount(block.record_count)} ${block.record_count === 1 ? "record" : "records"}`}
        >
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 text-sm">
            <dt className="text-muted-foreground">Index</dt>
            <dd className="font-mono">{block.index}</dd>
            <dt className="text-muted-foreground">Timestamp</dt>
            <dd>
              <span className="font-mono text-xs">{block.timestamp}</span>
              <span className="block text-xs text-muted-foreground">{formatTimestamp(block.timestamp)}</span>
            </dd>
            <dt className="text-muted-foreground">Validator</dt>
            <dd>{block.validator}</dd>
            <dt className="text-muted-foreground">Previous hash</dt>
            <dd className="min-w-0">
              <HashText value={block.previous_hash} label="Previous hash" head={20} tail={12} />
            </dd>
            <dt className="text-muted-foreground">Hash</dt>
            <dd className="min-w-0">
              <HashText value={block.hash} label="Block hash" head={20} tail={12} />
            </dd>
            <dt className="text-muted-foreground">Records</dt>
            <dd className="text-xs">
              {countRecordTypes(block.records)
                .map(([type, count]) => `${RECORD_LABEL[type] ?? type}: ${formatCount(count)}`)
                .join(" · ")}
            </dd>
          </dl>
          <h3 className="mt-6 mb-2 text-sm font-semibold text-foreground">Records (JSON)</h3>
          <pre className="max-h-[60vh] overflow-auto rounded-xl border border-border bg-muted/60 p-4 font-mono text-xs leading-relaxed text-foreground/90">
            {JSON.stringify(block.records, null, 2)}
          </pre>
        </SheetContent>
      )}
    </Sheet>
  );
}
