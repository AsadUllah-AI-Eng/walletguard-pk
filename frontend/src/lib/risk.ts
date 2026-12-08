import type { Reason } from "@/api/types";

export type RiskZone = "safe" | "review" | "hold";

/**
 * Zone of a risk score. Strict `>` on both bounds, the same as the smart contract
 * (CLAUDE.md section 2): a score of exactly 0.8 is not held by the model condition.
 */
export function riskZone(risk: number, reviewFrom: number, holdFrom: number): RiskZone {
  if (risk > holdFrom) return "hold";
  if (risk > reviewFrom) return "review";
  return "safe";
}

export const ZONE_LABEL: Record<RiskZone, string> = {
  safe: "Low risk",
  review: "Review zone",
  hold: "High risk",
};

export const REASON_LABEL: Record<Reason, string> = {
  high_model_risk: "High model risk",
  receiver_in_registry: "Receiver in registry",
  passed_checks: "Passed checks",
};
