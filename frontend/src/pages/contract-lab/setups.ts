import type { RulesLabResponse, SetupKey, SetupOutcome } from "@/api/types";

export const SETUP_ORDER: readonly SetupKey[] = ["model_only", "registry_only", "approved", "refined"];

export const SETUP_NAME: Record<SetupKey, string> = {
  model_only: "Model only",
  registry_only: "Registry only",
  approved: "Approved rule",
  refined: "Refined rule",
};

/**
 * The condition part of a backend label, e.g. "Refined rule: risk > 0.8 OR (…)" → "risk > 0.8 OR (…)",
 * "Model only (risk > 0.8)" → "risk > 0.8". The table already shows the rule's name, so repeating it
 * is noise; an empty string means the label is only the name.
 */
export function ruleCondition(label: string, name: string): string {
  if (!label.startsWith(name)) return label;
  const rest = label.slice(name.length).trim();
  if (rest.startsWith(":")) return rest.slice(1).trim();
  if (rest.startsWith("(") && rest.endsWith(")")) return rest.slice(1, -1).trim();
  return rest;
}

// The research article's settings (CLAUDE.md section 2).
export const RESEARCH_RISK_THRESHOLD = 0.8;
export const RESEARCH_REGISTRY_MIN_RISK = 0.5;

export function isResearchSetting(riskThreshold: number, registryMinRisk: number): boolean {
  return riskThreshold === RESEARCH_RISK_THRESHOLD && registryMinRisk === RESEARCH_REGISTRY_MIN_RISK;
}

/** Counts the article reports for each set-up; every one must agree for a "matches" claim. */
export function matchesResearch(
  lab: Pick<RulesLabResponse, "setups">,
  research: Record<SetupKey, SetupOutcome>,
): boolean {
  return SETUP_ORDER.every((key) => {
    const live = lab.setups[key];
    const paper = research[key];
    return (
      live !== undefined &&
      live.transfers_held === paper.transfers_held &&
      live.fraud_caught === paper.fraud_caught &&
      live.genuine_held === paper.genuine_held
    );
  });
}

export interface RuleComparison {
  extraFraudCaught: number;
  extraGenuineHeld: number;
}

/** How a rule differs from the model alone: positive numbers are extra holds. */
export function compareWithModelOnly(lab: Pick<RulesLabResponse, "setups">, rule: "approved" | "refined"): RuleComparison | null {
  const model = lab.setups.model_only;
  const other = lab.setups[rule];
  if (!model || !other) return null;
  return {
    extraFraudCaught: other.fraud_caught - model.fraud_caught,
    extraGenuineHeld: other.genuine_held - model.genuine_held,
  };
}

/** Rounds slider output to its step, so 0.8 is sent as 0.8 and not 0.8000000000000002. */
export function roundToStep(value: number, step: number): number {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  return Number((Math.round(value / step) * step).toFixed(decimals));
}
