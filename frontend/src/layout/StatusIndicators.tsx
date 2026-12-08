import { Link2, Link2Off, LoaderCircle } from "lucide-react";

import { useChainSummary, useHealth } from "@/api/queries";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

type ApiState = "checking" | "online" | "degraded" | "offline";

const API_STATE: Record<ApiState, { label: string; dot: string }> = {
  checking: { label: "Checking API", dot: "bg-muted-foreground" },
  online: { label: "API online", dot: "bg-safe" },
  degraded: { label: "API degraded", dot: "bg-review" },
  offline: { label: "API offline", dot: "bg-hold" },
};

export function ApiStatus() {
  const health = useHealth();
  const state: ApiState = health.isPending
    ? "checking"
    : health.isError
      ? "offline"
      : health.data.status === "ok"
        ? "online"
        : "degraded";
  const { label, dot } = API_STATE[state];
  const detail = health.data
    ? `Model ${health.data.model_loaded ? "loaded" : "not loaded"} · chain ${health.data.chain_valid ? "valid" : "invalid"} · v${health.data.app_version}`
    : health.isError
      ? "No response from /api/health"
      : "Waiting for /api/health";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="status"
          className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground/90"
        >
          <span className="relative flex size-2.5" aria-hidden="true">
            {state === "online" && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-50", dot)} />}
            <span className={cn("relative size-2.5 rounded-full", dot)} />
          </span>
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  );
}

export function ChainStatusBadge() {
  const summary = useChainSummary();

  if (summary.isPending) {
    return (
      <span role="status" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-muted-foreground">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        Checking chain
      </span>
    );
  }
  if (summary.isError) {
    return (
      <span role="status" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-muted-foreground">
        <Link2Off className="size-3.5" aria-hidden="true" />
        Chain unavailable
      </span>
    );
  }

  const { valid, blocks, flagged_accounts: flagged, message } = summary.data;
  const Icon = valid ? Link2 : Link2Off;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="status"
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
            valid ? "border-safe/35 bg-safe-soft text-safe" : "border-hold/35 bg-hold-soft text-hold",
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {valid ? "Chain valid" : "Chain invalid"}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {message} · {formatCount(blocks)} blocks · {formatCount(flagged)} flagged accounts
      </TooltipContent>
    </Tooltip>
  );
}
