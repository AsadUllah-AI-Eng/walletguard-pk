import { ShieldAlert, ShieldOff } from "lucide-react";

import { cn } from "@/lib/utils";

/** Whether an account hash is currently in the shared fraud registry. Icon + words, not colour alone. */
export function RegistryBadge({ inRegistry, className }: { inRegistry: boolean; className?: string }) {
  const Icon = inRegistry ? ShieldAlert : ShieldOff;
  return (
    <span
      data-in-registry={inRegistry}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        inRegistry ? "border-hold/35 bg-hold-soft text-hold" : "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {inRegistry ? "In registry" : "Not in registry"}
    </span>
  );
}
