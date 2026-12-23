import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * The collect-and-take games (quiz-docs/docs/consent-gated-games-plan.md C3): the words the screens show for Chest
 * Quest, Code Breaker and Gem Rush. The game server decides every number; this file only reads its `take` field, its
 * `pickAck` and its `picks` message and turns them into text, so the classroom screen and the phones say the same thing.
 *
 * Three rules hold everywhere below, and they are why these games can be played at school at all:
 *   - A take is never aimed at a person. It collects a little from the whole class at once, or from the bank.
 *   - Nobody is ever told whose take it was, or whom it reached. A device learns only its own small change.
 *   - A wrong answer takes nothing away, and no pick ever loses a player what they hold.
 * Nothing in the server's messages names a taker or a giver, so nothing here can either.
 */

export type TakeGame = "CHEST_QUEST" | "CODE_BREAKER" | "GEM_RUSH";

/** What a player holds: gold in Chest Quest, credits in Code Breaker, gems in Gem Rush. */
export type TakeUnit = "gold" | "credits" | "gems";

/** What a pick turned out to be. Chests, then codes, then Gem Rush's three choices. */
export type PickKind =
  | "GOLD_SMALL" | "GOLD_MEDIUM" | "GOLD_LARGE" | "DOUBLE" | "TAKE_SMALL" | "TAKE_BIG"
  | "CRACKED" | "LOCKED"
  | "COLLECT" | "SHIELD" | "TAKE";

const GAMES: TakeGame[] = ["CHEST_QUEST", "CODE_BREAKER", "GEM_RUSH"];
const KINDS: PickKind[] = ["GOLD_SMALL", "GOLD_MEDIUM", "GOLD_LARGE", "DOUBLE", "TAKE_SMALL", "TAKE_BIG", "CRACKED", "LOCKED",
  "COLLECT", "SHIELD", "TAKE"];

/** The last pick a player made, or that opened itself: which question, what it was, what it gave. */
export interface LastPick {
  index: number;
  kind: PickKind;
  gained: number;
}

/** A player's own `take` field. It is never sent to a plain-look device (C1.3). */
export interface PlayerTake {
  game: TakeGame;
  unit: TakeUnit;
  holding: number;
  /** What the class's takes collected from this player since their device was last told. */
  given: number;
  /** Gem Rush: a shield is up, and the next take passes this player by. */
  shield: boolean;
  /** The question index of a pick that is waiting, or null. */
  pick: number | null;
  last: LastPick | null;
}

/** The classroom screen's `take` field: totals only. No player is in it. */
export interface ClassTake {
  game: TakeGame;
  unit: TakeUnit;
  /** What the whole class holds. */
  total: number;
  /** The question these picks follow (-1 before the first). */
  index: number;
  waiting: number;
  opened: number;
  /** What this round's takes collected from players. */
  moved: number;
}

