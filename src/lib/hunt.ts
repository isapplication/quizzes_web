import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * Fossil Hunt (quiz-docs/docs/consent-gated-games-plan.md C4): the words the screens show, and how the game server's
 * messages are read. The server decides every number, every name and every card; this file only reads its `hunt`
 * field, its `pickAck`, its `picks` and its `reveal` (C4.6) and turns them into text, so the classroom screen and the
 * phones say the same thing.
 *
 * Four rules hold everywhere below, and they are why this game can be played at school at all:
 *   - A guess is about a dinosaur name, never a classmate. No message carries a student's name or id beside a dinosaur,
 *     so nothing here can put one there.
 *   - The Trickster is a card the game dealt for one round, like a part in a play. It is never something about the
 *     child who holds it, and a Trickster who is found loses only the painted fossils, never a dig.
 *   - Guesses stay secret until the round ends. Nothing says who guessed, which dinosaur a guess named, or how many
 *     guesses fell on an ordinary digger: the reveal gives the number of right guesses and no more.
 *   - A wrong guess is never shamed, and a wrong answer takes nothing away.
 */

/** The card a player holds for one round. */
export type HuntCard = "DIGGER" | "TRICKSTER";

/** What a pick turned out to be. */
export type HuntKind = "DIG" | "PAINT" | "GUESS";

/** The only thing held in this game. */
export type HuntUnit = "fossils";

/** The mode's name, as its card has it. */
export const HUNT_LABEL = "Fossil Hunt";

/** An ordinary dig is never more than this (C4.2), which is the class's one clue. */
export const DIG_MOST = 30;

/** What "Dig and paint" sets aside each time (C4.2). */
export const PAINT_EACH = 15;

/** What a right guess earns at the reveal (C4.3). */
export const GUESS_BONUS = 40;

const KINDS: HuntKind[] = ["DIG", "PAINT", "GUESS"];

/** One dinosaur on the dig site: its name, its digs and its pile this round. No student is in it. */
export interface SiteRow {
  key: string;
  name: string;
  digs: number;
  pile: number;
}

/** A guess: the dinosaur it names. */
export interface HuntGuess {
  key: string;
  name: string;
}

/** The last pick a player made, or that opened itself. */
export interface HuntLast {
  index: number;
  kind: HuntKind;
  gained: number;
}

/** One Trickster dinosaur at the reveal. `painted` comes to the classroom screen only; null where it was not sent. */
export interface RevealedTrickster {
  key: string;
  name: string;
  found: boolean;
  painted: number | null;
}

/** What the reveal means for the one device it was sent to. */
export interface OwnReveal {
  card: HuntCard | null;
  name: string | null;
  guess: (HuntGuess & { right: boolean }) | null;
  /** What the reveal added to this holding: a right guess, or a Trickster's paint that was not found. */
  gained: number;
  /** A found Trickster's paint, which is never added. */
  crumbled: number;
  holding: number;
}

/** A round's reveal. `own` is on a player's device only; the classroom screen's has none. */
export interface HuntReveal {
  round: number;
  tricksters: RevealedTrickster[];
  /** How many guesses were made, and how many named a Trickster. Never whose, and never which other dinosaur. */
  guesses: number;
  right: number;
  own: OwnReveal | null;
}

/** A player's own `hunt` field. It is never sent to a plain-look device (C1.3). */
export interface PlayerHunt {
  unit: HuntUnit;
  holding: number;
  round: number;
  /** This player's own dinosaur for the round, and their card; null between rounds. */
  key: string | null;
  name: string | null;
  card: HuntCard | null;
  /** A Trickster's painted fossils set aside so far this round. */
  painted: number;
  /** The guess that stands, or null. */
  guess: HuntGuess | null;
  /** The question index of a pick that is waiting, or null. */
  pick: number | null;
  last: HuntLast | null;
  site: SiteRow[];
  /** On the last message of a game that ended inside a round: that round's reveal. */
  reveal: HuntReveal | null;
}

/** The classroom screen's `hunt` field. */
export interface ClassHunt {
  unit: HuntUnit;
  /** What the whole class holds. */
  total: number;
  round: number;
  /** The question these picks follow (-1 before the first). */
  index: number;
  waiting: number;
  opened: number;
  /** The closed question is the round's last. */
  ends: boolean;
  /** The round's reveal has been sent. */
  revealed: boolean;
  site: SiteRow[];
  reveal: HuntReveal | null;
}

