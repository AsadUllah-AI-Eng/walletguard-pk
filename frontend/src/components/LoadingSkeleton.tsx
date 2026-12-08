import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  /** `cards`: a row of KPI-sized cards; `panel`: one tall card; `lines`: text lines. */
  variant?: "cards" | "panel" | "lines";
  count?: number;
  label?: string;
  className?: string;
}

export function LoadingSkeleton({ variant = "lines", count = 3, label = "Loading", className }: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, index) => index);
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}…</span>
      {variant === "cards" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((index) => (
            <Card key={index} className="space-y-4 p-5">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      )}
      {variant === "panel" && (
        <Card className="space-y-4 p-6">
          <Skeleton className="h-5 w-48" />
          {items.map((index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </Card>
      )}
      {variant === "lines" && (
        <div className="space-y-2">
          {items.map((index) => (
            <Skeleton key={index} className={cn("h-3", index === count - 1 ? "w-1/2" : "w-full")} />
          ))}
        </div>
      )}
    </div>
  );
}
