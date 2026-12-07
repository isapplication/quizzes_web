import { describe, expect, it } from "vitest";
import { type Level, levelLine } from "../../lib/levels";

const base: Level = { xp: 150, level: 2, xpIntoLevel: 50, xpForLevel: 200, xpToNext: 150, percentToNext: 25, rewardType: "xp",
  stickers: [], answers: 12, top: false };

describe("levelLine: how far a student is, in words", () => {
  it("says what is left to the next level", () => {
    expect(levelLine(base)).toBe("150 XP to level 3.");
  });
  it("tells a new student how to start", () => {
    expect(levelLine({ ...base, xp: 0, level: 1, answers: 0 })).toBe("Answer questions in games and assignments to earn XP.");
  });
  it("says so at the top level", () => {
    expect(levelLine({ ...base, xp: 120000, level: 50, top: true, xpToNext: null, xpForLevel: null })).toMatch(/^Top level reached with 120,?000 XP\.$/);
  });
});