/** The server's answer to a pick, sent to that one device. */
export interface HuntAck {
  index: number;
  accepted: boolean;
  /** Why a pick was refused, in the server's words when it sent any. */
  message: string | null;
  choice: number;
  kind: HuntKind | null;
  /** What the dig added (0 for a guess). */
  gained: number;
  holding: number;
  painted: number;
  guess: HuntGuess | null;
  /** Nobody pressed it: it opened itself as a dig when the class moved on. */
  auto: boolean;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const whole = (v: unknown): number => Math.max(0, Math.round(num(v)));
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
/**
 * A dinosaur's key, as the game server sends it: a whole number. It is kept as text here, because it is only ever
 * compared and used as a React key, and sent back as a number.
 */
const keyOf = (v: unknown): string | null => {
  if (typeof v === "number") return Number.isInteger(v) && v > 0 ? String(v) : null;
  return typeof v === "string" && /^\d{1,6}$/.test(v.trim()) ? v.trim() : null;
};

const indexOf = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

function cardOf(v: unknown): HuntCard | null {
  return v === "DIGGER" || v === "TRICKSTER" ? v : null;
}

function kindOf(v: unknown): HuntKind | null {
  return typeof v === "string" && (KINDS as string[]).includes(v) ? (v as HuntKind) : null;
}

/** Is this `pickAck` kind one of Fossil Hunt's? The collect-and-take games answer picks on the same message. */
export function isHuntKind(v: unknown): v is HuntKind {
  return kindOf(v) !== null;
}

/** Is this mode Fossil Hunt? */
export function isHuntGame(mode: unknown): boolean {
  return mode === "FOSSIL_HUNT";
}

/** Reads the dig site: the rows that have a key and a name, in the order the server sent them. */
export function parseSite(raw: unknown): SiteRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: SiteRow[] = [];
  for (const r of raw) {
    const o = obj(r);
    const key = o ? keyOf(o.key) : null;
    const name = o ? text(o.name) : null;
    if (o && key && name) rows.push({ key, name, digs: whole(o.digs), pile: whole(o.pile) });
  }
  return rows;
}

function parseGuess(raw: unknown): HuntGuess | null {
  const o = obj(raw);
  const key = o ? keyOf(o.key) : null;
  const name = o ? text(o.name) : null;
  return key && name ? { key, name } : null;
}

function parseLast(raw: unknown): HuntLast | null {
  const o = obj(raw);
  const kind = o ? kindOf(o.kind) : null;
  return o && kind ? { index: num(o.index), kind, gained: whole(o.gained) } : null;
}

function parseOwn(raw: unknown): OwnReveal | null {
  const o = obj(raw);
  if (!o) return null;
  const guess = parseGuess(o.guess);
  return {
    card: cardOf(o.card),
    name: text(o.name),
    guess: guess ? { ...guess, right: obj(o.guess)?.right === true } : null,
    gained: whole(o.gained),
    crumbled: whole(o.crumbled),
    holding: whole(o.holding),
  };
}

/**
 * Reads a reveal, from a `reveal` message or from a `hunt` field's `reveal`. Only the dinosaurs, the two counts and
 * this device's own outcome are kept: anything else a message might carry is dropped here, so it can't be drawn.
 */
export function parseReveal(raw: unknown): HuntReveal | null {
  const o = obj(raw);
  if (!o) return null;
  const tricksters: RevealedTrickster[] = [];
  for (const t of Array.isArray(o.tricksters) ? o.tricksters : []) {
    const row = obj(t);
    const key = row ? keyOf(row.key) : null;
    const name = row ? text(row.name) : null;
    if (row && key && name) {
      tricksters.push({ key, name, found: row.found === true, painted: row.painted === undefined || row.painted === null ? null : whole(row.painted) });
    }
  }
  const guesses = whole(o.guesses);
  return { round: whole(o.round), tricksters, guesses, right: Math.min(whole(o.right), guesses), own: parseOwn(o.own) };
}

/** Reads a player's own `hunt` field; null when there is none (any other mode, or a plain-look device). */
export function parsePlayerHunt(raw: unknown): PlayerHunt | null {
  const h = obj(raw);
  if (!h) return null;
  return {
    unit: "fossils",
    holding: whole(h.holding),
    round: whole(h.round),
    key: keyOf(h.key),
    name: text(h.name),
    card: cardOf(h.card),
    painted: whole(h.painted),
    guess: parseGuess(h.guess),
    pick: indexOf(h.pick),
    last: parseLast(h.last),
    site: parseSite(h.site),
    reveal: parseReveal(h.reveal),
  };
}

