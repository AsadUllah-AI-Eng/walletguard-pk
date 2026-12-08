import { AlertTriangle, RotateCw } from "lucide-react";

import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

function describe(error: unknown): string {
  if (error instanceof ApiError) return error.status ? `${error.message} (HTTP ${error.status})` : error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export function ErrorState({ title = "Could not load this data", error, onRetry, retrying = false, className }: ErrorStateProps) {
  return (
    <Card role="alert" className={cn("flex flex-col items-center gap-4 border-hold/30 px-6 py-10 text-center", className)}>
      <div className="grid size-12 place-items-center rounded-2xl bg-hold-soft text-hold">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </div>
      <div className="max-w-md space-y-1.5">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{describe(error)}</p>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} disabled={retrying}>
          <RotateCw className={cn(retrying && "animate-spin")} aria-hidden="true" />
          {retrying ? "Retrying…" : "Try again"}
        </Button>
      )}
    </Card>
  );
}
