import { Blocks, Fingerprint, Link2, Link2Off, ShieldAlert } from "lucide-react";

import { useChainSummary } from "@/api/queries";
import { ErrorState } from "@/components/ErrorState";
import { HashText } from "@/components/HashText";
import { KpiCard } from "@/components/KpiCard";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { Card } from "@/components/ui/card";
import { formatCount, formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ChainSummaryCards() {
  const summary = useChainSummary();
  if (summary.isPending) return <LoadingSkeleton variant="cards" count={4} label="Loading chain summary" />;
  if (summary.isError) {
    return <ErrorState title="Could not read the chain" error={summary.error} onRetry={() => void summary.refetch()} retrying={summary.isFetching} />;
  }
  const data = summary.data;
  const ValidIcon = data.valid ? Link2 : Link2Off;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label="Blocks" value={data.blocks} format={formatCount} icon={Blocks} caption="Including the genesis block" />
      <KpiCard
        label="Flagged accounts"
        value={data.flagged_accounts}
        format={formatCount}
        icon={ShieldAlert}
        tone="hold"
        caption="Salted hashes currently in the registry"
      />
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-xl bg-info-soft text-info">
            <Fingerprint className="size-[18px]" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-medium text-muted-foreground">Last block hash</h3>
        </div>
        <HashText value={data.last_hash} label="Last block hash" head={10} tail={6} />
        <p className="text-xs text-muted-foreground">
          Block <span className="font-mono text-foreground/80">#{data.last_block_index}</span> by {data.last_validator} ·{" "}
          {formatTimestamp(data.last_timestamp)}
        </p>
      </Card>
      <Card className={cn("flex flex-col gap-4 p-5", data.valid ? "border-safe/30" : "border-hold/40")}>
        <div className="flex items-center gap-3">
          <div className={cn("grid size-9 place-items-center rounded-xl", data.valid ? "bg-safe-soft text-safe" : "bg-hold-soft text-hold")}>
            <ValidIcon className="size-[18px]" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-medium text-muted-foreground">Validity</h3>
        </div>
        <p className={cn("text-2xl font-semibold", data.valid ? "text-safe" : "text-hold")}>{data.valid ? "Valid" : "Invalid"}</p>
        <p className="text-xs text-muted-foreground">{data.message}</p>
      </Card>
    </div>
  );
}
