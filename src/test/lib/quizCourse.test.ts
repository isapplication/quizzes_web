import { describe, expect, it } from "vitest";
import { chosenCourses, courseOfQuiz, type CourseItem, type MyCourses, NO_QUIZ_COURSE } from "../../lib/courses";
import { handoff } from "../../lib/rewriteQuiz";

const course = (courseId: string, name: string, subjectArea: string, chosen: boolean): CourseItem =>
  ({ courseId, name, subjectArea, core: false, chosen, quizzes: 0 });
const mine: MyCourses = {
  reviewed: true, chosen: 2, schoolGrades: [9], teachGrades: [],
  grades: [{ grade: 9, courses: [course("a", "Algebra I", "Math", true), course("b", "Biology", "Science", false), course("c", "French I", "World Languages", true)] }],
};

describe("the course a quiz is filed under", () => {
  it("offers only the courses the teacher chose for the grade", () => {
    expect(chosenCourses(mine, 9).map((c) => c.name)).toEqual(["Algebra I", "French I"]);
    expect(chosenCourses(mine, 8)).toEqual([]);
    expect(chosenCourses(null, 9)).toEqual([]);
  });

  it("finds a saved quiz's course by name and subject, and a new choice by id", () => {
    const courses = chosenCourses(mine, 9);
    expect(courseOfQuiz(courses, { subject: "Math", course: "Algebra I", courseId: null })?.courseId).toBe("a");
    expect(courseOfQuiz(courses, { subject: "Arts", course: "Algebra I", courseId: null })).toBeUndefined();
    expect(courseOfQuiz(courses, { subject: "World Languages", course: "French I", courseId: "c" })?.name).toBe("French I");
    expect(courseOfQuiz(courses, NO_QUIZ_COURSE)).toBeUndefined();
  });

  it("goes with a quiz that AI Studio rewrites", () => {
    const questions = [{ text: "Which of these numbers is the largest of them all, when you compare every one with care?", choices: ["12", "21", "9"], correctIndex: 1, type: "QUIZ" as const }];
    const h = handoff({ kind: "LEVEL", level: "SIMPLER" }, { grade: 9, subject: "Math", course: "Algebra I" }, questions as never);
    expect(h).toMatchObject({ subject: "Math", course: "Algebra I" });
  });
});
