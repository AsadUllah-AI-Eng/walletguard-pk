import { ToggleGroup } from "radix-ui";

import { cn } from "@/lib/utils";

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  /** Accessible name of the group, e.g. "Transfer type". */
  label: string;
  id?: string;
  className?: string;
}

/** One-of-n choice drawn as joined buttons; always has exactly one value selected. */
function SegmentedControl<T extends string>({ value, onValueChange, options, label, id, className }: SegmentedControlProps<T>) {
  return (
    <ToggleGroup.Root
      id={id}
      type="single"
      value={value}
      // Radix sends "" when the active item is clicked again; keep the current value instead.
      onValueChange={(next) => {
        if (next) onValueChange(next as T);
      }}
      aria-label={label}
      className={cn("inline-flex rounded-xl border border-border bg-muted/60 p-1", className)}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className={cn(
            "h-8 rounded-lg px-3.5 font-mono text-xs font-medium tracking-wide text-muted-foreground transition-colors",
            "hover:text-foreground data-[state=on]:bg-card-solid data-[state=on]:text-foreground data-[state=on]:shadow-sm",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          )}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export { SegmentedControl, type SegmentedOption };
