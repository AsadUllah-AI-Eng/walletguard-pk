import type { components } from "./schema.gen";

type Schemas = components["schemas"];

// Generated from the backend's OpenAPI schema (`npm run gen:api`).
export type HealthResponse = Schemas["HealthResponse"];
export type ChainSummary = Schemas["ChainSummary"];
export type BlockOut = Schemas["BlockOut"];
export type BlocksPage = Schemas["BlocksPage"];
export type DecisionOut = Schemas["DecisionOut"];
export type Decision = DecisionOut["decision"];
export type Reason = DecisionOut["reason"];
export type SetupOutcome = Schemas["SetupOutcome"];
export type ScoreRequest = Schemas["ScoreRequest"];
export type ScoreResponse = Schemas["ScoreResponse"];
export type TransferType = ScoreRequest["type"];
export type HoldAlertRequest = Schemas["HoldAlertRequest"];
export type FlagRequest = Schemas["FlagRequest"];
export type DelistRequest = Schemas["DelistRequest"];
export type BlockWriteResponse = Schemas["BlockWriteResponse"];
export type RulesLabResponse = Schemas["RulesLabResponse"];
export type ValidationResponse = Schemas["ValidationResponse"];
export type TamperDemoRequest = Schemas["TamperDemoRequest"];
export type TamperDemoResponse = Schemas["TamperDemoResponse"];
export type ValidityOut = Schemas["ValidityOut"];
export type TamperAction = TamperDemoResponse["action"];
export type AccountTrail = Schemas["AccountTrail"];
export type AccountEvent = Schemas["AccountEvent"];

/*
 * GET /api/overview has no response_model in the backend, so OpenAPI only says "object".
 * These types are written by hand to match walletguard/services/overview.py (build_overview)
 * and the metrics.json / simulation.json fields it copies.
 */
export interface PeriodProfile {
  steps: [number, number];
  rows: number;
  fraud: number;
}

export interface TestPeriodProfile extends PeriodProfile {
  fraud_rate: number;
}

export interface ModelMetrics {
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  pr_auc: number;
  fraud_caught: number;
  genuine_held: number;
  transfers_flagged: number;
}

export type SetupKey = "model_only" | "registry_only" | "approved" | "refined";

export interface RegistryAfterSimulation {
  seed_blocks: number;
  seed_flagged_accounts: number;
  final_blocks: number;
  final_flagged_accounts: number;
  chain_valid: boolean;
  chain_message: string;
  replay_matches: boolean;
}

export interface OverviewResponse {
  dataset: {
    transfer_cash_out_rows: number;
    cut_step: number;
    train: PeriodProfile;
    test: TestPeriodProfile;
  };
  threshold: number;
  threshold_convention: string;
  models: {
    random_forest: ModelMetrics;
    logistic_regression: ModelMetrics;
  };
  contract: {
    risk_threshold: number;
    registry_min_risk: number;
    setups: Record<SetupKey, SetupOutcome>;
  };
  registry_after_simulation: RegistryAfterSimulation;
  live_chain: ChainSummary;
}

/*
 * GET /api/metrics, /api/curves, /api/feature-tiers and /api/replay pass the exported JSON through
 * without a response_model. These types are written by hand to match artifacts/metrics.json,
 * curves.json, feature_tiers.json and simulation.json (written by ml/train_export.py and ml/simulate.py).
 */
export type ModelKey = "random_forest" | "logistic_regression";

export interface ConfusionMatrix {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

/** One model scored at one threshold (notebook `evaluate()`: flagged when proba >= threshold). */
export interface Evaluation extends ModelMetrics {
  threshold: number;
  accuracy: number;
  confusion_matrix: ConfusionMatrix;
}

export interface FitCheckRow extends Evaluation {
  model: ModelKey;
  period: "train_period" | "test_period";
}

export interface StabilityRow extends Evaluation {
  model: ModelKey;
  half: "first_half" | "second_half";
  steps: [number, number];
  rows: number;
  fraud_share: number;
}

export interface SignatureGroup {
  transactions: number;
  whole_balance_moved: number;
  share: number;
}

export interface MetricsResponse {
  threshold_convention: string;
  features: string[];
  data_profile: {
    cut_step: number;
    transfer_cash_out_rows: number;
    train: PeriodProfile;
    test: TestPeriodProfile;
    simulator_signature: { genuine: SignatureGroup; fraud: SignatureGroup };
  };
  /** Keyed by threshold as a string: "0.5" and "0.8". */
  models: Record<ModelKey, Record<string, Evaluation>>;
  rf_feature_importance: Record<string, number>;
  fit_check: FitCheckRow[];
  stability_check: StabilityRow[];
}

export interface RocCurve {
  fpr: number[];
  tpr: number[];
  auc: number;
}

export interface PrCurve {
  recall: number[];
  precision: number[];
  average_precision: number;
}

export interface CurvesResponse {
  random_forest: { roc: RocCurve; pr: PrCurve };
  logistic_regression: { roc: RocCurve; pr: PrCurve };
  baseline_fraud_rate: number;
}

export type FeatureSetKey = "main_without_receiver_history" | "main" | "sender_balance" | "leaky";

export interface FeatureTierRow extends Evaluation {
  feature_set: FeatureSetKey;
  features: string[];
  model: ModelKey;
}

export interface FeatureTiersResponse {
  threshold: number;
  tiers: FeatureTierRow[];
}

export type ReplayRuleKey = "approved" | "refined";

export interface ReplayRuleHour {
  holds: number;
  fraud_caught: number;
  genuine_held: number;
}

/** One test-period hour of the notebook simulation; blocks and accounts are the chain after the hour. */
export interface ReplayHour {
  step: number;
  approved: ReplayRuleHour;
  refined: ReplayRuleHour;
  blocks: number;
  flagged_accounts: number;
}

export interface ReplayResponse {
  risk_threshold: number;
  registry_min_risk: number;
  hours: number;
  hourly: ReplayHour[];
  registry: RegistryAfterSimulation;
  /** The exported full-period totals, for checking the hourly sums. */
  setups: Record<ReplayRuleKey, SetupOutcome>;
}
