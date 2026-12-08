import { describe, expect, it } from "vitest";

import { CONNECTOR_WIDTH_PX, fittedCardWidth, MIN_CARD_WIDTH_PX } from "../stripLayout";

/** Cards plus the connectors between them exactly fill the width: nothing is cut at either end. */
function filledWidth(visible: number, blocks: number): number {
  const width = fittedCardWidth(visible, blocks);
  const shown = Math.round((visible + CONNECTOR_WIDTH_PX) / (width + CONNECTOR_WIDTH_PX));
  return shown * width + (shown - 1) * CONNECTOR_WIDTH_PX;
}

describe("fittedCardWidth", () => {
  it.each([997, 1406, 640, 300])("fills a %i px strip with whole cards", (visible) => {
    expect(filledWidth(visible, 8)).toBeCloseTo(visible, 6);
    expect(fittedCardWidth(visible, 8)).toBeGreaterThanOrEqual(MIN_CARD_WIDTH_PX);
  });

  it("never shows more cards than there are blocks", () => {
    // Two blocks in a wide strip: two wide cards, not eight narrow ones.
    expect(fittedCardWidth(1400, 2)).toBe((1400 - CONNECTOR_WIDTH_PX) / 2);
  });

  it("shows one card when the strip is narrower than a card", () => {
    expect(fittedCardWidth(200, 8)).toBe(200);
  });
});
