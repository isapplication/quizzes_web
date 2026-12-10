/**
 * Gap 53: courses, several assignments in sequence. The Quiz API decides who sees which course and which step is next; this
 * file holds the shapes and the words, and what a teacher's form needs to check before it sends.
 */
export interface CourseStep {
  assignmentId: string;
  /** The link code students open: /a/<code>. */
  code: string;
  title: string;
  done: boolean;
  mine: boolean;
}

export interface Course {
  courseId: string;
  title: string;
  steps: CourseStep[];
  /** The first step a student has not finished (0-based); -1 when all are done, or in a teacher's own list. */
  next: number;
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
export function progressText(c: Course): string {
  const done = c.steps.filter((s) => s.done).length;
  return `${done} of ${c.steps.length} done`;
}

/** The sentence under a course: what to do next, or that it is finished. */
export function nextText(c: Course): string {
  if (c.steps.length === 0) return "";
  if (c.next < 0) return "You finished every step.";
  return `Next: ${c.steps[c.next].title}`;
}
