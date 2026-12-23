import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * Build Together (quiz-docs/docs/build-together-plan.md): the words and sizes the screens show for a team's
 * blocks, the class goal and the badges. The game server decides every block; this file only reads its `build` field
 * and turns it into text and layout, so the classroom screen and the phones say the same thing.
 */

/** What the class goal looks like: a skyline of team buildings, or a vault the whole class opens (gap 45). */
export type BuildTheme = "SKYLINE" | "VAULT" | "CLIMB" | "MARKET" | "TOWER" | StepTheme;

export type BuildGoalLevel = "EASY" | "NORMAL" | "HARD";

export type BuildBadge = "TALLEST" | "MOST_ACCURATE" | "NEVER_MISSED" | "BEST_COMEBACK" | "TEAM_SPIRIT" | "KEPT_BUILDING";

/** One team's building: blocks added by the question that just closed, and its total so far. */
export interface BuildTeam {
  team: number;
  name: string;
  added: number;
  total: number;
  /** At the end only: the team's badge and its words. */
  badge?: BuildBadge;
  badgeLabel?: string;
}

/** The game server's `build` field on state, lobby, closed, result, joined, podium and final. */
export interface BuildState {
  theme: BuildTheme;
  goalLevel: BuildGoalLevel;
  goal: number;
  classTotal: number;
  /** Blocks the class added on the question that just closed (0 in the lobby, after a rejoin, or for a poll). */
  added: number;
  /** The question that just closed added blocks (false for a poll, a slide or a no-points question). */
  scored: boolean;
  reached: boolean;
  teams: BuildTeam[];
}

/** The goal levels a teacher picks from when hosting (B6). */
export const BUILD_GOALS: { value: BuildGoalLevel; label: string; percent: number }[] = [
  { value: "EASY", label: "Easy", percent: 50 },
  { value: "NORMAL", label: "Normal", percent: 70 },
  { value: "HARD", label: "Hard", percent: 85 },
];

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** Reads a `build` field; null when there is none (any other mode) or it is not an object. */
export function parseBuild(raw: unknown): BuildState | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const teams = Array.isArray(b.teams) ? b.teams : [];
  return {
    theme: b.theme === "VAULT" || b.theme === "CLIMB" || b.theme === "MARKET" || b.theme === "TOWER" || isStepTheme(b.theme) ? b.theme : "SKYLINE",
    goalLevel: b.goalLevel === "EASY" || b.goalLevel === "HARD" ? b.goalLevel : "NORMAL",
    goal: Math.max(0, num(b.goal)),
    classTotal: Math.max(0, num(b.classTotal)),
    added: Math.max(0, num(b.added)),
    scored: b.scored === true,
    reached: b.reached === true,
    teams: teams.filter((t): t is Record<string, unknown> => !!t && typeof t === "object").map((t) => ({
      team: num(t.team),
      name: typeof t.name === "string" && t.name ? t.name : "Team " + num(t.team),
      added: Math.max(0, num(t.added)),
      total: Math.max(0, num(t.total)),
      badge: typeof t.badge === "string" ? (t.badge as BuildBadge) : undefined,
      badgeLabel: typeof t.badgeLabel === "string" ? t.badgeLabel : undefined,
    })),
  };
}

export const blocks = (n: number, say: Say = english) => say(n === 1 ? "{n} block" : "{n} blocks", { n: n.toLocaleString(pageTag()) });

/** Blocks the class still needs to reach its goal. */
export function toGo(b: BuildState): number {
  return Math.max(0, b.goal - b.classTotal);
}

/** "Falcons, 23 blocks": every building's label, so colour is never the only cue (B10). */
export function buildingLabel(t: BuildTeam, say: Say = english): string {
  return `${t.name}, ${blocks(t.total, say)}`;
}

/** The classroom screen's line after a question: "+31 blocks this round · 17 to go" (plan section 3). */
export function statusLine(b: BuildState): string {
  const round = b.added > 0 ? `+${blocks(b.added)} this round` : "No new blocks this round";
  return `${round} · ${b.reached ? "the class reached the goal!" : `${toGo(b).toLocaleString(pageTag())} to go`}`;
}

/**
 * What the `role="status"` line reads out after a question: each team's blocks, then the class
 * ("Falcons added 7 blocks, 23 in all. … Class 31 of 48.").
 */
export function announcement(b: BuildState): string {
  const teams = b.teams.map((t) => `${t.name} added ${blocks(t.added)}, ${t.total.toLocaleString(pageTag())} in all.`);
  return [...teams, `Class ${b.classTotal.toLocaleString(pageTag())} of ${b.goal.toLocaleString(pageTag())}.`].join(" ");
}

/** The class progress, short: "31 / 48". */
export function progressText(b: BuildState): string {
  return `${b.classTotal.toLocaleString(pageTag())} / ${b.goal.toLocaleString(pageTag())}`;
}

