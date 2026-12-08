import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DecisionBadge } from "../DecisionBadge";

describe("DecisionBadge", () => {
  it.each([
    ["HOLD", "high_model_risk", "High model risk"],
    ["HOLD", "receiver_in_registry", "Receiver in registry"],
    ["RELEASE", "passed_checks", "Passed checks"],
  ] as const)("shows %s with the %s reason in words", (decision, reason, label) => {
    const { container } = render(<DecisionBadge decision={decision} reason={reason} />);
    expect(screen.getByText(decision)).toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("data-decision", decision);
  });

  it("does not rely on colour alone: it renders an icon next to the text", () => {
    const { container } = render(<DecisionBadge decision="HOLD" reason="high_model_risk" />);
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("reads as one phrase for screen readers", () => {
    const { container } = render(<DecisionBadge decision="RELEASE" reason="passed_checks" />);
    expect(container.firstElementChild?.textContent?.replace(/\s+/g, " ")).toBe("RELEASE·, reason: Passed checks");
  });
});
