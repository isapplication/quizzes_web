/** Gap 40: the class league. The Quiz API ranks; these only shape what people read. */
export interface LeagueRow { rank: number; code: string; name: string; students: number; score: number }
export interface League { grade: number | null; days: number; minStudents: number; minClasses: number; standings: LeagueRow[]; mine: LeagueRow | null; note: string | null }

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return n + "th";
  return n + (["th", "st", "nd", "rd"][n % 10] ?? "th");
}

/** One line about a class's place, for a student. */
export function placeLine(l: League, total?: number): string {
  if (!l.mine) return l.note ?? "Your class is not in a league yet.";
  const of = total ? " of " + total : "";
  return "Your class is " + ordinal(l.mine.rank) + of + " among grade " + l.grade + " classes, with " + l.mine.score + " questions answered per student in the last " + l.days + " days.";
}

/** How the score is worked out, in a sentence. */
export const LEAGUE_RULE = "Classes are compared by questions answered per student, not by marks, so every class has the same chance.";