/** The class outcome at the end (B7): "Your class reached the goal!" or "So close: 42 of 48 blocks". */
export function goalOutcome(b: BuildState, say: Say = english): string {
  return b.reached ? say("Your class reached the goal!") : say("So close: {n} of {goal}", { n: b.classTotal.toLocaleString(pageTag()), goal: blocks(b.goal, say) });
}

/** A player's line after a question: "Your team added 7 blocks" (no blocks: a kind word, never a loss). */
export function teamAddedText(b: BuildState, team: number, say: Say = english): string | null {
  const mine = b.teams.find((t) => t.team === team);
  if (!mine || !b.scored) return null;
  return mine.added > 0 ? say("Your team added {blocks}", { blocks: blocks(mine.added, say) }) : say("No new blocks this time: your building stays as tall");
}

/** What a badge says about the team, for the podium and the phone. */
export function badgeText(badge: BuildBadge | undefined, say: Say = english): string {
  switch (badge) {
    case "TALLEST": return say("the most blocks of any team");
    case "MOST_ACCURATE": return say("the most right answers for the answers given");
    case "NEVER_MISSED": return say("a block on every question");
    case "BEST_COMEBACK": return say("the most blocks in the second half");
    case "TEAM_SPIRIT": return say("the most team members answering");
    default: return say("kept building to the end");
  }
}

/** The most block-units a building is drawn with; above it, each unit stands for several blocks. */
export const MAX_UNITS = 30;

/** The goal line's height in blocks: the goal shared by the teams in play. */
export function goalLineBlocks(b: BuildState): number {
  return b.teams.length === 0 ? b.goal : b.goal / b.teams.length;
}

/**
 * How tall the sky is, in blocks: room above the goal line, and never shorter than the tallest building. The goal line
 * sits at the height each team needs on average ({@link goalLineBlocks}), so the class reaches the goal exactly when
 * its buildings reach the line on average.
 */
export function skyBlocks(b: BuildState): number {
  const tallest = Math.max(0, ...b.teams.map((t) => t.total));
  return Math.max(10, Math.ceil(goalLineBlocks(b) * 1.25), tallest);
}

/** The goal line's height as a share (0 to 100) of the sky. */
export function goalLinePercent(b: BuildState): number {
  return Math.min(100, (goalLineBlocks(b) / skyBlocks(b)) * 100);
}

/** A building's height as a share (0 to 100) of the sky. */
export function heightPercent(total: number, b: BuildState): number {
  return Math.min(100, (total / skyBlocks(b)) * 100);
}

/**
 * The block-units a building is drawn with: {@code old} already standing, {@code fresh} just added (lit, and dropped
 * in where motion is welcome). Each unit is {@code per} blocks, so a long game never draws hundreds of slivers.
 */
export function blockUnits(t: BuildTeam, b: BuildState): { old: number; fresh: number; per: number } {
  const per = Math.max(1, Math.ceil(skyBlocks(b) / MAX_UNITS));
  const all = Math.ceil(t.total / per);
  // Blocks just added always light at least one unit, even when a unit stands for more blocks than were added.
  const before = Math.min(Math.ceil((t.total - t.added) / per), t.added > 0 ? Math.max(0, all - 1) : all);
  return { old: before, fresh: all - before, per };
}

/** When each team's "block" sound plays after a question (ms), one after another, for teams that added blocks (B11). */
export function blockCueTimes(b: BuildState, spreadMs = 2000): number[] {
  const adding = b.teams.filter((t) => t.added > 0).length;
  if (adding === 0) return [];
  const step = Math.min(400, spreadMs / adding);
  return Array.from({ length: adding }, (_, i) => Math.round(i * step));
}

/** "Build Together · Goal: 48 blocks (Normal, 70%)" (lobby). */
export function lobbyLine(b: BuildState): string {
  const level = BUILD_GOALS.find((g) => g.value === b.goalLevel) ?? BUILD_GOALS[1];
  return `Build Together · Goal: ${blocks(b.goal)} (${level.label}, ${level.percent}%)`;
}

/** The locks on the vault (gap 45): ten, and the share of the class goal reached opens that many. */
export const VAULT_LOCKS = 10;

export function vaultLocksOpen(b: BuildState): number {
  if (b.goal <= 0) return 0;
  return Math.min(VAULT_LOCKS, Math.floor((Math.max(0, b.classTotal) / b.goal) * VAULT_LOCKS));
}

/** "4 of 10 locks open": what the vault says in words, so the picture is never the only cue. */
export function vaultText(b: BuildState, say: Say = english): string {
  const open = vaultLocksOpen(b);
  return b.reached ? say("The vault is open! The whole class escaped.") : say("{n} of {total} locks open · {left} to go", { n: open, total: VAULT_LOCKS, left: toGo(b).toLocaleString(pageTag()) });
}

/** Team climb (gap 46): how far up the mountain a team is, 0 to 100, against the summit (the class goal share a team could reach). */
export function climbPercent(total: number, b: BuildState): number {
  const summit = Math.max(1, b.goal);
  return Math.max(0, Math.min(100, Math.round((Math.max(0, total) / summit) * 100)));
}

