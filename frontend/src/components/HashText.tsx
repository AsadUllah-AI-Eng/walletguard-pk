import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { shortenHash } from "@/lib/format";
import { cn } from "@/lib/utils";

interface HashTextProps {
  value: string;
  /** What the hash is, for screen readers and the copy button, e.g. "Block hash". */
  label?: string;
  head?: number;
  tail?: number;
  copyable?: boolean;
  className?: string;
}

type CopyState = "idle" | "copied" | "failed";
const FEEDBACK_MS = 1600;

export function HashText({ value, label = "Hash", head = 8, tail = 8, copyable = true, className }: HashTextProps) {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(() => setCopyState("idle"), FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    // `relative` keeps the absolutely positioned sr-only live region inside this element; without it,
    // a hash inside a horizontal scroller anchors that region to the page and widens the page.
    <span className={cn("relative inline-flex min-w-0 items-center gap-1", className)}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            aria-label={`${label}: ${value}`}
            className="cursor-default truncate rounded-md font-mono text-[0.8125rem] text-foreground/90 outline-none focus-visible:outline-2 focus-visible:outline-ring"
          >
            {shortenHash(value, head, tail)}
          </span>
        </TooltipTrigger>
        <TooltipContent className="font-mono break-all">{value}</TooltipContent>
      </Tooltip>
      {copyable && (
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={`Copy ${label.toLowerCase()}`}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copyState === "copied" ? <Check className="size-3.5 text-safe" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
        </button>
      )}
      {copyable && (
        <span className="sr-only" aria-live="polite">
          {copyState === "copied" ? `${label} copied` : copyState === "failed" ? "Copy failed" : ""}
        </span>
      )}
    </span>
  );
}
