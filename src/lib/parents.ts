import { isoDay } from "@/lib/reports";
import { type Phrase, type Say } from "@/lib/say";
import type { Level } from "@/lib/trends";

/** Parent accounts: what the API gives a parent about their own child, and who a school admin has linked to a student. */
export interface ParentChild { id: string; name: string; grade: number | null }

/** {@code on}: the school has parent accounts switched on; while it is off there are no children here. */
export interface ParentChildren { on: boolean; children: ParentChild[] }

export interface ChildProgress {
  child: ParentChild;
  from: string;
  to: string;
  /** {@code minutes}: the time between answers, added up by the API. */
  summary: { sessions: number; answers: number; percent: number; recentPercent: number; minutes: number; days: number };
  /** {@code percent}: null in a week with no scored answer. */
  weeks: { weekStart: string; sessions: number; percent: number | null }[];
  timeline: { source: "GAME" | "ASSIGNMENT"; title: string; at: string; className: string | null; answers: number; percent: number }[];
  standards: { code: string; text: string | null; answered: number; percent: number; level: Level }[];
}

/**
 * The signed-in pages a parent has: the one about their child, and their own account. Every other page is for students or
 * staff, and the API refuses its data to a parent, so the frame sends a parent who opens one back home.
 */
export const isParentPage = (path: string) => path === "/home" || path === "/account" || path.startsWith("/account/");

export type ParentState = "JOINED" | "INVITED" | "EXPIRED" | "NOT_INVITED" | "SWITCHED_OFF";

/** A parent linked to a student, for the school admin; the email is masked by the API. */
export interface LinkedParent {
  userId: string;
  name: string;
  email: string;
  state: ParentState;
  invitationId: string | null;
  linkedAt: string;
}

export const PARENT_STATES: Record<ParentState, { words: Phrase; tone: string }> = {
  JOINED: { words: "Joined", tone: "chip-ok" },
  INVITED: { words: "Invited", tone: "chip-warn" },
  EXPIRED: { words: "Invitation expired", tone: "chip-warn" },
  NOT_INVITED: { words: "Not invited now", tone: "chip-warn" },
  SWITCHED_OFF: { words: "Switched off", tone: "" },
};

/** How far back a parent may look; the API takes at most a year. */
export const PERIODS: { days: number; words: Phrase }[] = [
  { days: 30, words: "Last 30 days" },
  { days: 90, words: "Last 90 days" },
  { days: 365, words: "Last 12 months" },
];

export function progressAddress(childId: string, days: number, today: Date = new Date()): string {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return "/api/v1/parent/children/" + childId + "/progress?from=" + isoDay(from) + "&to=" + isoDay(today);
}

/** "45 min", "2 h" or "2 h 5 min". A little time is "under 1 min", so that work done never reads as none. */
export function practiceTime(minutes: number, answers: number, say: Say): string {
  if (minutes < 1) return answers > 0 ? say("under 1 min") : say("{n} min", { n: 0 });
  if (minutes < 60) return say("{n} min", { n: minutes });
  const hours = Math.floor(minutes / 60);
  return minutes % 60 === 0 ? say("{n} h", { n: hours }) : say("{hours} h {n} min", { hours, n: minutes % 60 });
}
