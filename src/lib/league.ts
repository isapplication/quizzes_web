/** Gap 40: the class league. The Quiz API ranks; these only shape what people read. */
import { english, type Say } from "./say";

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
export function placeLine(l: League, total?: number, say: Say = english): string {
  if (!l.mine) return say.known(l.note ?? "Your class is not in a league yet.");
  const place = say.tag ? l.mine.rank + (total ? "/" + total : "") : ordinal(l.mine.rank) + (total ? " of " + total : "");
  return say("Your class is {place} among grade {grade} classes, with {score} questions answered per student {period}.",
    { place, grade: String(l.grade), score: l.mine.score, period: periodText(l, say) });
}

/** Part run P17: a season is a calendar month. Older answers say "in the last N days". */
export function periodText(l: League, say: Say = english): string {
  if (!l.season) return say("in the last {n} days", { n: l.days });
  return l.current === false ? say("in {month}", { month: seasonName(l.season, say) }) : say("so far this month");
}

/** "2026-11" → "November 2026". */
export function seasonName(season: string, say: Say = english): string {
  const [y, m] = season.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(say.tag, { month: "long", year: "numeric", timeZone: "UTC" });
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
export function streakLine(l: League, say: Say = english): string {
  const n = l.winStreak ?? 0;
  if (n < 2) return "";
  return say("🔥 First place {n} seasons running.", { n });
}

/** How the score is worked out, in a sentence. */
export const LEAGUE_RULE = "Classes are compared by questions answered per student, not by marks, so every class has the same chance. Each month is a new season.";
