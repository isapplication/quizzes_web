import { type FitBand, fitBand } from "./gameFit";
import type { QType } from "./questionTypes";

/*
 * What a teacher last chose for themselves when they set up a game or wrote a question, for each band of grades. It wins over
 * the band's own defaults (grade-and-course-games-plan.md, step 4). Kept in this browser only, under the teacher's own id;
 * it holds settings and nothing about a student.
 */

export type Places = "GRADE" | "SHOW" | "HIDE";

export interface LastChoices {
  teams?: number;
  hideNames?: boolean;
  places?: Places;
  /** The time for a new question, by its type. */
  seconds?: Partial<Record<QType, number>>;
}

type Store = Pick<Storage, "getItem" | "setItem">;

const key = (userId: string, band: FitBand) => "quiz.lastChoices." + userId + "." + band;

const browser = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function readLastChoices(userId: string | null, grade: number, store: Store | null = browser()): LastChoices {
  if (userId === null) return {};
  try {
    const kept: unknown = JSON.parse(store?.getItem(key(userId, fitBand(grade))) ?? "{}");
    return kept !== null && typeof kept === "object" ? kept as LastChoices : {};
  } catch {
    return {};
  }
}

/** Keeps one more choice beside the ones already there. A browser that stores nothing simply starts from the defaults next time. */
export function rememberChoice(userId: string | null, grade: number, choice: LastChoices, store: Store | null = browser()): void {
  if (userId === null) return;
  const kept = readLastChoices(userId, grade, store);
  try {
    store?.setItem(key(userId, fitBand(grade)), JSON.stringify({ ...kept, ...choice, seconds: { ...kept.seconds, ...choice.seconds } }));
  } catch {
    // Storage is full or blocked.
  }
}
