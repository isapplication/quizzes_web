/**
 * Reports over time, part 2 (reports-over-time-plan.md): the shapes the Quiz API sends for a student's weeks, mastery by
 * standard and the school's usage, and the small pure helpers the charts and grids share. The API decides every number
 * and every level; these only shape what people see.
 */
import { english, type Phrase, type Say } from "./say";
import type { StandardText } from "./standardSets";

/** One week (Monday) of a student's work. {@code percent} is null in a quiet week (a gap, not 0%). */
export interface WeekPoint {
  weekStart: string;
  sessions: number;
  answers: number;
  percent: number | null;
  /** The class's accuracy that week, for a teacher or admin; null for the student's own view. */
  classPercent: number | null;
}

export type Level = "MASTERED" | "DEVELOPING" | "NEEDS_HELP" | "NOT_ENOUGH_DATA";

export interface StandardWeek { weekStart: string; answered: number; percent: number | null }
export interface MasteryCell { standard: string; answered: number; percent: number; level: Level }
export interface StudentMastery { userId: string; name: string; cells: MasteryCell[] }
export interface StandardSummary {
  standard: string; answered: number; students: number; percent: number; level: Level;
  mastered: number; developing: number; needsHelp: number; weekly: StandardWeek[];
}
/** {@code cells} of every student follow the order of {@code standards}. */export interface ClassMastery {
  classCode: string; className: string; from: string; to: string;
  minAnswers: number; masteredAt: number; needsHelpBelow: number;
  standards: StandardSummary[]; students: StudentMastery[];
  /** Each code's text from a standard set, when one has it. */
  texts?: Record<string, StandardText>;
}
/** `due`: New gaps run N16 — one of this standard's questions is due now for the student's spaced review. */
export interface StandardLine { standard: string; answered: number; percent: number; level: Level; weekly: StandardWeek[]; due: boolean }
export interface StudentStandards {
  userId: string; name: string; from: string; to: string;
  minAnswers: number; masteredAt: number; needsHelpBelow: number; standards: StandardLine[];
  texts?: Record<string, StandardText>;
}

export interface UsageKpis {
  teachersRegistered: number; teachersActive: number; teachersAdopted: number; teachersNeverUsed: number;
  studentsRegistered: number; studentsActive: number;
  /** Written, made with AI or copied by staff; practice sets IS Quiz builds itself are not counted. */
  quizzesCreated: number; quizzesPublished: number;
}
export interface WeekUsage { weekStart: string; activeTeachers: number; activeStudents: number; games: number; assignments: number; answers: number }
export type Adoption = "ADOPTED" | "OCCASIONAL" | "NEVER";
export interface TeacherUsage {
  userId: string; name: string; quizzesCreated: number; games: number; assignments: number; activeWeeks: number;
  lastActiveAt: string | null; lastSignInAt: string | null; status: Adoption;
}
export interface TopQuiz { title: string; source: "LIBRARY" | "SCHOOL"; uses: number }
export interface Usage {
  from: string; to: string; adoptionFrom: string; adoptedWeeks: number; windowWeeks: number;
  kpis: UsageKpis; weekly: WeekUsage[]; teachers: TeacherUsage[]; topQuizzes: TopQuiz[];
}

export const LEVEL_LABEL: Record<Level, Phrase> = {
  MASTERED: "Mastered", DEVELOPING: "Developing", NEEDS_HELP: "Needs help", NOT_ENOUGH_DATA: "Not enough data",
};

export const ADOPTION_LABEL: Record<Adoption, string> = {
  ADOPTED: "Uses it regularly", OCCASIONAL: "Uses it now and then", NEVER: "Never used it",
};

/** The first of a week as people read it: "2 Nov". Parsed as a plain date so a time zone never moves the day. */
export function weekLabel(iso: string, say: Say = english): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(say.tag, { day: "numeric", month: "short" });
}

/** The rule behind the levels, in words, for the page to show (the numbers come from the API). */
export function levelRule(r: { minAnswers: number; masteredAt: number; needsHelpBelow: number }, say: Say = english): string {
  return say("Mastered is {mastered}% or more of answers fully right, needs help is under {help}%, and anything in between is developing. A level needs at least {n} answers on the standard, so a few answers never label a student.",
    { mastered: r.masteredAt, help: r.needsHelpBelow, n: r.minAnswers });
}

/** The weekly percents that exist, for a small trend line (quiet weeks left out). */
export function sparkValues(weeks: { percent: number | null }[]): number[] {
  return weeks.flatMap((w) => (w.percent === null ? [] : [w.percent]));
}

/** {@code part} of {@code whole} as a whole percent; 0 when there is no whole (no divide by zero). */
export function shareOf(part: number, whole: number): number {
  return whole <= 0 ? 0 : Math.round((100 * part) / whole);
}

/** A "nice" top for a count axis: 1, 2, 5 times a power of ten, never under 1. */
export function niceMax(value: number): number {
  if (!(value > 1)) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  for (const step of [1, 2, 5, 10]) if (value <= step * pow) return step * pow;
  return 10 * pow;
}

/** "3 of 4 weeks" style text for how often a teacher was active. */
export function activeWeeksText(active: number, window: number): string {
  return active + " of " + window + (window === 1 ? " week" : " weeks");
}
