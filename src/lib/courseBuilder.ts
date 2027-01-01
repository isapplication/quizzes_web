import type { AssignmentSummary } from "./assignments";
import type { QuizSummary } from "./content";
import { type Course, type CourseStep, MAX_STEPS, MIN_STEPS } from "./courseSequence";

/** A story or quiz to be set when the course is saved. */
export interface NewStep {
  key: string;
  quizId: string;
  title: string;
  story: boolean;
  /** Students can't be given it yet: it has never been published. */
  unpublished: boolean;
  /** The assignment this step takes the place of: the story's version before this one. */
  replaces?: string;
}

/** An assignment already set, with what its teacher sees of it. */
export interface SetStep {
  key: string;
  set: CourseStep;
}

export type BuilderStep = NewStep | SetStep;

/** A course being made or changed. Nothing of it is saved until "Save course". */
export interface CourseDraft {
  /** Null for a new course. */
  courseId: string | null;
  /** Whose it is: on a shared computer the next person in this tab must not find it. */
  teacherId?: string | null;
  title: string;
  classCode: string;
  inOrder: boolean;
  steps: BuilderStep[];
}

export const EMPTY_COURSE: CourseDraft = { courseId: null, title: "", classCode: "", inOrder: true, steps: [] };

export function isSet(step: BuilderStep): step is SetStep {
  return "set" in step;
}

export function titleOf(step: BuilderStep): string {
  return isSet(step) ? step.set.title : step.title;
}

export function isStoryStep(step: BuilderStep): boolean {
  return isSet(step) ? step.set.story === true : step.story;
}

export function newStep(quiz: Pick<QuizSummary, "quizId" | "title" | "kind" | "versionId">): NewStep {
  return { key: crypto.randomUUID(), quizId: quiz.quizId, title: quiz.title, story: quiz.kind === "STORY", unpublished: quiz.versionId === null };
}

/** An assignment the teacher set before, as a step. */
export function stepOfAssignment(a: AssignmentSummary): SetStep {
  return {
    key: a.assignmentId,
    set: { assignmentId: a.assignmentId, code: a.code, title: a.title, done: false, mine: true, story: a.story,
      forTeacher: { quizId: null, libraryQuizId: null, classCode: a.classCode, className: a.className, inTrash: false, newVersion: false, closed: a.closedAt !== null, finished: a.finished, classSize: null } },
  };
}

export function draftOf(course: Course): CourseDraft {
  return {
    courseId: course.courseId, title: course.title, inOrder: course.inOrder === true,
    classCode: course.steps.map((s) => s.forTeacher?.classCode).find(Boolean) ?? "",
    steps: course.steps.map((set) => ({ key: set.assignmentId, set })),
  };
}

/** The course with one more step. A step already set brings its class with it when none is chosen yet. */
export function withStep(draft: CourseDraft, step: BuilderStep): CourseDraft {
  const classOfStep = isSet(step) ? step.set.forTeacher?.classCode : null;
  return { ...draft, classCode: draft.classCode || classOfStep || "", steps: [...draft.steps, step] };
}

/** The class is settled once a step has been set for it. */
export function classIsSettled(draft: CourseDraft): boolean {
  return draft.steps.some((s) => isSet(s) && s.set.forTeacher?.classCode);
}

/** The steps with the one at {@code from} moved up (-1) or down (1); the same list when it can't go further. */
export function moved(steps: BuilderStep[], from: number, by: -1 | 1): BuilderStep[] {
  const to = from + by;
  if (to < 0 || to >= steps.length) return steps;
  const next = [...steps];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** The step set anew with its quiz's newest version. */
export function withNewVersion(steps: BuilderStep[], step: SetStep): BuilderStep[] {
  const quizId = step.set.forTeacher?.quizId;
  if (!quizId) return steps;
  const renewed: NewStep = { key: step.key, quizId, title: step.set.title, story: step.set.story === true, unpublished: false, replaces: step.set.assignmentId };
  return steps.map((s) => (s === step ? renewed : s));
}

/** New steps with their quiz's title as it is now, and whether it has been published since. */
export function withQuizzesNow(steps: BuilderStep[], quizzes: QuizSummary[]): BuilderStep[] {
  const byId = new Map(quizzes.map((q) => [q.quizId, q]));
  return steps.map((s) => {
    const quiz = isSet(s) ? undefined : byId.get(s.quizId);
    return quiz && !isSet(s) ? { ...s, title: quiz.title, story: quiz.kind === "STORY", unpublished: quiz.versionId === null } : s;
  });
}

/** What stops the course from being saved, in plain words; null when it can be. */
export function draftProblem(draft: CourseDraft): string | null {
  if (!draft.title.trim()) return "Give the course a title.";
  if (draft.steps.some((s) => !isSet(s)) && !draft.classCode) return "Choose the batch this course is for.";
  if (draft.steps.length < MIN_STEPS) return "Add at least 2 steps.";
  if (draft.steps.length > MAX_STEPS) return "A course has at most 10 steps.";
  if (draft.steps.some((s) => !isSet(s) && s.unpublished)) return "Publish every new step first. The ones to publish are marked in the list.";
  return null;
}

/** The course as {@code POST /course-sequences} and {@code PUT /course-sequences/{id}} take it. */
export function courseBody(draft: CourseDraft) {
  return {
    title: draft.title.trim(), classCode: draft.classCode || null, inOrder: draft.inOrder,
    steps: draft.steps.map((s) => (isSet(s) ? { assignmentId: s.set.assignmentId } : { quizId: s.quizId, ...(s.replaces ? { replaces: s.replaces } : {}) })),
  };
}

/** Where a teacher's courses are listed: a section of the home page. */
export const COURSE_LIST_ID = "teacher-courses";
export const COURSES_ON_HOME = "/home?tab=assignments#" + COURSE_LIST_ID;

export function courseAddress(courseId: string | null): string {
  return courseId ? "/teacher/courses/" + courseId : "/teacher/courses/new";
}

/** The grade a class is for, from a name such as "Grade 8 Maths" or "KG"; Grade 5 when its name does not say. */
export function gradeOfClass(className: string): number {
  if (/^k/i.test(className)) return 0;
  const grade = Number(/\d+/.exec(className)?.[0] ?? NaN);
  return grade >= 0 && grade <= 12 ? grade : 5;
}

// ---- The course being made is kept in this tab while its teacher writes a story for it, or after a reload

const KEPT = "quiz.course-builder";

export function keepCourse(draft: CourseDraft): void {
  try {
    sessionStorage.setItem(KEPT, JSON.stringify(draft));
  } catch {
    // Storage is full or switched off: the course is still on the screen.
  }
}

export function keptCourse(): CourseDraft | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null") as CourseDraft | null;
    return kept && Array.isArray(kept.steps) ? kept : null;
  } catch {
    return null;
  }
}

export function forgetCourse(): void {
  try {
    sessionStorage.removeItem(KEPT);
  } catch {
    // Nothing was kept.
  }
}

/** Adds a story just made to the course waiting in this tab. */
export function addToKeptCourse(quiz: { quizId: string; title: string }): void {
  const kept = keptCourse();
  if (!kept || kept.steps.some((s) => !isSet(s) && s.quizId === quiz.quizId)) return;
  keepCourse({ ...kept, steps: [...kept.steps, newStep({ ...quiz, kind: "STORY", versionId: null })] });
}
