import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReplayResponse } from "@/api/types";
import { REPLAY } from "@/test/artifacts";
import { renderWithProviders } from "@/test/render";

import { ReplayView } from "../../ReplayPage";
import { buildTimeline, matchesExportedTotals } from "../replayData";
import { playerReducer, TICK_MS } from "../useReplayPlayer";

// A short replay (the first 10 test hours) keeps the timer-driven tests readable.
const SHORT: ReplayResponse = { ...REPLAY, hours: 10, hourly: REPLAY.hourly.slice(0, 10) };

function position(): string {
  return screen.getByTestId("replay-position").textContent ?? "";
}

function ruleCounter(rule: "approved" | "refined", label: string): string {
  const card = document.querySelector<HTMLElement>(`[data-rule="${rule}"]`);
  if (!card) throw new Error(`no card for ${rule}`);
  const row = within(card).getByText(label).closest("div");
  return row?.querySelector(".sr-only")?.textContent ?? "";
}

function tick(times = 1) {
  act(() => {
    vi.advanceTimersByTime(TICK_MS * times);
  });
}

describe("replay controls", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts before the first test hour with every counter at zero", () => {
    renderWithProviders(<ReplayView replay={SHORT} />);
    expect(position()).toMatch(/^Start · registry seeded from the training period \(steps up to 323\)$/);
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(ruleCounter("approved", "Transfers held")).toBe("0");
    expect(ruleCounter("refined", "Genuine transfers held")).toBe("0");
  });

  it("plays one hour per tick at 1x and shows the hour and PaySim step", () => {
    renderWithProviders(<ReplayView replay={SHORT} />);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(3);
    expect(position()).toBe("Hour 3 of 10 · PaySim step 326");
    const expectedHeld = SHORT.hourly.slice(0, 3).reduce((sum, hour) => sum + hour.approved.holds, 0);
    expect(ruleCounter("approved", "Transfers held")).toBe(String(expectedHeld));
  });

  it("pauses, and moves faster at 4x", () => {
    renderWithProviders(<ReplayView replay={SHORT} />);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(1);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    tick(5);
    expect(position()).toBe("Hour 1 of 10 · PaySim step 324");

    fireEvent.click(screen.getByRole("radio", { name: "4x" }));
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(1);
    expect(position()).toBe("Hour 5 of 10 · PaySim step 328");
  });

  it("stops at the last hour, shows the summary, and restarts from the beginning", () => {
    renderWithProviders(<ReplayView replay={SHORT} />);
    fireEvent.click(screen.getByRole("radio", { name: "16x" }));
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(1);
    expect(position()).toBe("Hour 10 of 10 · PaySim step 333");
    expect(screen.getByRole("button", { name: "Replay" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Test period complete/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "1x" }));
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(position()).toMatch(/^Start/);
    expect(screen.queryByRole("region", { name: /Test period complete/ })).toBeNull();
    // Restart also starts playing again.
    tick(2);
    expect(position()).toBe("Hour 2 of 10 · PaySim step 325");
  });

  it("scrubs with the keyboard on the timeline slider", () => {
    renderWithProviders(<ReplayView replay={SHORT} />);
    const thumb = screen.getByRole("slider", { name: "Replay position (test hour)" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    expect(position()).toBe("Hour 2 of 10 · PaySim step 325");
    fireEvent.keyDown(thumb, { key: "End" });
    expect(position()).toBe("Hour 10 of 10 · PaySim step 333");
    fireEvent.keyDown(thumb, { key: "Home" });
    expect(position()).toMatch(/^Start/);
  });
});

describe("full replay against the article (CLAUDE.md section 4)", () => {
  it("sums the 420 hours to the article's totals and the final registry", () => {
    const timeline = buildTimeline(REPLAY);
    const final = timeline.frames.at(-1);
    if (!final) throw new Error("empty timeline");
    expect(timeline.hours).toBe(420);
    expect([timeline.firstStep, timeline.lastStep]).toEqual([324, 743]);
    expect(final.rules.approved).toEqual({ held: 10_984, fraudCaught: 2_098, genuineHeld: 8_886 });
    expect(final.rules.refined).toEqual({ held: 4_051, fraudCaught: 2_084, genuineHeld: 1_967 });
    expect([final.blocks, final.flaggedAccounts]).toEqual([429, 8_154]);
    expect(matchesExportedTotals(final, REPLAY)).toBe(true);
  });

  it("shows those totals and the trade-off in the summary card", () => {
    renderWithProviders(<ReplayView replay={REPLAY} />);
    fireEvent.keyDown(screen.getByRole("slider", { name: "Replay position (test hour)" }), { key: "End" });
    const summary = screen.getByRole("region", { name: /Test period complete: 420 hours/ });
    expect(within(summary).getByText("Matches the exported simulation totals")).toBeInTheDocument();
    expect(within(screen.getByTestId("summary-approved")).getAllByRole("definition").map((d) => d.textContent)).toEqual([
      "10,984",
      "2,098",
      "8,886",
    ]);
    expect(within(screen.getByTestId("summary-refined")).getAllByRole("definition").map((d) => d.textContent)).toEqual([
      "4,051",
      "2,084",
      "1,967",
    ]);
    expect(within(summary).getByText("14 extra fraud transfers")).toBeInTheDocument();
    expect(within(summary).getByText("6,919 extra genuine transfers")).toBeInTheDocument();
  });

  it("flags a mismatch instead of claiming agreement", () => {
    const changed: ReplayResponse = {
      ...REPLAY,
      setups: { ...REPLAY.setups, refined: { ...REPLAY.setups.refined, genuine_held: 1_968 } },
    };
    renderWithProviders(<ReplayView replay={changed} />);
    fireEvent.keyDown(screen.getByRole("slider", { name: "Replay position (test hour)" }), { key: "End" });
    expect(screen.getByText("Differs from the exported simulation totals")).toBeInTheDocument();
  });
});

describe("playerReducer", () => {
  const reduce = playerReducer(10);
  const start = { hour: 0, playing: false, speed: 1 as const };

  it("clamps seeks to the replay and stops playing at the end", () => {
    expect(reduce(start, { type: "seek", hour: 99 }).hour).toBe(10);
    expect(reduce(start, { type: "seek", hour: -3 }).hour).toBe(0);
    expect(reduce({ ...start, hour: 9, playing: true }, { type: "tick" })).toEqual({ hour: 10, playing: false, speed: 1 });
  });

  it("plays from the start again when play is pressed at the end", () => {
    expect(reduce({ ...start, hour: 10 }, { type: "play" })).toEqual({ hour: 0, playing: true, speed: 1 });
  });

  it("ignores ticks while paused", () => {
    expect(reduce({ ...start, hour: 4 }, { type: "tick" }).hour).toBe(4);
  });
});
