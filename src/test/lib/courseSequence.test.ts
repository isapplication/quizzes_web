import { describe, expect, it } from "vitest";
import { type Course, courseProblem, lockedText, nextText, orderText, progressText } from "../../lib/courseSequence";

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

  it("never says every step is finished when one was missed", () => {
    const missed = { ...step("A", false), pastDue: true };
    expect(nextText(course([missed, step("B", true)], -1))).toContain("Nothing left to do");
    expect(nextText(course([missed, step("B", false)], 1))).toBe("Next: B");
  });

  it("says what a locked step waits for in a course that goes in order (Part run P3)", () => {
    const c = {
      courseId: "c", title: "Fractions", next: 1, inOrder: true,
      steps: [
        { assignmentId: "1", code: "A", title: "Halves", done: true, mine: false, locked: false },
        { assignmentId: "2", code: "B", title: "Quarters", done: false, mine: false, locked: false },
        { assignmentId: "3", code: "C", title: "Eighths", done: false, mine: false, locked: true },
      ],
    };
    expect(lockedText(c, 2)).toBe("Opens when you finish Quarters");
    expect(lockedText(c, 1)).toBeNull();
    expect(orderText(c)).toContain("In order");
    expect(orderText({ ...c, inOrder: false })).toBe("Any order");
  });
});
