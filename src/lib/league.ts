/** Gap 40: the class league. The Quiz API ranks; these only shape what people read. */
export interface LeagueRow { rank: number; code: string; name: string; students: number; score: number }
export interface League { grade: number | null; days: number; minStudents: number; minClasses: number; standings: LeagueRow[]; mine: LeagueRow | null; note: string | null; season?: string; current?: boolean;
  /** New gaps run N7: consecutive seasons (this one included) the class finished first; 0 without one. */
  winStreak?: number }

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return n + "th";
  return n + (["th", "st", "nd", "rd"][n % 10] ?? "th");
}

/** One line about a class's place, for a student. */
export function placeLine(l: League, total?: number): string {
  if (!l.mine) return l.note ?? "Your class is not in a league yet.";
  const of = total ? " of " + total : "";
  return "Your class is " + ordinal(l.mine.rank) + of + " among grade " + l.grade + " classes, with " + l.mine.score + " questions answered per student " + periodText(l) + ".";
}

/** Part run P17: a season is a calendar month. Older answers say "in the last N days". */
export function periodText(l: League): string {
  if (!l.season) return "in the last " + l.days + " days";
  return l.current === false ? "in " + seasonName(l.season) : "so far this month";
}

/** "2026-11" → "November 2026". */
export function seasonName(season: string): string {
  const [y, m] = season.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

/** This month and the 12 before it, newest first, as YYYY-MM. */
export function pastSeasons(now: Date, count = 12): string[] {
  const out: string[] = [];
  for (let i = 0; i <= count; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0"));
  }
  return out;
}

/** New gaps run N7: a class's win streak, in words; empty string when there is none worth a sentence (fewer than 2). */
export function streakLine(l: League): string {
  const n = l.winStreak ?? 0;
  if (n < 2) return "";
  return "🔥 First place " + n + " seasons running.";
}

/** How the score is worked out, in a sentence. */
export const LEAGUE_RULE = "Classes are compared by questions answered per student, not by marks, so every class has the same chance. Each month is a new season.";