/**
 * The hunt a device may draw. A plain-look device (C1.3) is sent no `hunt` at all, and this guard keeps it that way
 * whatever arrives: it draws the ordinary quiz, never a dinosaur name, a card or a reveal, and no word about why.
 */
export function huntFor(plain: boolean, hunt: PlayerHunt | null): PlayerHunt | null {
  return plain ? null : hunt;
}

/** Reads the classroom screen's `hunt` field; null when there is none. */
export function parseClassHunt(raw: unknown): ClassHunt | null {
  const h = obj(raw);
  if (!h) return null;
  const revealed = h.revealed === true;
  return {
    unit: "fossils",
    total: whole(h.total),
    round: whole(h.round),
    index: typeof h.index === "number" && Number.isInteger(h.index) ? h.index : -1,
    waiting: whole(h.waiting),
    opened: whole(h.opened),
    ends: h.ends === true,
    revealed,
    site: parseSite(h.site),
    // The last reveal is shown only while it is this round's: a reveal left over from the round before is not.
    reveal: revealed ? parseReveal(h.reveal) : null,
  };
}

/**
 * A `picks` message as it comes in on the classroom screen. While picks are out the counts come alone; the dig site and
 * the class's total come once, when every pick is in, so no pile on the screen moves with one student's tap.
 */
export function applyHuntPicks(now: ClassHunt | null, m: Record<string, unknown>): ClassHunt | null {
  if (!now) return now;
  return {
    ...now,
    index: typeof m.index === "number" && Number.isInteger(m.index) ? m.index : now.index,
    waiting: whole(m.waiting),
    opened: whole(m.opened),
    site: Array.isArray(m.site) ? parseSite(m.site) : now.site,
    total: m.total === undefined ? now.total : whole(m.total),
  };
}

/** A `reveal` message on the classroom screen: the round is revealed, with the site and the total as they now stand. */
export function applyHuntReveal(now: ClassHunt | null, m: Record<string, unknown>): ClassHunt | null {
  const reveal = parseReveal(m);
  if (!now || !reveal) return now;
  return {
    ...now,
    revealed: true,
    reveal: { ...reveal, own: null },
    site: Array.isArray(m.site) ? parseSite(m.site) : now.site,
    total: m.total === undefined ? now.total : whole(m.total),
  };
}

/** Reads a `pickAck` message of this game. */
export function parseHuntAck(m: Record<string, unknown>): HuntAck {
  return {
    index: num(m.index),
    accepted: m.accepted === true,
    message: text(m.message) ?? text(m.reason),
    choice: num(m.choice),
    kind: kindOf(m.kind),
    gained: whole(m.gained),
    holding: whole(m.holding),
    painted: whole(m.painted),
    guess: parseGuess(m.guess),
    auto: m.auto === true,
  };
}

/** A player's `hunt` after an accepted pick: the new holding, paint and guess, and the pick no longer waiting. */
export function afterHuntPick(now: PlayerHunt, ack: HuntAck): PlayerHunt {
  if (!ack.accepted || !ack.kind) return now;
  return {
    ...now,
    holding: ack.holding,
    painted: ack.painted,
    // The round's last guess counts: a dig leaves an earlier guess standing, as the server says in `guess`.
    guess: ack.guess,
    pick: now.pick === ack.index ? null : now.pick,
    last: { index: ack.index, kind: ack.kind, gained: ack.gained },
  };
}

/** A player's `hunt` after the reveal: the round is over, so nothing waits and the paint is settled either way. */
export function afterHuntReveal(now: PlayerHunt, reveal: HuntReveal): PlayerHunt {
  return { ...now, holding: reveal.own ? reveal.own.holding : now.holding, pick: null, painted: 0, guess: null };
}

/** "25 fossils", "1 fossil". */
export function fossils(n: number, say: Say = english): string {
  return say(n === 1 ? "{n} fossil" : "{n} fossils", { n: n.toLocaleString(pageTag()) });
}

/** "3 digs", "1 dig". */
export function digsText(n: number, say: Say = english): string {
  return say(n === 1 ? "{n} dig" : "{n} digs", { n: n.toLocaleString(pageTag()) });
}

/** What a player holds, for the bar at the top of their screen: "120 fossils". */
export function huntHoldingText(h: PlayerHunt, say: Say = english): string {
  return fossils(h.holding, say);
}

