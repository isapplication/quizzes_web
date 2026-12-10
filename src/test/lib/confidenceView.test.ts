import { describe, expect, it } from "vitest";
import { calibrationLine, Calibration, misconceptions } from "../../lib/confidenceView";

const c: Calibration = {
  bets: 4, sureRight: 2, sureWrong: 2,
  questions: [
    { number: 1, text: "5 + 5?", sureRight: 1, sureWrong: 2, noBet: 0, misconception: true },
    { number: 2, text: "6 + 6?", sureRight: 1, sureWrong: 0, noBet: 2, misconception: false },
    { number: 3, text: "7 + 7?", sureRight: 0, sureWrong: 3, noBet: 1, misconception: true },
  ],
};

describe("confidence view", () => {
  it("says nothing when nobody bet", () => {
    expect(calibrationLine(null)).toBeNull();
    expect(calibrationLine({ bets: 0, sureRight: 0, sureWrong: 0, questions: [] })).toBeNull();
  });
  it("sums up the bets", () => {
    expect(calibrationLine(c)).toBe("4 bets: 2 won and 2 lost (50% sure but wrong).");
    expect(calibrationLine({ bets: 1, sureRight: 1, sureWrong: 0, questions: [] })).toBe("1 bet: 1 won and 0 lost (0% sure but wrong).");
  });
  it("lists misconceptions, worst first", () => {
    expect(misconceptions(c).map((q) => q.number)).toEqual([3, 1]);
    expect(misconceptions(undefined)).toEqual([]);
  });
});
