import { english, type Say } from "./say";

/**
 * Race finish (race-finish-design.md): a Classic, Team or Accuracy game may end with a race of paper boats. The game
 * server draws the result once (libs/scoring/Race.java) and sends it; this file reads that result, stages the boats'
 * movement from it and turns it into words. The middle of the race is staged for the show; the finish order is always the
 * server's. The race changes no points and no rank.
 */

/** The modes a teacher may switch Race finish on for (the server refuses any other). */
export const RACE_MODES = ["CLASSIC", "TEAM", "ACCURACY"] as const;

export const raceAllowed = (mode: string): boolean => (RACE_MODES as readonly string[]).includes(mode);

/** One competitor on the class screen: a player, or a team. {@code place} is null when places are hidden. */
export interface RaceBoat {
  id: string;
  name: string;
  team: number;
  boats: number;
  right: number;
  place: number | null;
  finishMs: number;
}

/** The race as the class screen is told it. */
export interface RaceHost {
  ranked: boolean;
  team: boolean;
  scored: number;
  /** When the countdown began, in the server's clock. */
  startedAt: number;
  countdownMs: number;
  runMs: number;
  settleMs: number;
  /** One number every screen shares, so each wobbles its boats the same way. */
  look: number;
  competitors: RaceBoat[];
  total: number;
  /** Competitors not drawn (more than {@link DRAWN} raced). */
  more: number;
  boats: number;
}

/** The two results at the end: the race's first three (a chance result) and the three with the most right answers. */
export interface RaceSummary {
  ranked: boolean;
  team: boolean;
  scored: number;
  competitors: number;
  winners: { place: number; name: string; boats: number }[];
  knew: { rank: number; name: string; right: number; scored: number }[];
}

/** A phone's own part: boats and right answers, and its place only at the end and only where places are shown. */
export interface RacePhone {
  ranked: boolean;
  team: boolean;
  scored: number;
  boats: number;
  right: number;
  place?: number;
  teamName?: string;
}

/*
 * The four numbers below are the server's, used when a host message leaves them out. Each one must stay equal to its
 * Java constant; sharedConstants.test.ts asserts the values, so a change on either side has to be made on both. This
 * is the only place in the web source that writes them down.
 */

/** A screen draws this many competitors; the rest are summed up in one line (Race.DRAWN). */
export const DRAWN = 30;

/** The gate opens this long after the race starts, and the 3-2-1 runs until then (Race.COUNTDOWN_MS). */
export const COUNTDOWN_MS = 3000;

/** The run, from the gate opening to the last boat over the line (Race.RUN_MS). */
export const RUN_MS = 25000;

/** The short settle after the last boat is home, before the results (Race.SETTLE_MS). */
export const SETTLE_MS = 2000;

const num = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);

export function parseRaceHost(m: unknown): RaceHost | null {
  if (!m || typeof m !== "object") return null;
  const r = m as Record<string, unknown>;
  if (!Array.isArray(r.competitors)) return null;
  return {
    ranked: r.ranked !== false,
    team: r.team === true,
    scored: num(r.scored),
    startedAt: num(r.startedAt),
    countdownMs: num(r.countdownMs, COUNTDOWN_MS),
    runMs: num(r.runMs, RUN_MS),
    settleMs: num(r.settleMs, SETTLE_MS),
    look: num(r.look),
    competitors: (r.competitors as Record<string, unknown>[]).map((c) => ({
      id: String(c.id ?? ""), name: String(c.name ?? ""), team: num(c.team), boats: Math.max(1, num(c.boats, 1)),
      right: num(c.right), place: typeof c.place === "number" ? c.place : null, finishMs: num(c.finishMs, num(r.runMs, RUN_MS)),
    })),
    total: num(r.total, (r.competitors as unknown[]).length),
    more: num(r.more),
    boats: num(r.boats),
  };
}

export function parseRaceSummary(m: unknown): RaceSummary | null {
  if (!m || typeof m !== "object") return null;
  const r = m as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  return {
    ranked: r.ranked !== false,
    team: r.team === true,
    scored: num(r.scored),
    competitors: num(r.competitors),
    winners: list(r.winners).map((w) => ({ place: num(w.place), name: String(w.name ?? ""), boats: num(w.boats, 1) })),
    knew: list(r.knew).map((k) => ({ rank: num(k.rank), name: String(k.name ?? ""), right: num(k.right), scored: num(k.scored) })),
  };
}