/** "Fossil Hunt · …" (lobby). */
export function huntLobbyLine(say: Say = english): string {
  return `${HUNT_LABEL} · ${say("every right answer is a dig, and each round one dinosaur holds the Trickster card")}`;
}

/** The words before a player's dinosaur name, which the screen puts in bold after them. */
export const YOU_ARE = "This round you are";

/** A player's card in one line. It is a card the game dealt, said as that and never as something about the player. */
export function cardLine(card: HuntCard | null, say: Say = english): string | null {
  if (card === "DIGGER") return say("You are a digger.");
  if (card === "TRICKSTER") return say("You hold the Trickster card this round.");
  return null;
}

/** What the card means, in one more line. */
export function cardAbout(card: HuntCard | null, say: Say = english): string | null {
  if (card === "DIGGER") return say("One dinosaur on the dig site holds the Trickster card. Dig for fossils, or guess which one.");
  if (card === "TRICKSTER") {
    return say("The game dealt it to you, and it moves to someone else next round. Dig as usual, or dig and paint for {n} more fossils that count if your dinosaur is not found.", { n: PAINT_EACH });
  }
  return null;
}

/**
 * For a player who joined after the round was dealt: they have no dinosaur until the next round, so there is nothing
 * to guess with and their pick is a dig.
 */
export function noCardNote(say: Say = english): string {
  return say("You join the dig site when the next round starts. Until then your pick is a dig.");
}

/** The heading over a waiting pick. */
export function huntPrompt(say: Say = english): string {
  return say("Make your pick");
}

/**
 * The buttons of a waiting pick, in the order the server numbers them: 0, then 1. A player with no card yet (they
 * joined after the round was dealt) has the dig alone.
 */
export function huntOptions(card: HuntCard | null, say: Say = english): { label: string; text: string }[] {
  const dig = { label: say("Dig"), text: say("10 to {n} fossils", { n: DIG_MOST }) };
  if (card === null) return [dig];
  if (card === "TRICKSTER") {
    return [dig, { label: say("Dig and paint"), text: say("The dig, and {n} painted fossils set aside until the reveal", { n: PAINT_EACH }) }];
  }
  return [dig, { label: say("Guess the Trickster"), text: say("Name a dinosaur, in place of this dig") }];
}

/** The dinosaurs a player may guess: everyone on the site but their own. */
export function guessTargets(h: PlayerHunt): SiteRow[] {
  return h.site.filter((r) => r.key !== h.key);
}

/** The heading over the list of dinosaurs. */
export function guessPrompt(say: Say = english): string {
  return say("Which dinosaur holds the Trickster card?");
}

/** "3 digs · 70 fossils", under a dinosaur's name. */
export function siteRowText(r: SiteRow, say: Say = english): string {
  return `${digsText(r.digs, say)} · ${fossils(r.pile, say)}`;
}

/** The clue, said the same way on every screen. */
export function digHint(say: Say = english): string {
  return say("An ordinary dig is never more than {n} fossils.", { n: DIG_MOST });
}

/** "Your guess this round: Bold Bronto. A new guess replaces it." */
export function standingGuess(guess: HuntGuess | null, say: Say = english): string | null {
  return guess ? say("Your guess this round: {name}. A new guess replaces it.", { name: guess.name }) : null;
}

/** A Trickster's painted fossils so far. They wait for the reveal, and are not part of the holding yet. */
export function paintedLine(h: Pick<PlayerHunt, "card" | "painted">, say: Say = english): string | null {
  if (h.card !== "TRICKSTER") return null;
  return h.painted > 0 ? say("Painted fossils set aside so far: {n}. They wait for the reveal.", { n: h.painted.toLocaleString(pageTag()) })
    : say("No painted fossils set aside yet.");
}

/** What a pick did, in one line for the student who made it (or whose pick opened itself). */
export function ackText(ack: HuntAck, say: Say = english): string | null {
  if (!ack.accepted || !ack.kind) return null;
  if (ack.auto) {
    return ack.kind === "GUESS" ? say("Your pick was made for you. Nothing lost.")
      : say("Your pick opened itself as a dig: {fossils}.", { fossils: fossils(ack.gained, say) });
  }
  switch (ack.kind) {
    case "DIG": return say("You dug {fossils}.", { fossils: fossils(ack.gained, say) });
    case "PAINT": return say("You dug {fossils} and painted {n}. The painted ones wait for the reveal.", { fossils: fossils(ack.gained, say), n: PAINT_EACH });
    case "GUESS": return ack.guess ? say("Your guess is in: {name}. It stays secret until the round ends.", { name: ack.guess.name })
      : say("Your guess is in. It stays secret until the round ends.");
  }
}

