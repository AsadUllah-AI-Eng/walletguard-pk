import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Text field. Focus is shown with the border (not an outline) so clicking into a field still
 * shows where typing goes, even though outlines are reserved for keyboard navigation.
 */
function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-input bg-card-solid/60 px-3 text-sm text-foreground shadow-xs transition-[color,border-color,box-shadow]",
        "placeholder:text-muted-foreground/70 focus:border-info focus:ring-2 focus:ring-info/25 focus:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-hold aria-invalid:focus:ring-hold/25",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
