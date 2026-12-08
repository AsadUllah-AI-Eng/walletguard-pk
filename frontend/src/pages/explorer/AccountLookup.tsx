import { CircleSlash, Flag, Search, ShieldCheck, Siren } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useAccountTrail } from "@/api/queries";
import type { AccountEvent } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { HashText } from "@/components/HashText";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { RegistryBadge } from "@/components/RegistryBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

const EVENT_STYLE: Record<string, { icon: typeof Flag; tone: string; title: string }> = {
  FLAGGED_ACCOUNT: { icon: Flag, tone: "bg-hold-soft text-hold", title: "Flagged as confirmed fraud" },
  DELISTED: { icon: ShieldCheck, tone: "bg-safe-soft text-safe", title: "Delisted" },
};
const FALLBACK_STYLE = { icon: Siren, tone: "bg-info-soft text-info", title: "Record" };

function eventDetail(event: AccountEvent): string {
  const { record } = event;
  const parts = Object.entries(record)
    .filter(([key]) => key !== "type" && key !== "account_hash")
    .map(([key, value]) => `${key}: ${String(value)}`);
  return parts.join(" · ");
}

/** Status and full audit trail of one receiver, by raw ID (hashed by the server) or by hash. */
export function AccountLookup() {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const trail = useAccountTrail(query);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setQuery(text.trim());
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-64 flex-1 space-y-2">
          <Label htmlFor="account-query">Receiver ID or account hash</Label>
          <Input
            id="account-query"
            className="font-mono"
            spellCheck={false}
            autoComplete="off"
            placeholder="C1910355487 or a 64-character hash"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={!text.trim()}>
          <Search aria-hidden="true" />
          Look up
        </Button>
      </form>

      {query && trail.isPending && <LoadingSkeleton variant="lines" count={3} label="Looking up account" />}
      {trail.isError && <ErrorState title="Lookup failed" error={trail.error} onRetry={() => void trail.refetch()} retrying={trail.isFetching} />}
      {trail.data && (
        <div className="space-y-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="text-muted-foreground">Account hash</span>
              <HashText value={trail.data.account_hash} label="Account hash" />
            </div>
            <RegistryBadge inRegistry={trail.data.in_registry} />
          </div>
          {trail.data.history.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleSlash className="size-4" aria-hidden="true" />
              No record on the chain mentions this account.
            </p>
          ) : (
            <ol className="relative space-y-4 border-l border-border pl-6" aria-label="Audit trail, oldest first">
              {trail.data.history.map((event, index) => {
                const type = typeof event.record.type === "string" ? event.record.type : "";
                const style = EVENT_STYLE[type] ?? FALLBACK_STYLE;
                const Icon = style.icon;
                return (
                  <li key={`${event.block_index}-${index}`} className="relative">
                    <span className={cn("absolute top-0 -left-[37px] grid size-6 place-items-center rounded-full ring-4 ring-background", style.tone)}>
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <p className="text-sm font-medium text-foreground">
                      {style.title} <span className="font-mono text-xs text-muted-foreground">({type})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Block <span className="font-mono text-foreground/80">#{event.block_index}</span> · {event.validator} ·{" "}
                      {formatTimestamp(event.timestamp)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">{eventDetail(event)}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
