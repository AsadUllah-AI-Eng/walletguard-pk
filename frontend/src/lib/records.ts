import type { BlockOut } from "@/api/types";

export const RECORD_LABEL: Record<string, string> = {
  GENESIS: "Genesis",
  FLAGGED_ACCOUNT: "Flagged accounts",
  HOLD_ALERT: "Hold alerts",
  DELISTED: "Delisted",
};

/** Short names for tight spaces such as table cells and the chain strip. */
export const RECORD_SHORT_LABEL: Record<string, string> = {
  GENESIS: "Genesis",
  FLAGGED_ACCOUNT: "Flag",
  HOLD_ALERT: "Hold",
  DELISTED: "Delist",
};

export function recordType(record: BlockOut["records"][number]): string {
  return typeof record.type === "string" ? record.type : "UNKNOWN";
}

/** Record types in the block with their counts, in order of first appearance. */
export function countRecordTypes(records: BlockOut["records"]): [string, number][] {
  const counts = new Map<string, number>();
  for (const record of records) {
    const type = recordType(record);
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts.entries()];
}
