import { describe, expect, it } from "vitest";
import { byArea, gradesMissingCourse, initialSelection, MyCourses } from "./courses";

const c = (id: string, area: string, core: boolean, chosen = false) =>
  ({ courseId: id, name: id, subjectArea: area, core, chosen, quizzes: 0 });

const mine = (chosenFirst: boolean): MyCourses => ({
  reviewed: false, chosen: chosenFirst ? 1 : 0,
  grades: [
    { grade: 4, courses: [c("m4", "Mathematics", true, chosenFirst), c("a4", "Arts", false)] },
    { grade: 5, courses: [c("m5", "Mathematics", true), c("s5", "Science", true)] },
  ],
});

describe("course picker helpers", () => {
  it("starts from the core courses, or from an earlier choice in a grade", () => {
    expect([...initialSelection(mine(false))].sort()).toEqual(["m4", "m5", "s5"]);
    expect([...initialSelection(mine(true))].sort()).toEqual(["m4", "m5", "s5"]);
  });
  it("names the grades left without a course", () => {
    expect(gradesMissingCourse(mine(false), new Set(["m4"]))).toEqual([5]);
    expect(gradesMissingCourse(mine(false), new Set(["m4", "s5"]))).toEqual([]);
  });
  it("groups a grade's courses by subject area", () => {
    expect(byArea(mine(false).grades[0].courses).map(([a]) => a)).toEqual(["Mathematics", "Arts"]);
  });
});
