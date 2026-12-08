import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { RiskGauge } from "../RiskGauge";

describe("RiskGauge", () => {
  it("exposes the score as an accessible meter", () => {
    renderWithProviders(<RiskGauge value={0.3} label="Random Forest risk" />);
    const meter = screen.getByRole("meter", { name: "Random Forest risk" });
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "1");
    expect(meter).toHaveAttribute("aria-valuenow", "0.3");
    expect(meter).toHaveAttribute("aria-valuetext", "0.3000, low risk");
  });

  it.each([
    [0.2, "safe", "Low risk"],
    [0.5, "safe", "Low risk"], // strict >: exactly 0.5 is not in the review zone
    [0.65, "review", "Review zone"],
    [0.8, "review", "Review zone"], // strict >: exactly 0.8 is not held by the model condition
    [0.8001, "hold", "High risk"],
    [1, "hold", "High risk"],
  ])("puts %s in the %s zone with a text label", (value, zone, label) => {
    renderWithProviders(<RiskGauge value={value} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("data-zone", zone);
    expect(meter).toHaveTextContent(label);
  });

  it("draws markers at the contract thresholds 0.5 and 0.8", () => {
    const { container } = renderWithProviders(<RiskGauge value={0.4} />);
    const labels = [...container.querySelectorAll("svg text")].map((node) => node.textContent);
    expect(labels).toEqual(expect.arrayContaining(["0.5", "0.8"]));
  });

  it("clamps values outside 0 to 1", () => {
    renderWithProviders(<RiskGauge value={1.7} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "1");
  });
});
