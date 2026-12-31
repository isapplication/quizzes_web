import type { SkillCheck, SkillTry } from "@/lib/skill3d/types";

/*
 * A round of a skill game as the server tells it, the same in homework, in a live game and in the teacher's own try
 * (docs/skill-games-plan.md in quiz-docs). The server decides everything: nothing here knows an answer.
 */

export type SkillGameName =
  | "SHAPE_CODE" | "FRACTION_POUR" | "LINE_HUNTER" | "ATOM_BUILDER" | "LOGIC_LAMP" | "TIME_ORDER" | "WORD_BUILDER"
  | "COLOUR_LAB" | "BALANCE_SCALE" | "ANGLE_LAUNCH" | "COUNT_CUBES" | "CUBE_PATH";

export interface RoundSoFar {
  tries: SkillTry<unknown, unknown>[];
  checks: number;
  mistakes: number;
  solved: boolean;
}

export const NEW_ROUND: RoundSoFar = { tries: [], checks: 0, mistakes: 0, solved: false };

/** The game a question holds, without its secret. */
export interface SkillGameShown {
  name: SkillGameName;
  level: unknown;
  /** Mistakes that cost no marks. */
  freeMistakes: number;
  /** This learner's round so far; missing on a class screen. */
  round?: RoundSoFar;
}

/** What the server says about one check. */
export interface SkillChecked extends SkillCheck<unknown> {
  /** Out of 10; only once it is solved. */
  marks?: number | null;
}

export const FULL_MARKS = 10;
const MARKS_PER_MISTAKE = 2;
const LEAST_MARKS_WHEN_SOLVED = 4;

/** What solving it now would bring. Only to show: the server's SkillRules.marks decides. */
export const marksIfSolvedNow = (mistakes: number, freeMistakes: number): number =>
  Math.max(LEAST_MARKS_WHEN_SOLVED, FULL_MARKS - MARKS_PER_MISTAKE * Math.max(0, mistakes - freeMistakes));
