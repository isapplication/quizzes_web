/** "My courses": the courses a teacher or school admin teaches, chosen per grade from the course master. */

export interface CourseItem {
  courseId: string;
  name: string;
  subjectArea: string;
  /** The suggestion for the grade, ticked for a one-click start. */
  core: boolean;
  chosen: boolean;
  /** Ready library quizzes; 0 means none yet. */
  quizzes: number;
}

export interface GradeCourses {
  grade: number;
  courses: CourseItem[];
}

export interface MyCourses {
  /** False until the person has confirmed their courses once. */
  reviewed: boolean;
  grades: GradeCourses[];
  chosen: number;
}

/** What the picker starts with: the person's earlier choice, else the grade's core courses. */
export function initialSelection(mine: MyCourses): Set<string> {
  const picked = new Set<string>();
  for (const g of mine.grades) {
    const chosen = g.courses.filter((c) => c.chosen);
    (chosen.length > 0 ? chosen : g.courses.filter((c) => c.core)).forEach((c) => picked.add(c.courseId));
  }
  return picked;
}

/** The courses of one grade grouped by subject area, in the order the master lists them. */
export function byArea(courses: CourseItem[]): [string, CourseItem[]][] {
  const out = new Map<string, CourseItem[]>();
  courses.forEach((c) => out.set(c.subjectArea, [...(out.get(c.subjectArea) ?? []), c]));
  return [...out.entries()];
}

export function gradesMissingCourse(mine: MyCourses, picked: Set<string>): number[] {
  return mine.grades.filter((g) => !g.courses.some((c) => picked.has(c.courseId))).map((g) => g.grade);
}

/** The library's "show all courses" switch is remembered on this device. */
export const SHOW_ALL_KEY = "isquiz.library.showAllCourses";
  /** Every grade of the workspace, to pick from. */
  schoolGrades: number[];
  /** The grades this person said they teach; empty until they have, and then `grades` is every grade. */
  teachGrades: number[];
  /** The workspace saved its own course list, so `grades` holds only its courses. */
  schoolList?: boolean;
}

/**
 * A school teacher is asked which of the school's grades they teach. Not in a personal workspace (its grades are
 * already the teacher's own) and not when the school has a single grade.
 */
export function asksGrades(mine: MyCourses, independent: boolean): boolean {
  return !independent && mine.schoolGrades.length > 1;
