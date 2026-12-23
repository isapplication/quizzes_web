/**
 * Part run P12: last year's level beside this year's. The same mastery report is asked for the period just before the one
 * shown (a year before a year), and each skill shows both, so what a student mastered last year is not lost in a new one.
 * Pure, so it is tested.
 */
import { english, type Say } from "./say";
import { LEVEL_LABEL, type StandardLine } from "./trends";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The period of the same length ending the day before {@code from}; null for dates that are not days. */
export function previousRange(from: string, to: string): { from: string; to: string } | null {
  const f = Date.parse(from + "T00:00:00Z");
  const t = Date.parse(to + "T00:00:00Z");
  if (Number.isNaN(f) || Number.isNaN(t) || t < f) return null;
  const end = f - DAY;
  return { from: iso(end - (t - f)), to: iso(end) };
}

/** "Developing, 62%" for last year's line of a skill, or "Not answered" when there was none. */
export function lastYearText(line: StandardLine | undefined, say: Say = english): string {
  if (!line) return say("Not answered");
  if (line.level === "NOT_ENOUGH_DATA") return say(LEVEL_LABEL.NOT_ENOUGH_DATA);
  return say(LEVEL_LABEL[line.level]) + ", " + line.percent + "%";
}

/** The skills from last year with no answers this year, in code order: kept so they are not forgotten. */
export function onlyLastYear(now: StandardLine[], before: StandardLine[]): StandardLine[] {
  const seen = new Set(now.map((s) => s.standard));
  return before.filter((s) => !seen.has(s.standard)).sort((a, b) => a.standard.localeCompare(b.standard));
}
