/**
 * Gap 53: courses, several assignments in sequence. The Quiz API decides who sees which course and which step is next; this
 * file holds the shapes and the words, and what a teacher's form needs to check before it sends.
 */
import { english, type Say } from "./say";

export interface CourseStep {
  assignmentId: string;
  /** The link code students open: /a/<code>. */
  code: string;
  title: string;
  done: boolean;
  mine: boolean;
  /** Part run P3: in a course that goes in order, a step after the next one to do: it opens when that one is finished. */
  locked?: boolean;
  /** Not finished, and it can't be any more: it was due and takes no late work. It never holds up the later steps. */
  pastDue?: boolean;
  /** It is read, page after page (missing from an older server). */
  story?: boolean;
  /** What only the course's teacher sees; null for a student. */
  forTeacher?: TeacherStep | null;
}

export interface TeacherStep {
  quizId: string | null;
  libraryQuizId: string | null;
  classCode: string | null;
  /** The name people read for it; missing on an older server. */
  className?: string | null;
  /** Its quiz was deleted and can be restored; students go on with the step. */
  inTrash: boolean;
  /** Its quiz was published again since: the step can be set anew with that version. */
  newVersion: boolean;
  /** The teacher closed it: students no longer see it. */
  closed: boolean;
  finished: number;
  /** The students of its class; null when not known. */
  classSize: number | null;
}

export interface Course {
  courseId: string;
  title: string;
  steps: CourseStep[];
  /** The first step a student has still to do (0-based); -1 when none is left, or in a teacher's own list. */
  next: number;
  /** Part run P3: each step opens only when the one before is finished. */
  inOrder?: boolean;
}

/** A course as a student would see it with these steps finished, for its teacher to try (nothing of it is saved). */
export function asTried(course: Course, finished: ReadonlySet<string>): Course {
  const seen = course.steps.filter((s) => !s.forTeacher?.closed);
  const next = seen.findIndex((s) => !finished.has(s.assignmentId));
  return {
    ...course, next,
    steps: seen.map((s, i) => ({ ...s, done: finished.has(s.assignmentId), locked: course.inOrder === true && next >= 0 && i > next })),
  };
}

export const MIN_STEPS = 2;
export const MAX_STEPS = 10;

/** What is wrong with a new course, in plain words; null when it can be sent. */
export function courseProblem(title: string, picked: string[]): string | null {
  if (!title.trim()) return "Give the course a title.";
  if (picked.length < MIN_STEPS) return `Choose at least ${MIN_STEPS} assignments, in the order students should do them.`;
  if (picked.length > MAX_STEPS) return `A course has at most ${MAX_STEPS} assignments.`;
  return null;
}

/** "2 of 4 done": where a student is in a course. */
export function progressText(c: Course, say: Say = english): string {
  const done = c.steps.filter((s) => s.done).length;
  return say("{n} of {total} done", { n: done, total: c.steps.length });
}

/** Part run P3: the words beside a locked step ("Opens when you finish Fractions 1"), or null when it is open. */
export function lockedText(c: Course, place: number, say: Say = english): string | null {
  const step = c.steps[place];
  if (!step?.locked || c.next < 0) return null;
  return say("Opens when you finish {title}", { title: c.steps[c.next].title });
}

/** Part run P3: how a teacher's course runs, for their list. */
export function orderText(c: Course): string {
  return c.inOrder ? "In order: each step opens when the one before is finished" : "Any order";
}

/** The sentence under a course: what to do next, or that nothing is left to do. */
export function nextText(c: Course, say: Say = english): string {
  if (c.steps.length === 0) return "";
  if (c.next < 0 && c.steps.some((s) => s.pastDue)) return say("Nothing left to do. Ask your teacher if you need more time for what you missed.");
  if (c.next < 0) return say("You finished every step.");
  return say("Next: {title}", { title: c.steps[c.next].title });
}
