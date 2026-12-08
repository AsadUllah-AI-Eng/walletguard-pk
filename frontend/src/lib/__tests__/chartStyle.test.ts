import { describe, expect, it } from "vitest";

import { niceTicks } from "../chartStyle";

describe("niceTicks", () => {
  it("rounds the replay maxima up to a round axis top", () => {
    expect(niceTicks(10_984)).toEqual([0, 2_500, 5_000, 7_500, 10_000, 12_500]);
    expect(niceTicks(2_098)).toEqual([0, 500, 1_000, 1_500, 2_000, 2_500]);
    expect(niceTicks(8_886)).toEqual([0, 2_000, 4_000, 6_000, 8_000, 10_000]);
  });

  it("works for shares and keeps exact maxima", () => {
    expect(niceTicks(0.415)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5]);
    expect(niceTicks(1)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });

  it("falls back to 0–1 when there is nothing to show", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});
