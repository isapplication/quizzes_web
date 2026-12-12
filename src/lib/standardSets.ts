/**
 * Standard sets and practice of weak standards (differentiators-wave1-plan.md, F6): the API's shapes, and the few
 * words built from them that more than one page shows.
 */

export interface SetSummary {
  setId: string; name: string; source: "BUILT_IN" | "SCHOOL_IMPORT"; licenceNote: string | null;
  standards: number; importedAt: string; own: boolean;
}
export interface SetRow { code: string; parentCode: string | null; gradeBand: string | null; text: string }
export interface SetProblem { line: number; message: string }
export interface SetImportResult { saved: boolean; setId: string | null; standards: number; problems: SetProblem[]; preview: SetRow[] }
export interface StandardText { code: string; text: string; setName: string; licenceNote: string | null }
export interface PracticeMade { code: string; title: string; students: number; questions: number }

export const SET_TEMPLATE = "code,parent_code,grade_band,text\n"
  + "M.5.1,,5,Read and write decimals to thousandths\n"
  + "M.5.1.a,M.5.1,5,Compare two decimals to thousandths\n";

/** Where a standard's text comes from, shown under it: the set's name, and its licence note when it has one. */
export function sourceLine(t: StandardText): string {
  return t.licenceNote ? t.setName + ". " + t.licenceNote : t.setName;
}

/** What the teacher reads once a practice is made. */
export function practiceLine(m: PracticeMade): string {
  const who = m.students === 1 ? "1 student" : m.students + " students";
  return "“" + m.title + "” is assigned to " + who + ": " + m.questions + " questions. Only those students see it.";
}

/** At most this many standards go into one practice (the API refuses more). */
export const PRACTICE_MAX_STANDARDS = 5;

/** What a teacher is told after making a practice test (gap 33): it goes to the whole class, in test mode. */
export function testLine(m: PracticeMade): string {
  return "“" + m.title + "” is a test for the class (" + m.students + (m.students === 1 ? " student" : " students") + "): "
    + m.questions + " questions, handed in at the end, with no right or wrong shown. Find it in your assignments.";
}

/** A practice test has this many questions at least and at most (the API refuses others). */
export const TEST_SIZES = [10, 15, 20, 25, 30] as const;

/** L2: one standard's result returned by GET /api/v1/assignments/{code}/attempts/me/test-results. */
export interface StandardResult { code: string; correct: number; total: number; level: string }

/** L2: the full per-standard results for a finished practice test. */
export interface TestResultsView {
  title: string; correct: number; total: number;
  byStandard: StandardResult[];
}

/** L2: human-readable label and CSS class for a mastery level returned by the API. */
export function masteryLabel(level: string): { text: string; cls: string } {
  switch (level) {
    case "MASTERED":    return { text: "Mastered",   cls: "mastery-mastered" };
    case "SECURE":      return { text: "Secure",     cls: "mastery-secure" };
    case "DEVELOPING":  return { text: "Developing", cls: "mastery-developing" };
    default:            return { text: "Beginning",  cls: "mastery-beginning" };
  }
}
