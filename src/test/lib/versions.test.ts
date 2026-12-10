import { describe, expect, it } from "vitest";
import { leavesSomething, toggleLeaveOut, versionText } from "../../lib/versions";

describe("student versions", () => {
  it("ticks and unticks questions to leave out, kept in order", () => {
    expect(toggleLeaveOut([], 3)).toEqual([3]);
    expect(toggleLeaveOut([3], 1)).toEqual([1, 3]);
    expect(toggleLeaveOut([1, 3], 3)).toEqual([1]);
  });
  it("needs at least one question left in", () => {
    expect(leavesSomething([1, 2], 3)).toBe(true);
    expect(leavesSomething([1, 2, 3], 3)).toBe(false);
    expect(leavesSomething([], 3)).toBe(true);
  });
  it("says how big a version is", () => {
    expect(versionText([], 5)).toBe("The whole set");
    expect(versionText([2, 4], 5)).toBe("3 of 5 questions");
  });
});
