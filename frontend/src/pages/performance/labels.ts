import type { Evaluation, FeatureSetKey, MetricsResponse, ModelKey } from "@/api/types";
import { formatDecimal } from "@/lib/format";

export const MODELS: readonly ModelKey[] = ["random_forest", "logistic_regression"];

export const MODEL_NAME: Record<ModelKey, string> = {
  random_forest: "Random Forest",
  logistic_regression: "Logistic Regression",
};

/** Chart series colours (identity, not status): the main model takes the first slot. */
export const MODEL_COLOR: Record<ModelKey, string> = {
  random_forest: "var(--chart-1)",
  logistic_regression: "var(--chart-2)",
};

/** The contract's hold threshold (CLAUDE.md section 2), the one the article reports. */
export const MAIN_THRESHOLD = 0.8;

/** Plain-English meaning of each model feature (CLAUDE.md section 1). */
export const FEATURE_MEANING: Record<string, { label: string; meaning: string }> = {
  is_transfer: { label: "Transfer type", meaning: "1 for a TRANSFER, 0 for a CASH_OUT." },
  log_amount: { label: "Amount", meaning: "How much money is sent, on a log scale." },
  hour_of_day: { label: "Hour of day", meaning: "The simulated hour (0–23) when the transfer happens." },
  log_receiver_history: {
    label: "Receiver history",
    meaning: "How many transfers the receiver has already received, on a log scale.",
  },
};

export const FEATURE_SET_INFO: Record<FeatureSetKey, { label: string; meaning: string }> = {
  main_without_receiver_history: {
    label: "Main without receiver history",
    meaning: "Transfer type, amount and hour only.",
  },
  main: { label: "Main (used by the app)", meaning: "Adds the receiver's transfer history. The model the article reports." },
  sender_balance: {
    label: "+ Sender balance",
    meaning: "Adds features built from the sender's balance before the transfer.",
  },
  leaky: {
    label: "+ All balance columns (leaky)",
    meaning: "Adds balances after the transfer and the receiver's balances, which give the label away in PaySim.",
  },
};

export const FEATURE_SET_ORDER: readonly FeatureSetKey[] = ["main_without_receiver_history", "main", "sender_balance", "leaky"];

export function featureLabel(feature: string): string {
  return FEATURE_MEANING[feature]?.label ?? feature;
}

export const formatMetric = (value: number) => formatDecimal(value, 4);

/** A model's evaluations sorted by threshold (the JSON keys them by "0.5" / "0.8"). */
export function evaluationsByThreshold(metrics: MetricsResponse, model: ModelKey): Evaluation[] {
  return Object.values(metrics.models[model]).sort((a, b) => a.threshold - b.threshold);
}

export function evaluationAt(metrics: MetricsResponse, model: ModelKey, threshold: number): Evaluation | undefined {
  return Object.values(metrics.models[model]).find((evaluation) => evaluation.threshold === threshold);
}
