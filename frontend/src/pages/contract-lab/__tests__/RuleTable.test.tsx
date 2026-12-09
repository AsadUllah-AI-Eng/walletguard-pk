import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { RulesLabResponse, SetupKey, SetupOutcome } from "@/api/types";

import { RuleCallout } from "../RuleCallout";
import { RuleTable } from "../RuleTable";
import { compareWithModelOnly, isResearchSetting, matchesResearch, roundToStep, ruleCondition } from "../setups";

// Shaped like GET /api/rules/lab at 0.8 / 0.5; the counts are the research results (CLAUDE.md section 4).
function outcome(label: string, held: number, caught: number, genuine: number, extra: Partial<SetupOutcome> = {}): SetupOutcome {
  return {
    label,
    transfers_held: held,
    fraud_caught: caught,
    fraud_caught_pct: caught / 4557,
    fraud_value_stopped_pct: 0.8253,
    genuine_held: genuine,
    false_hold_rate: genuine / 813944,
    share_of_holds_fraud: caught / held,
    ...extra,
  };
}

const LAB: RulesLabResponse = {
  risk_threshold: 0.8,
  registry_min_risk: 0.5,
  test_rows: 818501,
  test_fraud: 4557,
  note: "note",
  setups: {
    model_only: outcome("Model only (risk > 0.8)", 4038, 2081, 1957),
    registry_only: outcome("Registry only", 6952, 22, 6930),
    approved: outcome("Approved rule: risk > 0.8 OR registry", 10984, 2098, 8886),
    refined: outcome("Refined rule: risk > 0.8 OR (registry AND risk > 0.5)", 4051, 2084, 1967),
  },
};

function row(key: SetupKey): HTMLElement {
  const element = document.querySelector<HTMLElement>(`tr[data-setup="${key}"]`);
  if (!element) throw new Error(`no row for ${key}`);
  return element;
}

describe("RuleTable", () => {
  it("lists the four set-ups in the article's order", () => {
    render(<RuleTable lab={LAB} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((r) => r.getAttribute("data-setup"))).toEqual(["model_only", "registry_only", "approved", "refined"]);
  });

  it("shows every column from the API's numbers, formatted", () => {
    render(<RuleTable lab={LAB} />);
    const cells = within(row("approved")).getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells).toEqual(["10,984", "2,098(46.0%)", "82.5%", "8,886", "1.09%", "19.1%"]);
    expect(within(row("refined")).getAllByRole("cell")[0]).toHaveTextContent("4,051");
    expect(within(row("refined")).getAllByRole("cell")[3]).toHaveTextContent("1,967");
  });

  it("highlights only the refined rule", () => {
    render(<RuleTable lab={LAB} />);
    expect(row("refined")).toHaveAttribute("data-highlighted", "true");
    expect(within(row("refined")).getByText("Proposed")).toBeInTheDocument();
    for (const key of ["model_only", "registry_only", "approved"] as const) {
      expect(row(key)).not.toHaveAttribute("data-highlighted");
      expect(within(row(key)).queryByText("Proposed")).toBeNull();
    }
  });

  it("shows the backend's rule labels with the thresholds used", () => {
    render(<RuleTable lab={LAB} />);
    expect(within(row("refined")).getByText("risk > 0.8 OR (registry AND risk > 0.5)")).toBeInTheDocument();
    expect(within(row("model_only")).getByText("risk > 0.8")).toBeInTheDocument();
    // "Registry only" has no condition beyond its name, so the name is not repeated.
    expect(within(row("registry_only")).getAllByText("Registry only")).toHaveLength(1);
  });
});

describe("rules-lab helpers", () => {
  it("strips the rule name from a backend label", () => {
    expect(ruleCondition("Approved rule: risk > 0.8 OR registry", "Approved rule")).toBe("risk > 0.8 OR registry");
    expect(ruleCondition("Model only (risk > 0.8)", "Model only")).toBe("risk > 0.8");
    expect(ruleCondition("Registry only", "Registry only")).toBe("");
    expect(ruleCondition("Something else", "Model only")).toBe("Something else");
  });

  it("compares each rule with the model alone", () => {
    expect(compareWithModelOnly(LAB, "approved")).toEqual({ extraFraudCaught: 17, extraGenuineHeld: 6929 });
    expect(compareWithModelOnly(LAB, "refined")).toEqual({ extraFraudCaught: 3, extraGenuineHeld: 10 });
  });

  it("builds the callout from those differences", () => {
    render(<RuleCallout lab={LAB} />);
    expect(screen.getByText("17 more fraud transfers")).toBeInTheDocument();
    expect(screen.getByText("6,929 more genuine transfers")).toBeInTheDocument();
    expect(screen.getByText("3 more fraud transfers")).toBeInTheDocument();
    expect(screen.getByText("10 more genuine transfers")).toBeInTheDocument();
  });

  it("claims a match with the article only when every count agrees", () => {
    expect(isResearchSetting(0.8, 0.5)).toBe(true);
    expect(isResearchSetting(0.81, 0.5)).toBe(false);
    expect(matchesResearch(LAB, LAB.setups as Record<SetupKey, SetupOutcome>)).toBe(true);
    const research = LAB.setups as Record<SetupKey, SetupOutcome>;
    const changed = { ...research, refined: { ...research.refined, genuine_held: 1968 } };
    expect(matchesResearch(LAB, changed)).toBe(false);
  });

  it("rounds slider values to their step so 0.8 is sent as 0.8", () => {
    expect(roundToStep(0.8000000000000002, 0.01)).toBe(0.8);
    expect(roundToStep(0.49999999, 0.05)).toBe(0.5);
    expect(roundToStep(0.7300000001, 0.01)).toBe(0.73);
  });
});
