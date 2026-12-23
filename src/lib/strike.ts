import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * Strike and Shield (quiz-docs/docs/consent-gated-games-plan.md C5): the words the screens show. The game server
 * decides every block; this file only reads its `strike` field, its `pickAck` and its `picks` message and turns
 * them into text, so the classroom screen and the phones say the same thing.
 *
 * Three rules hold everywhere below, and they are why this game can be played at school at all:
 *   - A strike is never aimed at a person. It reaches every other team's wall at once, and the player chooses no
 *     target.
 *   - Nothing a strike does touches anyone's score, report or grade. Walls only.
 *   - The walls move once a question, when every pick is in, so no wall moves with one student's tap — and a pick
 *     nobody makes opens itself as a shield, so a student who says nothing never strikes anybody.
 * Nothing in the server's messages names a striker, so nothing here can either.
 */

/** What a pick was. */
export type StrikeKind = "STRIKE" | "SHIELD";

/** One team's wall, as every screen may see it. No player is in it. */
export interface Wall {
  team: number;
  name: string;
  /** Blocks still standing, 0 to `of`. */
  wall: number;
  of: number;
  shields: number;
  /** Walls this team has knocked down and banked. */
  walls: number;
}

/** The last pick this device made, or that opened itself. */
export interface LastStrike {
  index: number;
  kind: StrikeKind;
  /** How many walls this strike reached. 0 for a shield. */
  reached: number;
  /** How many of those fell. */
  fell: number;
}

/** A player's own `strike` field. It is never sent to a plain-look device (C1.3). */
export interface PlayerStrike {
  unit: string;
  team: number;
  of: number;
  /** This player's own team's wall, or null before they have a team. */
  wall: number | null;
  shields: number;
  banked: number;
  /** The question index of a pick that is waiting, or null. */
  pick: number | null;
  walls: Wall[];
  last: LastStrike | null;
}

/** The classroom screen's `strike` field: the walls and this question's picks. No player is in it. */
export interface ClassStrike {
  unit: string;
  of: number;
  index: number;
  waiting: number;
  opened: number;
  /** How many strikes landed this question. */
  moved: number;
  walls: Wall[];
}

/** The server's answer to a pick, sent to that one device. No amount is in it: the walls move when every pick is in. */
export interface StrikeAck {
  index: number;
  accepted: boolean;
  /** Why a pick was refused, in the server's words when it sent any. */
  message: string | null;
  choice: number;
  kind: StrikeKind | null;
  /** The pick opened itself, because the question ended with this one still out. */
  auto: boolean;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const whole = (v: unknown): number => Math.max(0, Math.round(num(v)));

function kindOf(v: unknown): StrikeKind | null {
  return v === "STRIKE" || v === "SHIELD" ? v : null;
}

/** Is this mode Strike and Shield? */
export function isStrikeGame(mode: unknown): boolean {
  return mode === "STRIKE_SHIELD";
}

/** The game's name, as its mode card has it. */
export const STRIKE_LABEL = "Strike and Shield";

function wallsOf(raw: unknown, of: number): Wall[] {
  if (!Array.isArray(raw)) return [];
  const walls: Wall[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const w = row as Record<string, unknown>;
    const team = whole(w.team);
    if (team <= 0) continue;
    walls.push({
      team,
      name: typeof w.name === "string" && w.name ? w.name : `Team ${team}`,
      wall: whole(w.wall),
      of: whole(w.of) || of,
      shields: whole(w.shields),
      walls: whole(w.walls),
    });
  }
  return walls;
}

/** Reads a player's own `strike` field; null when there is none (any other mode, or a plain-look device). */
export function parsePlayerStrike(raw: unknown): PlayerStrike | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  if (!Array.isArray(s.walls)) return null;
  const of = whole(s.of) || 10;
  const last = s.last && typeof s.last === "object" ? (s.last as Record<string, unknown>) : null;
  const lastKind = last ? kindOf(last.kind) : null;
  return {
    unit: typeof s.unit === "string" && s.unit ? s.unit : "blocks",
    team: whole(s.team),
    of,
    wall: typeof s.wall === "number" ? whole(s.wall) : null,
    shields: whole(s.shields),
    banked: whole(s.banked),
    pick: typeof s.pick === "number" && Number.isInteger(s.pick) && s.pick >= 0 ? s.pick : null,
    walls: wallsOf(s.walls, of),
    last: last && lastKind
      ? { index: num(last.index), kind: lastKind, reached: whole(last.reached), fell: whole(last.fell) }
      : null,
  };
}

