import { describe, expect, it } from "vitest";
import { type Course, courseProblem, nextText, progressText } from "../../lib/courseSequence";

const step = (title: string, done: boolean) => ({ assignmentId: title, code: title, title, done, mine: false });
const course = (steps: ReturnType<typeof step>[], next: number): Course => ({ courseId: "c", title: "T", steps, next });

describe("courses in sequence", () => {
  it("checks a new course before it is sent", () => {
    expect(courseProblem("", ["a", "b"])).toContain("title");
    expect(courseProblem("Unit 1", ["a"])).toContain("at least 2");
    expect(courseProblem("Unit 1", Array.from({ length: 11 }, (_, i) => String(i)))).toContain("at most 10");
    expect(courseProblem("Unit 1", ["a", "b"])).toBeNull();
  });
  it("says where a student is and what comes next", () => {
    const c = course([step("Fractions", true), step("Decimals", false), step("Percent", false)], 1);
    expect(progressText(c)).toBe("1 of 3 done");
    expect(nextText(c)).toBe("Next: Decimals");
  });
  it("cheers when every step is done and says nothing for no steps", () => {
    expect(nextText(course([step("A", true), step("B", true)], -1))).toBe("You finished every step.");
    expect(nextText(course([], -1))).toBe("");
  });
});
