// en-US grouping (1,234) matches how the research article prints counts.
const LOCALE = "en-US";

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString(LOCALE);
}

export function formatDecimal(value: number, digits = 4): string {
  return value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** `ratio` is a share in [0, 1]; the result is a percentage string such as "82.5%". */
export function formatPercent(ratio: number, digits = 1): string {
  return `${(ratio * 100).toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

/** First and last characters of a hash, e.g. "e60ab30c…c31745d9". */
export function shortenHash(hash: string, head = 8, tail = 8): string {
  if (hash.length <= head + tail + 1) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(LOCALE, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
}