/** Reads the classroom screen's `strike` field; null when there is none. */
export function parseClassStrike(raw: unknown): ClassStrike | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  if (!Array.isArray(s.walls)) return null;
  const of = whole(s.of) || 10;
  return {
    unit: typeof s.unit === "string" && s.unit ? s.unit : "blocks",
    of,
    index: typeof s.index === "number" && Number.isInteger(s.index) ? s.index : -1,
    waiting: whole(s.waiting),
    opened: whole(s.opened),
    moved: whole(s.moved),
    walls: wallsOf(s.walls, of),
  };
}

/**
 * A `picks` message as it comes in on the classroom screen: the counts move while picks are out, and the walls come
 * once, with the last pick, so no wall on the screen moves with one student's tap.
 */
export function applyStrikePicks(now: ClassStrike | null, m: Record<string, unknown>): ClassStrike | null {
  if (!now) return now;
  return {
    ...now,
    index: typeof m.index === "number" && Number.isInteger(m.index) ? m.index : now.index,
    waiting: whole(m.waiting),
    opened: whole(m.opened),
    moved: m.moved === undefined ? now.moved : whole(m.moved),
    walls: m.walls === undefined ? now.walls : wallsOf(m.walls, now.of),
  };
}

/** Reads a `pickAck` message. */
export function parseStrikeAck(m: Record<string, unknown>): StrikeAck {
  return {
    index: num(m.index),
    accepted: m.accepted === true,
    message: typeof m.message === "string" && m.message
      ? m.message
      : typeof m.reason === "string" && m.reason ? m.reason : null,
    choice: num(m.choice),
    kind: kindOf(m.kind),
    auto: m.auto === true,
  };
}

/** A player's `strike` after an accepted pick: the pick is no longer waiting. The walls wait for the rest. */
export function afterStrikePick(now: PlayerStrike, ack: StrikeAck): PlayerStrike {
  if (!ack.accepted || !ack.kind) return now;
  return {
    ...now,
    pick: null,
    last: { index: ack.index, kind: ack.kind, reached: 0, fell: 0 },
  };
}

/** "10 blocks", "1 block". */
export function blocks(n: number): string {
  return `${n.toLocaleString(pageTag())} ${n === 1 ? "block" : "blocks"}`;
}

/** The heading over a waiting pick. */
export const PICK_PROMPT = "Strike, or shield your wall";

/** The two buttons of a waiting pick: their name, and one line saying what pressing it does. */
export const PICK_OPTIONS: { label: string; text: string }[] = [
  { label: "Strike", text: "One block off every other team's wall" },
  { label: "Shield", text: "A shield on your own wall, up to three" },
];

/** What a pick turned out to be, for the student who made it. No other team is named. */
export function strikeGave(ack: StrikeAck, say: Say = english): string {
  if (!ack.accepted || !ack.kind) return say.known(ack.message ?? say("That pick didn't go through."));
  if (ack.kind === "SHIELD") {
    return ack.auto
      ? say("Time was up, so a shield went up on your wall.")
      : say("A shield is going up on your wall.");
  }
  return say("Your strike is on its way to the other walls.");
}

/** What the last move did, once the walls have moved. Teams, never players. */
export function lastMoveText(last: LastStrike | null, say: Say = english): string | null {
  if (!last) return null;
  if (last.kind === "SHIELD") return say("Your shield went up.");
  const n = last.reached;
  if (last.fell > 0) {
    return say(n === 1 ? "Your strike reached one wall, and it came down."
      : last.fell === 1 ? "Your strike reached {n} walls, and one of them came down." : "Your strike reached {n} walls, and {fell} of them came down.",
      { n, fell: last.fell });
  }
  return n === 0 ? say("Your strike had no other wall to reach.") : say(n === 1 ? "Your strike reached one wall." : "Your strike reached {n} walls.", { n });
}

/** The line under the walls on the classroom screen while a question's picks are still out. */
export function waitingText(c: ClassStrike): string {
  if (c.waiting > 0) {
    return `The walls move when every pick is in. ${c.opened} of ${c.opened + c.waiting} picks in.`;
  }
  if (c.opened === 0) return "The walls move when a right answer earns a pick.";
  return c.moved === 0
    ? "Every pick was a shield: no wall moved."
    : `${c.moved === 1 ? "One wall was struck" : `${c.moved} walls were struck`}.`;
}

/** How many of a wall's blocks are standing, how many are shields, and how many gaps, for drawing it. */
export function drawWall(w: Wall): { blocks: number; shields: number; gaps: number } {
  const standing = Math.max(0, Math.min(w.of, w.wall));
  return { blocks: standing, shields: Math.max(0, w.shields), gaps: Math.max(0, w.of - standing) };
}
