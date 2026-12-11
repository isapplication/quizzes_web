/** Gap 34: a student's own learning goals ("reach N percent right on this standard"). The API works out the progress. */
export interface Goal {
  standard: string;
  target: number;
  /** Percent right over the past year; null before any answer on the standard. */
  percent: number | null;
  answered: number;
  reached: boolean;
}

/** The targets a student can choose (the API accepts 50 to 100). */
export const TARGETS = [60, 70, 80, 90, 100] as const;
export const MAX_GOALS = 5;

export function goalText(g: Goal): string {
  if (g.percent === null) return "No answers yet. Aim for " + g.target + "% right.";
  if (g.reached) return "Reached: " + g.percent + "% right (goal " + g.target + "%).";
  return g.percent + "% right so far, " + (g.target - g.percent) + " points to go (goal " + g.target + "%).";
}

/** How full the progress bar is: the percent right as a share of the goal, at most 100. */
export function goalFill(g: Goal): number {
  if (g.percent === null || g.target <= 0) return 0;
  return Math.min(100, Math.round((100 * g.percent) / g.target));
}

/** The standard as the API keeps it: in capitals, without spaces; empty when blank. */
export function cleanStandard(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/** Gap 35: the games a student can pick for a solo practice (the API accepts these). */
export const SOLO_GAMES = [
  { value: "NONE", label: "No game, just questions" },
  { value: "OASIS", label: "Oasis: build as you answer" },
  { value: "PEARL_DIVE", label: "Pearl dive: dive for pearls as you answer" },
  { value: "CARAVAN", label: "Caravan: cross the desert as you answer" },
] as const;

/** Part run P44: {@link SOLO_GAMES} cut down to NONE plus the games the school has not switched off. */
export function allowedSoloGames(schoolArcadeGames: string[]) {
  return SOLO_GAMES.filter((g) => g.value === "NONE" || schoolArcadeGames.includes(g.value));
}
