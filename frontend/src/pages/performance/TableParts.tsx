import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function HeaderCell({ children, align = "right" }: { children: ReactNode; align?: "left" | "right" }) {
  return (
    <th
      scope="col"
      className={cn(
        "border-b border-border px-3 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground",
        align === "left" ? "text-left" : "text-right",
      )}
    >
      {children}
    </th>
  );
}

export function NumberCell({ children }: { children: ReactNode }) {
  return <td className="border-b border-border px-3 py-3 text-right font-mono whitespace-nowrap tabular-nums text-foreground">{children}</td>;
}
