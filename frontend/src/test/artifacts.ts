// The real exported artifacts, so component tests check the UI against the research results
// (CLAUDE.md section 4) rather than against hand-made numbers.
import metricsRaw from "../../../artifacts/metrics.json?raw";
import simulationRaw from "../../../artifacts/simulation.json?raw";

import type { MetricsResponse, ReplayResponse, SetupOutcome } from "@/api/types";

export const METRICS = JSON.parse(metricsRaw) as MetricsResponse;

interface SimulationFile extends Omit<ReplayResponse, "hours" | "setups"> {
  setups: Record<string, SetupOutcome>;
}

const simulation = JSON.parse(simulationRaw) as SimulationFile;

/** Shaped like GET /api/replay (walletguard/api/system.py builds it from simulation.json). */
export const REPLAY: ReplayResponse = {
  risk_threshold: simulation.risk_threshold,
  registry_min_risk: simulation.registry_min_risk,
  hours: simulation.hourly.length,
  hourly: simulation.hourly,
  registry: simulation.registry,
  setups: {
    approved: simulation.setups.approved as SetupOutcome,
    refined: simulation.setups.refined as SetupOutcome,
  },
};
