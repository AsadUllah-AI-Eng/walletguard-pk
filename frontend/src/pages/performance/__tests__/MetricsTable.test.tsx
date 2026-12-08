import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { MetricsResponse } from "@/api/types";
import { METRICS } from "@/test/artifacts";

import { AccuracyCallout } from "../AccuracyCallout";
import { ConfusionMatrices } from "../ConfusionMatrices";
import { MetricsTable } from "../MetricsTable";

function row(key: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`tr[data-row="${key}"]`);
  if (!element) throw new Error(`no row ${key}`);
  return element;
}

function cells(key: string): string[] {
  return within(row(key)).getAllByRole("cell").map((cell) => cell.textContent ?? "");
}

describe("MetricsTable (artifacts/metrics.json)", () => {
  it("lists both models at both thresholds, forest first", () => {
    render(<MetricsTable metrics={METRICS} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((r) => r.getAttribute("data-row"))).toEqual([
      "random_forest@0.5",
      "random_forest@0.8",
      "logistic_regression@0.5",
      "logistic_regression@0.8",
    ]);
  });

  it("shows the article's Random Forest results at 0.8 (CLAUDE.md section 4)", () => {
    render(<MetricsTable metrics={METRICS} />);
    // Threshold, accuracy, precision, recall, F1, ROC-AUC, PR-AUC, genuine held.
    expect(cells("random_forest@0.8")).toEqual(["0.8", "0.9946", "0.5154", "0.4567", "0.4842", "0.8920", "0.4529", "1,957"]);
  });

  it("shows the article's Logistic Regression results at 0.8", () => {
    render(<MetricsTable metrics={METRICS} />);
    const lr = cells("logistic_regression@0.8");
    expect(lr[2]).toBe("0.0930");
    expect(lr[4]).toBe("0.1536");
    expect(lr[7]).toBe("19,649");
  });

  it("highlights only the Random Forest at 0.8", () => {
    render(<MetricsTable metrics={METRICS} />);
    expect(row("random_forest@0.8")).toHaveAttribute("data-highlighted", "true");
    expect(within(row("random_forest@0.8")).getByText("Reported")).toBeInTheDocument();
    for (const key of ["random_forest@0.5", "logistic_regression@0.5", "logistic_regression@0.8"]) {
      expect(row(key)).not.toHaveAttribute("data-highlighted");
    }
  });

  it("renders whatever the API sends rather than fixed numbers", () => {
    const changed: MetricsResponse = structuredClone(METRICS);
    const rf = changed.models.random_forest["0.8"];
    if (!rf) throw new Error("no RF at 0.8");
    rf.precision = 0.12345;
    render(<MetricsTable metrics={changed} />);
    expect(cells("random_forest@0.8")[2]).toBe("0.1235");
  });
});

describe("AccuracyCallout", () => {
  it("explains accuracy with the test period's fraud rate", () => {
    render(<AccuracyCallout metrics={METRICS} />);
    const note = screen.getByRole("note");
    expect(within(note).getByText("0.557%")).toBeInTheDocument();
    // Releasing everything: 1 - 4,557 / 818,501.
    expect(within(note).getByText("99.44%")).toBeInTheDocument();
    expect(note).toHaveTextContent("catch none of the 4,557 fraud transfers");
    expect(note).toHaveTextContent("holds 19,649 genuine customers against the forest's 1,957");
  });
});

describe("ConfusionMatrices", () => {
  it("shows the four counts for each model at 0.8", () => {
    render(<ConfusionMatrices metrics={METRICS} />);
    const rf = document.querySelector<HTMLElement>('[data-model="random_forest"]');
    if (!rf) throw new Error("no RF matrix");
    const value = (cell: string) => rf.querySelector(`[data-cell="${cell}"] p`)?.textContent;
    expect([value("tn"), value("fp"), value("fn"), value("tp")]).toEqual(["811,987", "1,957", "2,476", "2,081"]);
  });
});
