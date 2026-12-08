import { useSyncExternalStore } from "react";

/**
 * Receiver IDs this browser tab has seen flagged on the live chain (flagged here, or scored while
 * in the registry). The chain itself stores only salted hashes, so the raw ID is known only to the
 * person who typed it; it is kept in memory for this tab and never written anywhere.
 *
 * The "Payment to a flagged account" preset re-checks each ID against the live chain before use,
 * so a delisted or reset receiver is never presented as flagged.
 */
let receivers: readonly string[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/** Most recent first, without duplicates. */
export function rememberFlaggedReceiver(receiverId: string): void {
  receivers = [receiverId, ...receivers.filter((id) => id !== receiverId)];
  emit();
}

export function forgetFlaggedReceiver(receiverId: string): void {
  if (!receivers.includes(receiverId)) return;
  receivers = receivers.filter((id) => id !== receiverId);
  emit();
}

export function getFlaggedReceivers(): readonly string[] {
  return receivers;
}

export function useFlaggedReceivers(): readonly string[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => receivers,
    () => receivers,
  );
}
