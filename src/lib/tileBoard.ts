import type { AnswerKey } from "./questionTypes";
import { english, type Say } from "./say";

/**
 * Tile Board: teams take turns to choose a numbered tile on the classroom screen, and no student has a device. The
 * game server decides every turn and every point (libs/scoring/TileBoard.java); this file reads its {@code tiles}
 * field and turns it into words.
 */

/*
 * The four numbers below are the server's, kept here so the screens can say them before a game starts. Each one must
 * stay equal to its Java constant; sharedConstants.test.ts asserts the values, so a change on either side has to be
 * made on both. This is the only place in the web source that writes them down.
 */

/** What a tile is worth in a team's first turn; in its n-th turn, n times this (TileBoard.POINTS). */
export const POINTS = 100;

/** How far the host's plus and minus move a team's score (TileBoard.ADJUST). */
export const ADJUST = 50;

/** The boards a teacher can choose (TileBoard.SIZES), and the one chosen to start with (TileBoard.DEFAULT_SIZE). */
export const TILE_SIZES = [{ value: 6, label: "Quick" }, { value: 12, label: "Best for most" }, { value: 20, label: "Long" }] as const;
export const DEFAULT_TILES = 12;

export interface TileTeam {
  team: number;
  name: string;
  /** Null while the scores are covered. */
  score: number | null;
}

/** A played tile. {@code stealer}: the team that tried to steal it, 0 for none. */
export interface TilePlay {
  tile: number;
  team: number;
  round: number;
  correct: boolean;
  points: number;
  stealer: number;
  stolenPoints: number;
}

/** The tile whose question is open. */
export interface OpenTile {
  tile: number;
  team: number;
  round: number;
  worth: number;
  answered: boolean;
  /** The first answer was wrong, and the next team may take the offer to steal. */
  offered: boolean;
  stealing: boolean;
  stealer: number;
  stealWorth: number;
  /** The choices already tried. */
  tried: number[];
}

/** A question a team missed, for the end of the game. */
export interface MissedTile {
  tile: number;
  text: string;
  qtype: string;
  choices: string[];
  correctIndexes: number[];
  key?: AnswerKey;
  explanation?: string | null;
}

export interface Tiles {
  /** Turns for each team. */
  each: number;
  count: number;
  teams: TileTeam[];
  covered: boolean;
  steal: boolean;
  /** Whose turn it is; null once every tile is played. */
  turn: { team: number; round: number; worth: number } | null;
  plays: TilePlay[];
  open: OpenTile | null;
  missed: MissedTile[];
}

/** The server's {@code tiles} field, or null for any other game. */
export function parseTiles(value: unknown): Tiles | null {
  if (!value || typeof value !== "object") return null;
  const t = value as Partial<Tiles>;
  if (!Array.isArray(t.teams) || !Number(t.count)) return null;
  return {
    each: Number(t.each), count: Number(t.count), teams: t.teams, covered: t.covered === true, steal: t.steal === true,
    turn: t.turn ?? null, plays: t.plays ?? [], open: t.open ? { ...t.open, tried: t.open.tried ?? [] } : null, missed: t.missed ?? [],
  };
}

export const teamName = (t: Tiles, team: number) => t.teams.find((x) => x.team === team)?.name ?? "";

/** What a team's badge shows: the first letter of its name. */
export const teamInitial = (name: string) => ([...name.trim()][0] ?? "?").toUpperCase();

/** How many tiles are really used: every team gets the same number of turns, so some may be left over. */
export function fairBoard(questions: number, size: number, teams: number): { each: number; count: number } {
  const each = Math.floor(Math.min(questions, size) / teams);
  return { each, count: each * teams };
}

/** Three columns up to 6 tiles, four up to 12, then five. */
export const columns = (count: number) => (count <= 6 ? 3 : count <= 12 ? 4 : 5);

/** The team a played tile belongs to on the board, and how it went. */
export function outcome(p: TilePlay): { team: number; how: "right" | "part" | "stole" | "missed" } {
  if (p.correct) return { team: p.team, how: "right" };
  if (p.stolenPoints > 0) return { team: p.stealer, how: "stole" };
  return { team: p.team, how: p.points > 0 ? "part" : "missed" };
}

/** A played tile in words, with what pressing it does. */
export function playedLabel(t: Tiles, p: TilePlay, say: Say = english): string {
  const { team, how } = outcome(p);
  const gaps = { n: p.tile + 1, team: teamName(t, team) };
  return how === "right" ? say("Tile {n}: {team} got it right. Undo it", gaps)
    : how === "stole" ? say("Tile {n}: {team} stole it. Undo it", gaps)
    : how === "part" ? say("Tile {n}: {team} got part of it right. Undo it", gaps)
    : say("Tile {n}: {team} missed it. Undo it", gaps);
}

/** What the tile was worth in the end, for the line above the explanation. */
export function resultLine(t: Tiles, p: TilePlay, say: Say = english): string {
  const { team, how } = outcome(p);
  const name = teamName(t, team);
  return how === "right" ? say("Right! {n} points for {team}", { n: p.points, team: name })
    : how === "stole" ? say("Stolen! {n} points for {team}", { n: p.stolenPoints, team: name })
    : how === "part" ? say("Partly right: {n} points for {team}", { n: p.points, team: name })
    : say("No points this time");
}

export interface PlacedTeam extends TileTeam { rank: number; score: number }

/** The teams from first to last; teams level on points share a place. */
export function places(t: Tiles): PlacedTeam[] {
  const teams = t.teams.map((x) => ({ ...x, score: x.score ?? 0 })).sort((a, b) => b.score - a.score || a.team - b.team);
  return teams.map((x) => ({ ...x, rank: 1 + teams.filter((y) => y.score > x.score).length }));
}

/** "Comets win!", or every team on top when they are level. */
export function winLine(t: Tiles, say: Say = english): string {
  const top = places(t).filter((x) => x.rank === 1).map((x) => x.name);
  if (top.length === 1) return say("{team} win!", { team: top[0] });
  return say("A tie: {teams}!", { teams: new Intl.ListFormat(say.tag ?? "en", { type: "conjunction" }).format(top) });
}
