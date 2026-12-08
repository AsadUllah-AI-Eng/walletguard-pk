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
