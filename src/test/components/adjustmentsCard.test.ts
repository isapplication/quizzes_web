import { describe, expect, it } from "vitest";
import { adjustmentSummary } from "../../lib/adjustments";

describe("adjustmentSummary (wave 1, F4b)", () => {
  it("says None when nothing is set", () => {
    expect(adjustmentSummary({ extraTimePct: 0, fewerChoices: false, readAloud: false, hideTimer: false })).toBe("None");
  });

  it("lists what is on, in a fixed order", () => {
    expect(adjustmentSummary({ extraTimePct: 50, fewerChoices: true, readAloud: false, hideTimer: true }))
      .toBe("+50% time, fewer choices, no timer");
    expect(adjustmentSummary({ extraTimePct: 0, fewerChoices: false, readAloud: true, hideTimer: false })).toBe("read aloud");
  });
});
