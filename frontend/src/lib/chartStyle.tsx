import type { CSSProperties } from "react";

// Recessive axes, grid and tooltips that follow the theme through CSS variables.
export const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 } as const;
export const AXIS_LINE = { stroke: "var(--border)" } as const;
export const GRID_STROKE = "var(--border)";

export const TOOLTIP_CONTENT_STYLE: CSSProperties = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  color: "var(--popover-foreground)",
  fontSize: 12,
};
export const TOOLTIP_LABEL_STYLE: CSSProperties = { color: "var(--foreground)", fontWeight: 600 };
export const TOOLTIP_ITEM_STYLE: CSSProperties = { color: "var(--foreground)" };

export const LEGEND_STYLE: CSSProperties = { fontSize: 12 };

/** Legend text stays in the text ink; the swatch beside it carries the series colour. */
export function legendText(value: string) {
  return <span style={{ color: "var(--foreground)" }}>{value}</span>;
}

/**
 * A round axis top and evenly spaced ticks for counts or shares from 0 to `max`, about five
 * intervals, so the axis never ends on an odd raw maximum such as 10,984.
 */
export function niceTicks(max: number, intervals = 5): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= raw) ?? 10) * magnitude;
  const top = Math.ceil(max / step - 1e-9) * step;
  // Rounded to strip floating-point noise such as 0.30000000000000004.
  return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => Number((index * step).toPrecision(12)));
}
