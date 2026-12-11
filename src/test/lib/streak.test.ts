import { describe, expect, it } from "vitest";
import { streakLine } from "../../lib/streak";

describe("play streak: the sentence the badge says (New gaps run N4)", () => {
  it("invites the first play when there is no streak", () => {
    expect(streakLine({ current: 0, longest: 0 })).toBe("Play today to start a streak.");
  });

  it("says one day, not 1 days", () => {
    expect(streakLine({ current: 1, longest: 5 })).toBe("Played 1 day in a row.");
  });

  it("celebrates a new best streak", () => {
    expect(streakLine({ current: 6, longest: 5 })).toBe("Played 6 days in a row — your best streak yet!");
  });

  it("says plain days when not yet at the best", () => {
    expect(streakLine({ current: 3, longest: 10 })).toBe("Played 3 days in a row.");
  });
});