/** The server's answer to a pick, sent to that one device. */
export interface PickAck {
  index: number;
  accepted: boolean;
  /** Why a pick was refused, in the server's words when it sent any. */
  message: string | null;
  choice: number;
  kind: PickKind | null;
  gained: number;
  holding: number;
  shield: boolean;
  /** What all three held (chests and codes), so the student sees the other two; null in Gem Rush. */
  reveal: PickKind[] | null;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const whole = (v: unknown): number => Math.max(0, Math.round(num(v)));

function gameOf(v: unknown): TakeGame | null {
  return typeof v === "string" && (GAMES as string[]).includes(v) ? (v as TakeGame) : null;
}

function kindOf(v: unknown): PickKind | null {
  return typeof v === "string" && (KINDS as string[]).includes(v) ? (v as PickKind) : null;
}

/** The unit a game holds, when the server sent none or one this app doesn't know. */
export function unitOf(game: TakeGame): TakeUnit {
  return game === "CHEST_QUEST" ? "gold" : game === "CODE_BREAKER" ? "credits" : "gems";
}

function unitFrom(v: unknown, game: TakeGame): TakeUnit {
  return v === "gold" || v === "credits" || v === "gems" ? v : unitOf(game);
}

/** A game's name, as its mode card has it. */
export function takeGameLabel(game: TakeGame): string {
  return game === "CHEST_QUEST" ? "Chest Quest" : game === "CODE_BREAKER" ? "Code Breaker" : "Gem Rush";
}

/** Is this mode one of the three collect-and-take games? */
export function isTakeGame(mode: unknown): mode is TakeGame {
  return gameOf(mode) !== null;
}

/** Reads a player's own `take` field; null when there is none (any other mode, or a plain-look device). */
export function parsePlayerTake(raw: unknown): PlayerTake | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const game = gameOf(t.game);
  if (!game) return null;
  const last = t.last && typeof t.last === "object" ? (t.last as Record<string, unknown>) : null;
  const lastKind = last ? kindOf(last.kind) : null;
  return {
    game,
    unit: unitFrom(t.unit, game),
    holding: whole(t.holding),
    given: whole(t.given),
    shield: t.shield === true,
    pick: typeof t.pick === "number" && Number.isInteger(t.pick) && t.pick >= 0 ? t.pick : null,
    last: last && lastKind ? { index: num(last.index), kind: lastKind, gained: whole(last.gained) } : null,
  };
}

/** Reads the classroom screen's `take` field; null when there is none. */
export function parseClassTake(raw: unknown): ClassTake | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const game = gameOf(t.game);
  if (!game) return null;
  return {
    game,
    unit: unitFrom(t.unit, game),
    total: whole(t.total),
    index: typeof t.index === "number" && Number.isInteger(t.index) ? t.index : -1,
    waiting: whole(t.waiting),
    opened: whole(t.opened),
    moved: whole(t.moved),
  };
}

/**
 * A `picks` message as it comes in on the classroom screen: the counts move, the game and its unit stay. While picks
 * are still out the server sends the counts alone; what the takes moved and the class's total come once, with the
 * last pick, so no figure on the screen moves with one student's pick.
 */
export function applyPicks(now: ClassTake | null, m: Record<string, unknown>): ClassTake | null {
  if (!now) return now;
  return {
    ...now,
    index: typeof m.index === "number" && Number.isInteger(m.index) ? m.index : now.index,
    waiting: whole(m.waiting),
    opened: whole(m.opened),
    moved: m.moved === undefined ? now.moved : whole(m.moved),
    total: m.total === undefined ? now.total : whole(m.total),
  };
}

/** Reads a `pickAck` message. */
export function parsePickAck(m: Record<string, unknown>): PickAck {
  const reveal = Array.isArray(m.reveal) ? m.reveal.map(kindOf) : null;
  return {
    index: num(m.index),
    accepted: m.accepted === true,
    message: typeof m.message === "string" && m.message ? m.message : typeof m.reason === "string" && m.reason ? m.reason : null,
    choice: num(m.choice),
    kind: kindOf(m.kind),
    gained: whole(m.gained),
    holding: whole(m.holding),
    shield: m.shield === true,
    reveal: reveal && reveal.length === 3 && reveal.every((k): k is PickKind => k !== null) ? reveal : null,
  };
}

/** A player's `take` after an accepted pick: the new holding and shield, the pick no longer waiting. */
export function afterPick(now: PlayerTake, ack: PickAck): PlayerTake {
  if (!ack.accepted || !ack.kind) return now;
  return { ...now, holding: ack.holding, shield: ack.shield, pick: null, last: { index: ack.index, kind: ack.kind, gained: ack.gained } };
}

/** "25 gold", "1 credit", "3 gems". Gold has no plural; the other two do. */
export function amount(n: number, unit: TakeUnit, say: Say = english): string {
  return say(unit === "gold" ? "{n} gold" : unit === "credits" ? (n === 1 ? "{n} credit" : "{n} credits") : n === 1 ? "{n} gem" : "{n} gems",
    { n: n.toLocaleString(pageTag()) });
}

