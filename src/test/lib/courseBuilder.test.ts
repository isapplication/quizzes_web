import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToKeptCourse, classIsSettled, courseBody, type CourseDraft, draftOf, draftProblem, EMPTY_COURSE, forgetCourse, gradeOfClass, isSet, keepCourse, keptCourse,
  moved, newStep, type SetStep, withNewVersion, withQuizzesNow, withStep } from "@/lib/courseBuilder";
import { asTried, type Course } from "@/lib/courseSequence";
import type { QuizSummary } from "@/lib/content";
import { loadWords, sayIn } from "@/lib/say";

const story = newStep({ quizId: "q1", title: "The sea", kind: "STORY", versionId: "v1" });
const quiz = newStep({ quizId: "q2", title: "Fractions", kind: "QUIZ", versionId: "v2" });
const course: Course = {
  courseId: "c1", title: "Water", next: -1, inOrder: true,
  steps: ["a1", "a2", "a3"].map((assignmentId) => ({
    assignmentId, code: assignmentId, title: "Step " + assignmentId, done: false, mine: true, story: true,
    forTeacher: { quizId: "q-" + assignmentId, libraryQuizId: null, classCode: "8B", inTrash: false, newVersion: true, closed: assignmentId === "a3", finished: 2, classSize: 24 },
  })),
};
const draft: CourseDraft = { ...EMPTY_COURSE, title: " Water ", classCode: "8B", steps: [story, quiz] };

describe("the course builder", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("says what is missing before it sends, one thing at a time", () => {
    expect(draftProblem(EMPTY_COURSE)).toBe("Give the course a title.");
    expect(draftProblem({ ...draft, classCode: "" })).toBe("Choose the group this course is for.");
    expect(draftProblem({ ...draft, steps: [story] })).toBe("Add at least 2 steps.");
    expect(draftProblem({ ...draft, steps: Array(11).fill(story) })).toBe("A course has at most 10 steps.");
    expect(draftProblem({ ...draft, steps: [story, { ...quiz, unpublished: true }] })).toContain("Publish every new step first");
    expect(draftProblem(draft)).toBeNull();
    expect(draftProblem(draftOf(course))).toBeNull();
  });

  it("sends new steps by their quiz and set ones by their assignment", () => {
    const opened = draftOf(course);
    const steps = withNewVersion(opened.steps, opened.steps[0] as SetStep);
    expect(courseBody({ ...draft, steps: [...steps, quiz] })).toEqual({
      title: "Water", classCode: "8B", inOrder: true,
      steps: [{ quizId: "q-a1", replaces: "a1" }, { assignmentId: "a2" }, { assignmentId: "a3" }, { quizId: "q2" }],
    });
    expect(classIsSettled(opened)).toBe(true);
    expect(classIsSettled(draft)).toBe(false);
  });

  it("takes the class of a set step when none is chosen, so the course can be saved", () => {
    const setFor8B = draftOf(course).steps[0];
    const begun = withStep({ ...draft, classCode: "", steps: [story] }, setFor8B);
    expect(begun.classCode).toBe("8B");
    expect(begun.steps).toEqual([story, setFor8B]);
    expect(classIsSettled(begun)).toBe(true);
    expect(draftProblem(begun)).toBeNull();
    expect(withStep({ ...draft, classCode: "7A" }, setFor8B).classCode).toBe("7A");
    expect(withStep({ ...draft, classCode: "" }, quiz).classCode).toBe("");
  });

  it("moves a step one place and stops at either end", () => {
    expect(moved([story, quiz], 0, 1)).toEqual([quiz, story]);
    expect(moved([story, quiz], 1, -1)).toEqual([quiz, story]);
    const steps = [story, quiz];
    expect(moved(steps, 0, -1)).toBe(steps);
    expect(moved(steps, 1, 1)).toBe(steps);
  });

  it("keeps the course while its teacher writes a story for it, and adds that story once", () => {
    expect(keptCourse()).toBeNull();
    addToKeptCourse({ quizId: "q9", title: "Rivers" });
    expect(keptCourse()).toBeNull();
    keepCourse(draft);
    addToKeptCourse({ quizId: "q9", title: "Rivers" });
    addToKeptCourse({ quizId: "q9", title: "Rivers" });
    const kept = keptCourse()!;
    expect(kept.steps).toHaveLength(3);
    expect(draftProblem(kept)).toContain("Publish every new step first");
    const back = withQuizzesNow(kept.steps, [{ quizId: "q9", title: "Two rivers", kind: "STORY", versionId: "v9" } as QuizSummary]);
    expect(back[2]).toMatchObject({ title: "Two rivers", unpublished: false });
    expect(back.every((s) => !isSet(s))).toBe(true);
    forgetCourse();
    expect(keptCourse()).toBeNull();
  });

  it("guesses the grade of a class from its name", () => {
    expect([gradeOfClass("8B"), gradeOfClass("KG-1"), gradeOfClass("Grade 12 A"), gradeOfClass("Grade 8 Maths Batch 2"), gradeOfClass("Blue"), gradeOfClass("2027")]).toEqual([8, 0, 12, 8, 5, 5]);
  });

  it("tries the course step by step, without the closed ones", () => {
    const start = asTried(course, new Set());
    expect(start.steps.map((s) => s.locked)).toEqual([false, true]);
    const half = asTried(course, new Set(["a1"]));
    expect(half.next).toBe(1);
    expect(half.steps.map((s) => [s.done, s.locked])).toEqual([[true, false], [false, false]]);
    expect(asTried(course, new Set(["a1", "a2"])).next).toBe(-1);
    expect(asTried({ ...course, inOrder: false }, new Set()).steps.some((s) => s.locked)).toBe(false);
  });

  it("says the server's sentence about one step in the teacher's language", async () => {
    await loadWords("fr", true);
    expect(sayIn("fr").known("Step 4: Give the course a title.")).toMatch(/^Étape 4 : (?!Give)/);
  });
});