/** A pick the server refused: its own reason as written, or what happened and what to do when it sent none. */
export function pickRefused(ack: HuntAck, say: Say = english): string {
  return say.known(ack.message ?? say("Your pick did not reach the game. Press it once more."));
}

/** A slow student loses nothing: said under a waiting pick. */
export function waitingNote(say: Say = english): string {
  return say("Take your time: if the class moves on, your pick opens itself as a dig and you lose nothing.");
}

function listOf(names: string[], say: Say = english): string {
  if (names.length <= 1) return names.join("");
  return say.tag ? names.join(", ") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/** "The Trickster was Swift Stego." The dinosaur's name only: nobody is told which student held it. */
export function revealTitle(r: HuntReveal, say: Say = english): string {
  if (r.tricksters.length === 0) return say("The round is over.");
  if (r.tricksters.length === 1) return say("The Trickster was {name}.", { name: r.tricksters[0].name });
  return say("The Tricksters were {names}.", { names: listOf(r.tricksters.map((t) => t.name), say) });
}

/** "4 of 9 guesses found it." A count of right guesses, and nothing about any other dinosaur. */
export function guessesLine(r: HuntReveal, say: Say = english): string {
  if (r.guesses === 0) return say("Nobody made a guess this round.");
  const one = r.guesses === 1;
  return say(r.tricksters.length > 1 ? (one ? "{n} of {total} guess found a Trickster." : "{n} of {total} guesses found a Trickster.")
    : one ? "{n} of {total} guess found it." : "{n} of {total} guesses found it.", { n: r.right.toLocaleString(pageTag()), total: r.guesses.toLocaleString(pageTag()) });
}

function paintWords(painted: number | null, say: Say = english): string {
  return painted === null ? say("painted fossils") : say(painted === 1 ? "{n} painted fossil" : "{n} painted fossils", { n: painted.toLocaleString(pageTag()) });
}

/**
 * What became of one Trickster dinosaur's paint. Found: it crumbled. Not found: it counts. With several Tricksters each
 * line starts with its dinosaur's name.
 */
export function tricksterOutcome(t: RevealedTrickster, several: boolean, say: Say = english): string {
  const name = t.name;
  if (t.painted === 0) {
    return several ? say(t.found ? "{name} was found. It painted no fossils this round." : "{name} was not found. It painted no fossils this round.", { name })
      : say(t.found ? "Found! It painted no fossils." : "Not found this round. It painted no fossils.");
  }
  const paint = paintWords(t.painted, say);
  if (t.found) return several ? say("{name} was found: its {paint} crumbled.", { name, paint }) : say("Found! Its {paint} crumbled.", { paint });
  const one = t.painted === 1;
  return several ? say(one ? "{name} was not found: its {paint} counts." : "{name} was not found: its {paint} count.", { name, paint })
    : say(one ? "Not found this round. Its {paint} counts." : "Not found this round. Its {paint} count.", { paint });
}

/** Every line of the reveal the class sees, in reading order. */
export function revealLines(r: HuntReveal, say: Say = english): string[] {
  const several = r.tricksters.length > 1;
  return [revealTitle(r, say), guessesLine(r, say), ...r.tricksters.map((t) => tricksterOutcome(t, several, say))];
}

/** Was this device's own dinosaur a Trickster that was found? */
function ownFound(r: HuntReveal, own: OwnReveal): boolean {
  if (own.crumbled > 0) return true;
  return r.tricksters.some((t) => t.found && own.name !== null && t.name === own.name);
}

/**
 * How the round came out for this one player. A right guess earns its bonus; a wrong one is "not this time" and costs
 * nothing more; a Trickster keeps every fossil they dug, found or not.
 */
export function ownOutcome(r: HuntReveal, say: Say = english): string | null {
  const own = r.own;
  if (!own) return null;
  if (own.card === "TRICKSTER") {
    if (ownFound(r, own)) {
      return own.crumbled > 0
        ? say("Your dinosaur was found, so your {paint} crumbled. You keep everything you dug.", { paint: paintWords(own.crumbled, say) })
        : say("Your dinosaur was found. You painted no fossils, and you keep everything you dug.");
    }
    return own.gained > 0
      ? say(own.gained === 1 ? "Your dinosaur was not found, so your {paint} is yours to keep." : "Your dinosaur was not found, so your {paint} are yours to keep.",
        { paint: paintWords(own.gained, say) })
      : say("Your dinosaur was not found. You painted no fossils this round.");
  }
  if (own.guess) {
    return own.guess.right
      ? say("Your guess was right: {name} held the Trickster card. +{fossils}.", { name: own.guess.name, fossils: fossils(own.gained, say) })
      : say("Not this time: {name} was a digger. You keep everything you hold.", { name: own.guess.name });
  }
  return say("You made no guess this round.");
}

/** "You now hold 160 fossils." */
export function ownHolding(r: HuntReveal, say: Say = english): string | null {
  return r.own ? say("You now hold {what}.", { what: fossils(r.own.holding, say) }) : null;
}

/** The reveal in one short line, for the end of a game that stopped inside a round. */
export function finalRevealLine(r: HuntReveal, say: Say = english): string {
  const own = ownOutcome(r, say);
  return own ? `${revealTitle(r, say)} ${own}` : revealTitle(r, say);
}

/** How many picks this question has in all. */
export function huntPicksInAll(h: ClassHunt): number {
  return h.waiting + h.opened;
}

/** "12 of 20", or that there are none. */
export function picksMade(h: ClassHunt): string {
  const all = huntPicksInAll(h);
  return all === 0 ? "None this question" : `${h.opened.toLocaleString(pageTag())} of ${all.toLocaleString(pageTag())}`;
}

/** "Picks made 12 of 20", for the pill beside the question number. */
export function huntPicksText(h: ClassHunt): string {
  const all = huntPicksInAll(h);
  return all === 0 ? "No picks this question" : `Picks made ${h.opened.toLocaleString(pageTag())} of ${all.toLocaleString(pageTag())}`;
}

/**
 * The facts over the dig site, each a number with its label. Once the round is revealed its picks are over, so only
 * what the class holds is left.
 */
export function siteFacts(h: ClassHunt): { label: string; value: string }[] {
  const holds = { label: "The class holds", value: fossils(h.total) };
  return h.revealed ? [holds] : [holds, { label: "Picks made", value: picksMade(h) }];
}

/** While the round's last picks are out: when the reveal comes. Null at any other time. */
export function revealWaitNote(h: ClassHunt): string | null {
  if (!h.ends || h.revealed) return null;
  return "This was the round's last question. The reveal comes when every pick is in, or when you press Reveal the Trickster.";
}

/**
 * The host's main button after a question. While the round's last question is closed and its reveal has not come, the
 * button asks for the reveal; it sends the ordinary "next", which the server answers with the reveal (C4.6).
 */
export function hostNextLabel(h: ClassHunt | null, otherwise: string): string {
  return h && h.ends && !h.revealed ? "Reveal the Trickster" : otherwise;
}

/** The button that brings the dig site (or the reveal) up after a question's answers. */
export function siteButtonLabel(h: ClassHunt): string {
  return h.revealed ? "See the reveal" : "See the dig site";
}

/** The line over the dig site: the picks while they are out; once the reveal has come, a heading for the panel that says it. */
export function siteStatus(h: ClassHunt): string {
  if (h.revealed && h.reveal) return "This round's reveal";
  if (huntPicksInAll(h) === 0) return "No picks this question · the class holds " + fossils(h.total);
  if (h.waiting > 0) return huntPicksText(h);
  return `${huntPicksText(h)} · the dig site is up to date`;
}

/**
 * What the `role="status"` line reads out. It changes a few times a round at most (the picks open, the picks are all
 * in, the reveal), so a screen reader is not told about every single pick. No student is named.
 */
export function siteAnnouncement(h: ClassHunt): string {
  if (h.revealed && h.reveal) return revealLines(h.reveal).join(" ");
  const all = huntPicksInAll(h);
  if (all === 0) return `No picks this question. The class holds ${fossils(h.total)}.`;
  if (h.waiting > 0) return `${all.toLocaleString(pageTag())} ${all === 1 ? "pick" : "picks"} to make.`;
  return `All ${all.toLocaleString(pageTag())} ${all === 1 ? "pick is" : "picks are"} in. The dig site is up to date. The class holds ${fossils(h.total)}.`;
}

/** The end of the game: what the class holds between them. */
export function huntOutcome(h: Pick<ClassHunt, "total">): string {
  return `The class finished with ${fossils(h.total)} between them.`;
}
