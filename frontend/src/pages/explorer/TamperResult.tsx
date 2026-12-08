import { ArrowRight, CircleCheck, CircleX, ShieldCheck } from "lucide-react";

import type { TamperDemoResponse, ValidityOut } from "@/api/types";
import { HashText } from "@/components/HashText";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

function ValidityPill({ title, validity }: { title: string; validity: ValidityOut }) {
  const Icon = validity.valid ? CircleCheck : CircleX;
  return (
    <div
      data-testid={`validity-${title.toLowerCase()}`}
      className={cn("flex-1 rounded-2xl border p-4", validity.valid ? "border-safe/35 bg-safe-soft" : "border-hold/40 bg-hold-soft")}
    >
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      <p className={cn("mt-1 flex items-center gap-1.5 font-semibold", validity.valid ? "text-safe" : "text-hold")}>
        <Icon className="size-4" aria-hidden="true" />
        {validity.valid ? "Valid" : "Invalid"}
      </p>
      <p className="mt-1 text-xs text-foreground/80">{validity.message}</p>
    </div>
  );
}

function describeEdit(result: TamperDemoResponse): string {
  const type = typeof result.record_before.type === "string" ? result.record_before.type : "record";
  return result.action === "delete"
    ? `Deleted record ${result.record_index} (${type}) from block ${result.block_index}.`
    : `Changed record ${result.record_index} (${type}) in block ${result.block_index}.`;
}

/** Before/after of the tamper test, why validation failed, and proof the live chain is untouched. */
export function TamperResult({ result }: { result: TamperDemoResponse }) {
  const { evidence, live_chain: live } = result;
  const broken = result.broken_block_index;
  return (
    <div className="space-y-5" data-testid="tamper-result">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <ValidityPill title="Before" validity={result.before} />
        <ArrowRight className="mx-auto size-5 shrink-0 rotate-90 text-muted-foreground sm:rotate-0" aria-hidden="true" />
        <ValidityPill title="After" validity={result.after} />
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">
          {broken !== null ? `Block ${broken} breaks` : "The edit was not detected"}
        </h4>
        <p className="text-sm text-muted-foreground">{describeEdit(result)}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Record before</p>
            <pre className="overflow-auto rounded-xl border border-border bg-muted/60 p-3 font-mono text-[11px] leading-relaxed">
              {JSON.stringify(result.record_before, null, 2)}
            </pre>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Record after</p>
            <pre className="overflow-auto rounded-xl border border-border bg-muted/60 p-3 font-mono text-[11px] leading-relaxed">
              {result.record_after ? JSON.stringify(result.record_after, null, 2) : "(deleted)"}
            </pre>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Why validation fails</h4>
        <dl className="grid gap-2 rounded-2xl border border-border p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Stored hash of block {result.block_index}</dt>
            <dd><HashText value={evidence.stored_hash} label="Stored hash" /></dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <dt className="text-muted-foreground">Hash recomputed from the edited contents</dt>
            <dd><HashText value={evidence.recomputed_hash} label="Recomputed hash" /></dd>
          </div>
          <div className={cn("text-xs font-medium", evidence.stored_hash === evidence.recomputed_hash ? "text-safe" : "text-hold")}>
            {evidence.stored_hash === evidence.recomputed_hash ? "The hashes match." : "The hashes differ, so the block's contents no longer match its hash."}
          </div>
          {evidence.next_block_index !== null && evidence.next_block_previous_hash !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
              <dt className="text-muted-foreground">Block {evidence.next_block_index} still points to</dt>
              <dd><HashText value={evidence.next_block_previous_hash} label="Next block's previous hash" /></dd>
            </div>
          )}
        </dl>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Hiding the edit would mean re-hashing block {result.block_index} and every block after it. The other consortium
          members keep their own copies, so a rewritten chain would not match theirs.
        </p>
      </div>

      <p
        role="note"
        className={cn(
          "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed",
          live.valid ? "border-safe/35 bg-safe-soft text-foreground/90" : "border-hold/40 bg-hold-soft text-hold",
        )}
      >
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-safe" aria-hidden="true" />
        {live.valid
          ? `This test ran on a copy of the chain. The real chain is unchanged: still valid, ${formatCount(live.blocks)} blocks.`
          : `This test ran on a copy of the chain; it did not touch the real chain. Note: the real chain (${formatCount(live.blocks)} blocks) is itself currently invalid: ${live.message}`}
      </p>
    </div>
  );
}