/** What a player holds, for the bar at the top of their screen: "120 gold". */
export function holdingText(t: PlayerTake, say: Say = english): string {
  return amount(t.holding, t.unit, say);
}

/** The heading over a waiting pick. */
export function pickPrompt(game: TakeGame, say: Say = english): string {
  return game === "CHEST_QUEST" ? say("Pick a chest") : game === "CODE_BREAKER" ? say("Guess the code") : say("Make your choice");
}

/** The three buttons of a waiting pick: their name, and one line saying what pressing it does. */
export function pickOptions(game: TakeGame, say: Say = english): { label: string; text: string }[] {
  if (game === "CHEST_QUEST") {
    return [1, 2, 3].map((n) => ({ label: say("Chest {n}", { n }), text: say("Open it and see") }));
  }
  if (game === "CODE_BREAKER") {
    return [1, 2, 3].map((n) => ({ label: say("Code {n}", { n }), text: say("One of the three is right") }));
  }
  return [
    { label: say("Collect"), text: "25 gems" },
    { label: say("Shield"), text: "10 gems, and the next take passes you by" },
    { label: say("Take"), text: say("A little from the whole class") },
  ];
}

/** What one chest or code held, short, for the reveal under each button. */
export function kindLabel(kind: PickKind, say: Say = english): string {
  switch (kind) {
    case "GOLD_SMALL": return say("A little gold");
    case "GOLD_MEDIUM": return say("A good pile of gold");
    case "GOLD_LARGE": return say("A big pile of gold");
    case "DOUBLE": return say("A double");
    case "TAKE_SMALL": return say("A small take");
    case "TAKE_BIG": return say("A big take");
    case "CRACKED": return say("The right code");
    case "LOCKED": return say("Not the code");
    case "COLLECT": return say("Collect");
    case "SHIELD": return say("Shield");
    case "TAKE": return say("A take");
  }
}

/**
 * What a pick gave, in one line for the student who made it. A take says "from the class" and nothing more: the
 * server tells nobody whom it reached, and each of them gave only a little.
 */
export function pickGave(kind: PickKind, gained: number, unit: TakeUnit, say: Say = english): string {
  const got = amount(gained, unit, say);
  switch (kind) {
    case "GOLD_SMALL":
    case "GOLD_MEDIUM":
    case "GOLD_LARGE": return say("A chest of {got}!", { got });
    case "DOUBLE": return say("A double: {got} more", { got });
    case "TAKE_SMALL": return say("A small take: {got} from the class", { got });
    case "TAKE_BIG": return say("A big take: {got} from the class", { got });
    case "CRACKED": return say("That was the code: {got} from the class", { got });
    case "LOCKED": return say("Not the code this time. Nothing lost: what you hold is yours.");
    case "COLLECT": return say("You collected {got}", { got });
    case "SHIELD": return say("Shield up, and {got}. The next take passes you by.", { got });
    case "TAKE": return say("A take: {got} from the class", { got });
  }
}

/** A pick the student left, which opened itself when the class moved on (C3.4). A slow student loses nothing. */
export function openedItself(game: TakeGame, last: LastPick, unit: TakeUnit, say: Say = english): string {
  const what = game === "CHEST_QUEST" ? say("Your chest opened by itself") : game === "CODE_BREAKER" ? say("Your guess was made for you")
    : say("Your gems were collected for you");
  return last.gained > 0 ? `${what}: ${amount(last.gained, unit, say)}` : `${what}. ${say("Nothing lost.")}`;
}

/** What the other two held, once the student has picked; null when the server revealed nothing (Gem Rush). */
export function revealText(game: TakeGame, ack: PickAck, say: Say = english): string | null {
  if (!ack.reveal) return null;
  if (game === "CODE_BREAKER") {
    const right = ack.reveal.indexOf("CRACKED");
    if (right < 0) return null;
    return right === ack.choice ? null : say("The code was number {n}.", { n: right + 1 });
  }
  const others = ack.reveal.filter((_, i) => i !== ack.choice).map((k) => (say.tag ? kindLabel(k, say) : kindLabel(k).toLowerCase()));
  return others.length === 2 ? say("The other two held {a} and {b}.", { a: others[0], b: others[1] }) : null;
}

