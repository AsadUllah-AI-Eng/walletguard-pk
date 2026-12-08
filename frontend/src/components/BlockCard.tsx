import { Boxes, Clock, ShieldCheck } from "lucide-react";

import type { BlockOut } from "@/api/types";
import { Card } from "@/components/ui/card";
import { formatCount, formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

import { HashText } from "./HashText";

const RECORD_LABEL: Record<string, string> = {
  GENESIS: "Genesis",
  FLAGGED_ACCOUNT: "Flagged accounts",
  HOLD_ALERT: "Hold alerts",
  DELISTED: "Delisted",
};

function countRecordTypes(records: BlockOut["records"]): [string, number][] {
  const counts = new Map<string, number>();
  for (const record of records) {
    const type = typeof record.type === "string" ? record.type : "UNKNOWN";
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts.entries()];
}

interface BlockCardProps {
  block: BlockOut;
  className?: string;
}

export function BlockCard({ block, className }: BlockCardProps) {
  const recordTypes = countRecordTypes(block.records);
  return (
    <Card className={cn("space-y-4 p-5", className)} aria-label={`Block ${block.index}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-info-soft text-info">
            <Boxes className="size-[18px]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Block <span className="font-mono">#{block.index}</span>
            </p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <ShieldCheck className="size-3" aria-hidden="true" />
              Validator <span className="font-medium text-foreground/80">{block.validator}</span>
            </p>
          </div>
        </div>
        <span className="rounded-full border border-border px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
          {formatCount(block.record_count)} {block.record_count === 1 ? "record" : "records"}
        </span>
      </div>

      <dl className="grid gap-2 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Hash</dt>
          <dd className="min-w-0">
            <HashText value={block.hash} label="Block hash" />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Previous hash</dt>
          <dd className="min-w-0">
            <HashText value={block.previous_hash} label="Previous block hash" />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3" aria-hidden="true" />
            Written
          </dt>
          <dd className="font-mono text-foreground/80">{formatTimestamp(block.timestamp)}</dd>
        </div>
      </dl>

      {recordTypes.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Records in this block">
          {recordTypes.map(([type, count]) => (
            <li key={type} className="rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground">
              {RECORD_LABEL[type] ?? type} <span className="font-mono text-foreground">{formatCount(count)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
