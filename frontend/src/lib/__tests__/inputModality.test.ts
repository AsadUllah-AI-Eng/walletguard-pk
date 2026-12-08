import { afterEach, describe, expect, it } from "vitest";

import { trackInputModality } from "../inputModality";

describe("trackInputModality", () => {
  let stop: (() => void) | undefined;
  afterEach(() => {
    stop?.();
    delete document.documentElement.dataset.input;
  });

  it("marks pointer use, so a click never leaves a focus ring", () => {
    stop = trackInputModality();
    document.dispatchEvent(new Event("pointerdown"));
    expect(document.documentElement.dataset.input).toBe("pointer");
  });

  it("switches to keyboard on navigation keys only", () => {
    stop = trackInputModality();
    document.dispatchEvent(new Event("pointerdown"));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(document.documentElement.dataset.input).toBe("pointer");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    expect(document.documentElement.dataset.input).toBe("keyboard");
  });
});
