/** Gap 39: the monthly challenge. The Quiz API counts the answers; these only shape what the student reads. */
import { english, type Say } from "./say";

export interface Earned { month: string; name: string }
export interface Challenge { month: string; name: string; goal: number; answered: number; done: boolean; earned: Earned[];
  /** Part run P11: the month's picture theme (the school's own, or built in). */
  theme?: string }

/** Part run P11: the picture themes a month can have, with their words; each is drawn as a small row of shapes of our own. */
export const CHALLENGE_THEMES: { value: string; label: string; mark: string }[] = [
  { value: "STARS", label: "Stars", mark: "✦ ✧ ✦" },
  { value: "WAVES", label: "Waves", mark: "∿ ∿ ∿" },
  { value: "LEAVES", label: "Leaves", mark: "❦ ❦ ❦" },
  { value: "PEAKS", label: "Peaks", mark: "▲ △ ▲" },
  { value: "LANTERNS", label: "Lanterns", mark: "◈ ◇ ◈" },
  { value: "BOOKS", label: "Books", mark: "▤ ▥ ▤" },
];

/** The theme's row of shapes, or none for an unknown theme. */
export function themeMark(theme: string | undefined): string {
  return CHALLENGE_THEMES.find((t) => t.value === theme)?.mark ?? "";
}

/** Part run P11: one month as a school admin sets it. */
export interface SchoolMonth { month: string; name: string; goal: number; theme: string; custom: boolean }
export interface SchoolMonths { months: SchoolMonth[]; themes: string[]; minGoal: number; maxGoal: number }

/** What is wrong with a month's name or goal before it is sent, or null. The API checks again. */
export function monthProblem(name: string, goal: number, min: number, max: number): string | null {
  const n = name.trim();
  if (!n) return "Give the month a name.";
  if (n.length > 40) return "A month's name is at most 40 characters.";
  if (!/^[\p{L}\p{N} '&-]+$/u.test(n)) return "Use letters, numbers and spaces in the name.";
  if (!Number.isInteger(goal) || goal < min || goal > max) return "Set a goal of " + min + " to " + max + " questions.";
  return null;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-11" as "November 2026"; the text as it came when it is not a month. */
export function monthLabel(month: string, say: Say = english): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  const index = m ? Number(m[2]) - 1 : -1;
  if (!m || index < 0 || index > 11) return month;
  if (say.tag) return new Date(Date.UTC(Number(m[1]), index, 1)).toLocaleDateString(say.tag, { month: "long", year: "numeric", timeZone: "UTC" });
  return MONTHS[index] + " " + m[1];
}

export function challengeText(c: Challenge, say: Say = english): string {
  if (c.done) return say("Done! You answered {n} questions this month.", { n: c.answered });
  const left = c.goal - c.answered;
  return say("{n} of {goal} questions answered. {left} more to finish.", { n: c.answered, goal: c.goal, left });
}

/** How full the bar is, 0 to 100. */
export function challengeFill(c: Pick<Challenge, "goal" | "answered">): number {
  return c.goal <= 0 ? 0 : Math.min(100, Math.round((100 * c.answered) / c.goal));
}
