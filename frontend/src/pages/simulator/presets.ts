import type { TransferFormValues } from "./transferValues";

export interface FixedPreset {
  id: "genuine" | "night";
  label: string;
  description: string;
  values: TransferFormValues;
}

/*
 * Amounts are PaySim units (the model's training data), not a currency.
 * Inputs only: the outcome shown is always what the model and the live chain return. The receiver
 * IDs are demo IDs in PaySim's "C<digits>" style; whether they are in the registry is looked up live.
 */
const GENUINE_PRESET: FixedPreset = {
  id: "genuine",
  label: "Typical genuine payment",
  description: "Daytime cash-out of 25,000 to a receiver with 40 earlier transfers.",
  values: { type: "CASH_OUT", amount: "25,000", hour: 14, receiverId: "C1188530524", receiverHistory: "40" },
};

export const FIXED_PRESETS: readonly FixedPreset[] = [
  GENUINE_PRESET,
  {
    id: "night",
    label: "Large night-time transfer",
    description: "1,500,000 transfer at 03:00 to a receiver with no earlier transfers.",
    values: { type: "TRANSFER", amount: "1,500,000", hour: 3, receiverId: "C1910355487", receiverHistory: "0" },
  },
];

/** The flagged-account preset: ordinary inputs, so the registry hit is what the rules react to. */
export function flaggedPresetValues(receiverId: string): TransferFormValues {
  return { type: "TRANSFER", amount: "180,000", hour: 14, receiverId, receiverHistory: "3" };
}

export const INITIAL_VALUES: TransferFormValues = GENUINE_PRESET.values;