/** "Falcons are 40% of the way up": every trail's label, so colour and position are never the only cue. */
export function climbLabel(t: BuildTeam, b: BuildState, say: Say = english): string {
  return say("{team} are {n}% of the way up", { team: t.name, n: climbPercent(t.total, b) });
}

/** Build and invest (gap 47): a team's coins, one coin per block, and its stall's size from 1 (a table) to 4 (a shop). */
export function stallSize(total: number): 1 | 2 | 3 | 4 {
  const t = Math.max(0, total);
  return t >= 40 ? 4 : t >= 20 ? 3 : t >= 8 ? 2 : 1;
}

const STALLS = ["a table", "a cart", "a stall", "a shop"] as const;

/** "Owls: 24 coins, a stall": the words for each team's market, so the picture is never the only cue. */
export function stallLabel(t: BuildTeam, say: Say = english): string {
  return `${t.name}: ${say(t.total === 1 ? "{n} coin" : "{n} coins", { n: t.total.toLocaleString(pageTag()) })}, ${say(STALLS[stallSize(t.total) - 1])}`;
}

/** Tower defence (gap 48): the wall has ten towers; the share of the class goal reached raises that many. */
export const WALL_TOWERS = 10;

export function towersUp(b: BuildState): number {
  if (b.goal <= 0) return 0;
  return Math.min(WALL_TOWERS, Math.floor((Math.max(0, b.classTotal) / b.goal) * WALL_TOWERS));
}

export function towerText(b: BuildState, say: Say = english): string {
  return b.reached ? say("The wall is complete: the gate is safe!") : say("{n} of {total} towers up · {left} to go", { n: towersUp(b), total: WALL_TOWERS, left: toGo(b).toLocaleString(pageTag()) });
}

/*
 * Seven more themes (gap 67), all our own designs and all one picture of the class goal in ten steps: every right answer,
 * from any team, adds to the same total, and a wrong answer never takes anything away. Nothing is taken from another team.
 */
export type StepTheme = "REEF" | "ORBIT" | "DIVE" | "PYRAMID" | "TREASURE" | "MAP" | "MARBLES";

export const STEPS = 10;

export interface StepLook {
  /** Shown in the host's theme list. */
  menu: string;
  /** What one step is called, singular and plural. */
  step: [string, string];
  /** What each team's share is counted in. */
  unit: [string, string];
  /** The line shown when the goal is reached. */
  done: string;
  /** The picture's name, for screen readers. */
  picture: string;
}

export const STEP_THEMES: Record<StepTheme, StepLook> = {
  REEF: { menu: "Reef: the class brings a coral reef back to life", step: ["coral", "corals"], unit: ["polyp", "polyps"],
    done: "The reef is alive again!", picture: "Coral reef" },
  ORBIT: { menu: "Orbit: the class fuels one rocket", step: ["stage", "stages"], unit: ["litre of fuel", "litres of fuel"],
    done: "The rocket reached orbit!", picture: "Rocket" },
  DIVE: { menu: "Dive: the class fills the air tank for a safe trip", step: ["air bar", "air bars"], unit: ["bubble", "bubbles"],
    done: "The tank is full: the dive is safe!", picture: "Air tank" },
  PYRAMID: { menu: "Pyramid: the class lays stones to reach the top", step: ["level", "levels"], unit: ["stone", "stones"],
    done: "The pyramid is topped out!", picture: "Pyramid" },
  TREASURE: { menu: "Treasure: the class fills one chest", step: ["layer", "layers"], unit: ["gem", "gems"],
    done: "The chest is full!", picture: "Treasure chest" },
  MAP: { menu: "Map: the class lights up a shared map", step: ["region", "regions"], unit: ["lantern", "lanterns"],
    done: "The whole map is lit!", picture: "Map" },
  MARBLES: { menu: "Marbles: every right answer fills the class jar", step: ["row", "rows"], unit: ["marble", "marbles"],
    done: "The jar is full!", picture: "Jar of marbles" },
};

export function isStepTheme(v: unknown): v is StepTheme {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(STEP_THEMES, v);
}

/** How many of the ten steps the class has filled: the share of the goal reached. */
export function stepsDone(b: BuildState): number {
  if (b.goal <= 0) return 0;
  return Math.min(STEPS, Math.floor((Math.max(0, b.classTotal) / b.goal) * STEPS));
}

const noun = (n: number, w: [string, string]): string => (n === 1 ? w[0] : w[1]);

export function stepText(theme: StepTheme, b: BuildState, say: Say = english): string {
  const look = STEP_THEMES[theme];
  if (b.reached) return say.known(look.done);
  const n = stepsDone(b);
  return say("{n} of {total} {steps} done · {left} to go", { n, total: STEPS, steps: say.known(look.step[1]), left: toGo(b).toLocaleString(pageTag()) });
}

export function stepTeamText(theme: StepTheme, t: BuildTeam, say: Say = english): string {
  return `${t.total.toLocaleString(pageTag())} ${say.known(noun(t.total, STEP_THEMES[theme].unit))}`;
}
