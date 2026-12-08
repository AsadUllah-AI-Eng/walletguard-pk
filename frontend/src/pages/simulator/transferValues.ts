import type { FieldErrors } from "@/api/client";
import type { ScoreRequest, TransferType } from "@/api/types";

/** What the form holds while the user edits; strings where the user types free text. */
export interface TransferFormValues {
  type: TransferType;
  /** PaySim amount units. Digits with optional grouping commas and up to two decimals, e.g. "1,500,000.50". */
  amount: string;
  hour: number;
  receiverId: string;
  receiverHistory: string;
}

/** Field keys are the API's field names, so client and server errors land on the same field. */
export type TransferField = keyof ScoreRequest;

// Same bounds as backend/walletguard/api/schemas.py (ScoreRequest).
export const MAX_RECEIVER_ID_LENGTH = 128;
export const MAX_RECEIVER_HISTORY = 1_000_000_000;

// Plain number grouping (1,500,000), the same as the rest of the app; PaySim amounts have no currency.
const GROUPING = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0, useGrouping: true });

/**
 * Keep only what an amount can contain and regroup the whole part with commas
 * (e.g. 1,500,000.5). Runs on every keystroke, so it never rejects input; validation does that.
 */
export function formatAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  const whole = (dot === -1 ? cleaned : cleaned.slice(0, dot)).replace(/^0+(?=\d)/, "");
  const fraction = dot === -1 ? null : cleaned.slice(dot + 1).replace(/\./g, "").slice(0, 2);
  const groupedWhole = whole ? GROUPING.format(Number(whole)) : fraction !== null ? "0" : "";
  return fraction === null ? groupedWhole : `${groupedWhole}.${fraction}`;
}

export function parseAmount(formatted: string): number {
  const plain = formatted.replace(/,/g, "").trim();
  return plain === "" ? Number.NaN : Number(plain);
}

export interface TransferValidation {
  errors: Partial<Record<TransferField, string>>;
  /** The request to send, or null while any field is invalid. */
  request: ScoreRequest | null;
}

export function validateTransfer(values: TransferFormValues): TransferValidation {
  const errors: Partial<Record<TransferField, string>> = {};

  const amount = parseAmount(values.amount);
  if (!Number.isFinite(amount)) errors.amount = "Enter an amount.";
  else if (amount <= 0) errors.amount = "The amount must be greater than 0.";

  if (!Number.isInteger(values.hour) || values.hour < 0 || values.hour > 23) {
    errors.hour = "The hour must be a whole number from 0 to 23.";
  }

  const receiverId = values.receiverId.trim();
  if (!receiverId) errors.receiver_id = "Enter the receiver's account ID.";
  else if (receiverId.length > MAX_RECEIVER_ID_LENGTH) {
    errors.receiver_id = `Use at most ${MAX_RECEIVER_ID_LENGTH} characters.`;
  }

  const historyText = values.receiverHistory.trim();
  const history = Number(historyText);
  if (historyText === "") errors.receiver_history = "Enter how many transfers the receiver had before (0 or more).";
  else if (!/^\d+$/.test(historyText) || !Number.isSafeInteger(history)) {
    errors.receiver_history = "Use a whole number, 0 or more.";
  } else if (history > MAX_RECEIVER_HISTORY) {
    errors.receiver_history = `Use at most ${MAX_RECEIVER_HISTORY.toLocaleString("en-US")}.`;
  }

  if (Object.keys(errors).length > 0) return { errors, request: null };
  return {
    errors,
    request: { type: values.type, amount, hour: values.hour, receiver_id: receiverId, receiver_history: history },
  };
}

/** Server errors keyed by API field name, narrowed to this form's fields. */
export function transferFieldErrors(fieldErrors: FieldErrors): Partial<Record<TransferField, string>> {
  const fields: TransferField[] = ["type", "amount", "hour", "receiver_id", "receiver_history"];
  return Object.fromEntries(fields.filter((field) => field in fieldErrors).map((field) => [field, fieldErrors[field]]));
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}
