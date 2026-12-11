import { describe, expect, it } from "vitest";
import { challengeFill, challengeText, monthLabel, monthProblem, themeMark } from "../../lib/challenge";

const c = (answered: number) => ({ month: "2026-12", name: "Year in Review", goal: 50, answered, done: answered >= 50, earned: [] });

describe("monthly challenge", () => {
  it("names a month in words", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("2026-13")).toBe("2026-13");
    expect(monthLabel("soon")).toBe("soon");
  });
  it("says how far along the student is", () => {
    expect(challengeText(c(20))).toBe("20 of 50 questions answered. 30 more to finish.");
    expect(challengeText(c(49))).toContain("1 more");
    expect(challengeText(c(60))).toContain("Done!");
  });
  it("fills the bar up to the goal, never past it", () => {
    expect(challengeFill(c(0))).toBe(0);
    expect(challengeFill(c(25))).toBe(50);
    expect(challengeFill(c(500))).toBe(100);
  });

  it("checks a school's month before it is sent, and draws its theme (Part run P11)", () => {
    expect(monthProblem("Reading Rally", 20, 10, 500)).toBeNull();
    expect(monthProblem("Maths & Me - 2", 10, 10, 500)).toBeNull();
    expect(monthProblem("Lecture d'été", 10, 10, 500)).toBeNull();
    expect(monthProblem(" ", 20, 10, 500)).toContain("name");
    expect(monthProblem("<b>x</b>", 20, 10, 500)).toContain("letters");
    expect(monthProblem("Rally", 9, 10, 500)).toContain("10 to 500");
    expect(monthProblem("Rally", 12.5, 10, 500)).toContain("10 to 500");
    expect(themeMark("BOOKS")).not.toBe("");
    expect(themeMark("HOLIDAY")).toBe("");
    expect(themeMark(undefined)).toBe("");
  });
});
