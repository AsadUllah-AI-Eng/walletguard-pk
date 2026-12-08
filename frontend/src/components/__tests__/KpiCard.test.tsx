import { screen, waitFor } from "@testing-library/react";
import { Banknote } from "lucide-react";
import { describe, expect, it } from "vitest";

import { formatCount, formatPercent } from "@/lib/format";
import { renderWithProviders } from "@/test/render";

import { KpiCard } from "../KpiCard";

describe("KpiCard", () => {
  it("is a labelled group whose accessible text is the final formatted value", () => {
    renderWithProviders(
      <KpiCard label="Fraud value stopped" value={0.8252679750699519} format={(v) => formatPercent(v)} icon={Banknote} />,
    );
    const card = screen.getByRole("group", { name: "Fraud value stopped" });
    expect(card).toHaveTextContent("82.5%");
  });

  it("shows the final value immediately when motion is reduced", () => {
    renderWithProviders(<KpiCard label="Genuine held" value={1957} format={formatCount} icon={Banknote} />, {
      reducedMotion: "always",
    });
    expect(screen.getByTestId("count-up-visual")).toHaveTextContent("1,957");
  });

  it("counts up from zero to the value when motion is allowed", async () => {
    renderWithProviders(<KpiCard label="Genuine held" value={1957} format={formatCount} icon={Banknote} />, {
      reducedMotion: "never",
    });
    const visual = screen.getByTestId("count-up-visual");
    expect(visual).toHaveTextContent("0");
    expect(visual).toHaveAttribute("aria-hidden", "true");
    await waitFor(() => expect(visual).toHaveTextContent("1,957"), { timeout: 3000 });
  });

  it("renders the caption and the comparison footer", () => {
    renderWithProviders(
      <KpiCard
        label="Genuine held"
        value={1957}
        format={formatCount}
        icon={Banknote}
        caption="Model alone"
        footer={<span>Approved rule: 8,886</span>}
      />,
    );
    expect(screen.getByText("Model alone")).toBeInTheDocument();
    expect(screen.getByText("Approved rule: 8,886")).toBeInTheDocument();
  });
});