export function parseRacePhone(m: unknown): RacePhone | null {
  if (!m || typeof m !== "object") return null;
  const r = m as Record<string, unknown>;
  if (typeof r.boats !== "number") return null;
  return {
    ranked: r.ranked !== false, team: r.team === true, scored: num(r.scored), boats: num(r.boats, 1), right: num(r.right),
    place: typeof r.place === "number" ? r.place : undefined,
    teamName: typeof r.teamName === "string" ? r.teamName : undefined,
  };
}

/** A small stable number from a boat's id and the race's shared look, 0 to 1. */
export function wobbleSeed(id: string, look: number): number {
  let h = (look | 0) ^ 0x9e3779b1;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b) >>> 0;
  return (h % 1000) / 1000;
}

/**
 * How far along the stream a boat is, 0 to 1, {@code t} ms after the gate opens. It is 0 at the start and exactly 1 when
 * the boat's own finish time comes, whatever the wobble, so the order the boats cross the line is the server's order.
 */
export function boatProgress(boat: Pick<RaceBoat, "id" | "finishMs">, t: number, look: number): number {
  if (t <= 0) return 0;
  const s = Math.min(1, t / Math.max(1, boat.finishMs));
  if (s >= 1) return 1;
  const r = wobbleSeed(boat.id, look);
  const sec = t / 1000;
  const wob = Math.sin(sec * 1.3 + r * 6.28) * 0.06 + Math.sin(sec * 0.55 + r * 9) * 0.05;
  return Math.max(0, Math.min(1, s + wob * s * (1 - s) * 4));
}

/** The boat furthest along at {@code t}; null before the gate opens. Ties go to the one drawn first. */
export function leaderAt(boats: RaceBoat[], t: number, look: number): RaceBoat | null {
  let best: RaceBoat | null = null;
  let bestX = -1;
  for (const b of boats) {
    const x = boatProgress(b, t, look);
    if (x > bestX) {
      bestX = x;
      best = b;
    }
  }
  return t > 0 ? best : null;
}

/** The mark of the n-th boat (from 0): one of six colour-and-pattern classes, and a letter, so colour is never the only sign. */
export function markOf(n: number): { cls: string; letter: string } {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmn";
  return { cls: "rf-m" + ((n % 6) + 1), letter: letters[n % letters.length] };
}

/** "1st", "2nd"... as the other screens say a place. */
export const placeWord = (n: number, say: Say = english): string => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return say("{n}th", { n });
  switch (n % 10) {
    case 1: return say("{n}st", { n });
    case 2: return say("{n}nd", { n });
    case 3: return say("{n}rd", { n });
    default: return say("{n}th", { n });
  }
};

export const boatsText = (n: number, say: Say = english): string => say(n === 1 ? "{n} boat" : "{n} boats", { n });

/** The class screen's line under the stream while the boats run. */
export const inFrontLine = (name: string, say: Say = english): string => say("In front: {name}", { name });

/** The class screen's line when the race is over and places are shown. */
export const finishedLine = (winners: { name: string }[], say: Say = english): string =>
  winners.length === 0 ? say("The boats have finished!")
    : say("The boats have finished! {name} came first.", { name: winners[0].name });

/** A phone before and during the race: how many boats, and where they came from. */
export const phoneBoatsLine = (p: RacePhone, say: Say = english): string => {
  const earned = Math.max(0, p.boats - 1);
  return p.team
    ? say("Your team {name} has {boats} (1 free and {earned} for right answers).", { name: p.teamName ?? "", boats: boatsText(p.boats, say), earned })
    : say("You have {boats} (1 free and {earned} for right answers).", { boats: boatsText(p.boats, say), earned });
};

/** A phone at the end: the place, only when it is shown. Right answers always come beside it (see {@link phoneRightLine}). */
export const phonePlaceLine = (p: RacePhone, say: Say = english): string => {
  if (!p.ranked) return say("Every boat made it!");
  if (p.place === undefined) return say("Your boats finished the race!");
  return p.team ? say("Your team's best boat finished {place}.", { place: placeWord(p.place, say) })
    : say("Your best boat finished {place}.", { place: placeWord(p.place, say) });
};

export const phoneRightLine = (p: RacePhone, say: Say = english): string => {
  const right = Number.isInteger(p.right) ? String(p.right) : p.right.toFixed(1);
  return p.team ? say("Your team got {n} of {total} right on average.", { n: right, total: p.scored })
    : say("You got {n} of {total} right.", { n: right, total: p.scored });
};

/** The report's one line (race-finish-design.md section 6). */
export const reportRaceLine = (race: { ranked?: boolean; winner?: string }, say: Say = english): string =>
  race.ranked && race.winner
    ? say("This game ended with a race finish. The race changes no points and no marks. Race winner: {name} (a chance result).", { name: race.winner })
    : say("This game ended with a race finish. The race changes no points and no marks.");