/**
 * The one quiet line a device shows when the class's takes reached it. It says how much, and never who: nobody knows
 * that, the server included in what it sends.
 */
export function givenLine(t: PlayerTake, say: Say = english): string | null {
  return t.given > 0 ? say("The class's takes collected {got} from you.", { got: amount(t.given, t.unit, say) }) : null;
}

/** The shield mark's words in Gem Rush. */
export function shieldText(t: PlayerTake, say: Say = english): string | null {
  return t.game === "GEM_RUSH" && t.shield ? say("Shield up") : null;
}

/** "Chest Quest · every right answer opens a chest of gold" (lobby). */
export function takeLobbyLine(game: TakeGame, say: Say = english): string {
  return game === "CHEST_QUEST" ? say("Chest Quest · every right answer opens a chest of gold")
    : game === "CODE_BREAKER" ? say("Code Breaker · every right answer earns credits and a guess at the code")
    : say("Gem Rush · every right answer is a choice: collect, shield or take");
}

/** How many picks this round has in all. */
export function picksInAll(t: ClassTake): number {
  return t.waiting + t.opened;
}

/** "12 of 20 picks made". */
export function picksText(t: ClassTake): string {
  const all = picksInAll(t);
  if (all === 0) return "No picks this round";
  const opened = t.opened.toLocaleString(pageTag());
  return all === 1 ? `${opened} of 1 pick made` : `${opened} of ${all.toLocaleString(pageTag())} picks made`;
}

/** "Takes moved 34 gold this round", or that none did. Numbers only. */
export function movedText(t: ClassTake): string {
  return t.moved > 0 ? `Takes moved ${amount(t.moved, t.unit)} this round` : "No takes this round";
}

/**
 * The classroom screen's line after a question: "12 of 20 picks made" while picks are out, then "20 of 20 picks made
 * · takes moved 34 gold this round". What the takes moved is a figure for the whole round, never for one pick.
 */
export function classStatus(t: ClassTake): string {
  if (picksInAll(t) === 0) return "No picks this round · the class holds " + amount(t.total, t.unit);
  if (t.waiting > 0) return picksText(t);
  return `${picksText(t)} · ${t.moved > 0 ? `takes moved ${amount(t.moved, t.unit)} this round` : "no takes this round"}`;
}

/**
 * What the `role="status"` line reads out. It changes twice a round at most (the picks open, the picks are all in), so
 * a screen reader is not told about every single pick. Nobody is named.
 */
export function classAnnouncement(t: ClassTake): string {
  const all = picksInAll(t);
  if (all === 0) return `No picks this round. The class holds ${amount(t.total, t.unit)}.`;
  if (t.waiting > 0) return `${all.toLocaleString(pageTag())} ${all === 1 ? "pick" : "picks"} to make this round.`;
  return `All ${all.toLocaleString(pageTag())} ${all === 1 ? "pick is" : "picks are"} in. ${movedText(t)}. The class holds ${amount(t.total, t.unit)}.`;
}

/** The end of the game: what the class holds between them. No taker, no giver. */
export function classOutcome(t: ClassTake): string {
  return `The class finished with ${amount(t.total, t.unit)} between them.`;
}

/** The three facts the classroom board shows, each a number with its label. */
export function classFacts(t: ClassTake): { label: string; value: string }[] {
  const all = picksInAll(t);
  return [
    { label: "The class holds", value: amount(t.total, t.unit) },
    { label: "Picks made", value: all === 0 ? "None this round" : `${t.opened.toLocaleString(pageTag())} of ${all.toLocaleString(pageTag())}` },
    { label: "Moved by takes this round", value: t.waiting > 0 ? "When every pick is in" : amount(t.moved, t.unit) },
  ];
}
