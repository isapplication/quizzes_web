import { describe, expect, it } from "vitest";
import { asksGrades, byArea, gradesMissingCourse, initialSelection, MyCourses, ownCourseProblem } from "./courses";

const c = (id: string, area: string, core: boolean, chosen = false) =>
  ({ courseId: id, name: id, subjectArea: area, core, chosen, quizzes: 0 });

const mine = (chosenFirst: boolean): MyCourses => ({
  reviewed: false, chosen: chosenFirst ? 1 : 0, schoolGrades: [4, 5], teachGrades: [],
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
  it("asks a school teacher for their grades, not a personal workspace or a one-grade school", () => {
    expect(asksGrades(mine(false), false)).toBe(true);
    expect(asksGrades(mine(false), true)).toBe(false);
    expect(asksGrades({ ...mine(false), schoolGrades: [4] }, false)).toBe(false);
  });
  it("groups a grade's courses by subject area", () => {
    expect(byArea(mine(false).grades[0].courses).map(([a]) => a)).toEqual(["Mathematics", "Arts"]);
  });
});

describe("the school's own courses", () => {
  const grade = { grade: 7, courses: [c("Mathematics", "Math", true, true)], own: [{ grade: 7, name: "Robotics Club", subjectArea: "Other", brief: null }] };

  it("accepts a new name and refuses an empty, repeated or too long one", () => {
    expect(ownCourseProblem("Spoken English", "Two periods a week.", grade)).toBeNull();
    expect(ownCourseProblem("   ", "", grade)).toBe("Give the course a name.");
    expect(ownCourseProblem("mathematics", "", grade)).toContain("already in the list above");
    expect(ownCourseProblem(" robotics  club ", "", grade)).toContain("already one of your own courses");
    expect(ownCourseProblem("x".repeat(121), "", grade)).toContain("up to 120 characters");
    expect(ownCourseProblem("Chess", "b".repeat(301), grade)).toContain("up to 300 characters");
  });

  it("does not ask a teacher to tick a course in a grade that has only the school's own courses", () => {
    const m: MyCourses = { reviewed: false, chosen: 0, schoolGrades: [7, 8], teachGrades: [], schoolList: true,
      grades: [{ grade: 7, courses: [], own: grade.own }, { grade: 8, courses: [c("m8", "Math", true)] }] };
    expect(gradesMissingCourse(m, new Set())).toEqual([8]);
  });
});
