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

/** One of the school's own courses: not from the course master, with a short brief saying what it is for. */
export interface OwnCourse {
  grade: number;
  name: string;
  subjectArea: string;
  brief: string | null;
}

export interface GradeCourses {
  grade: number;
  courses: CourseItem[];
  /** The school's own courses of the grade; missing from an API one release behind. */
  own?: OwnCourse[];
}

/** The school's course list per grade, as its admin sees it; `set` is false until a list is saved. */
export interface SchoolList {
  set: boolean;
  grades: Required<GradeCourses>[];
}

/** The groups a course belongs to, as the course master names them. */
export const SUBJECT_AREAS = ["ELA", "Math", "Science", "Social Studies", "Computer Science & AI", "Arts", "World Languages",
  "Health & PE", "Career & Technical", "Business & Finance", "Other"] as const;

export const OWN_COURSE = { maxName: 120, maxBrief: 300, maxPerGrade: 20 } as const;

/** Why this course of your own cannot be added to the grade, or null when it can. */
export function ownCourseProblem(name: string, brief: string, grade: Required<GradeCourses>): string | null {
  const n = name.trim().replace(/\s+/g, " ");
  if (!n) return "Give the course a name.";
  if (n.length > OWN_COURSE.maxName) return "Use up to " + OWN_COURSE.maxName + " characters for the course name.";
  const same = (x: string) => x.toLowerCase() === n.toLowerCase();
  if (grade.courses.some((c) => same(c.name))) return "\"" + n + "\" is already in the list above. Tick it there instead.";
  if (grade.own.some((o) => same(o.name))) return "\"" + n + "\" is already one of your own courses in this grade.";
  if (grade.own.length >= OWN_COURSE.maxPerGrade) return "A grade can have up to " + OWN_COURSE.maxPerGrade + " courses of your own. Remove one first.";
  if (brief.trim().length > OWN_COURSE.maxBrief) return "Use up to " + OWN_COURSE.maxBrief + " characters for the brief.";
  return null;
}

export interface MyCourses {
  /** False until the person has confirmed their courses once. */
  reviewed: boolean;
  grades: GradeCourses[];
  chosen: number;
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
  // A grade whose list holds only the school's own courses has nothing to tick.
  return mine.grades.filter((g) => g.courses.length > 0 && !g.courses.some((c) => picked.has(c.courseId))).map((g) => g.grade);
}

/** The library's "show all courses" switch is remembered on this device. */
export const SHOW_ALL_KEY = "isquiz.library.showAllCourses";

/** What a quiz is filed under. `course` is a course's name, `courseId` the library course just chosen; both null for "Another subject". */
export interface QuizCourse {
  subject: string;
  course: string | null;
  courseId: string | null;
}

export const NO_QUIZ_COURSE: QuizCourse = { subject: "Other", course: null, courseId: null };

/** The courses this person chose for a grade; empty before their list is here. */
export function chosenCourses(mine: MyCourses | null, grade: number): CourseItem[] {
  return mine?.grades.find((g) => g.grade === grade)?.courses.filter((c) => c.chosen) ?? [];
}

/** The one of these courses a quiz is filed under, by its id or, for a quiz saved earlier, by its name and subject. */
export function courseOfQuiz(courses: CourseItem[], quiz: QuizCourse): CourseItem | undefined {
  return courses.find((c) => (quiz.courseId ? c.courseId === quiz.courseId : c.name === quiz.course && c.subjectArea === quiz.subject));
}
