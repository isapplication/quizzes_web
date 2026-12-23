import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * Trust No One (quiz-docs/docs/consent-gated-games-plan.md C6): the words the screens show, and how the game server's
 * messages are read. The server decides every number, every alias and every card; this file only reads its `crew`
 * field, its `crewHint`, `crewHints`, `hintAck`, `voteAck` and `crewReveal` messages (C6.6) and turns them into text,
 * so the classroom screen and the phones say the same thing.
 *
 * Four rules hold everywhere below, and they are why this game can be played at school at all:
 *   - A vote is about an alias, never a classmate. No message carries a student's name or id beside an alias, so
 *     nothing here can put one there.
 *   - The Decoy is a card the game hands out for one round, like a part in a play. It is never something about the
 *     child who holds it, and a Decoy loses nothing.
 *   - Votes stay secret until the round ends. Nothing says who voted, for whom, or how many votes fell on one alias:
 *     the reveal gives the votes cast and the votes that found the Decoy, and no more.
 *   - A hint is a crewmate's suggestion and never the answer. A wrong vote is told plainly and costs nothing.
 */

/** The card a player holds for one round. */
export type CrewCard = "HONEST" | "DECOY";

/** The only thing held in this game. */
export type CrewUnit = "trust";

/** The mode's name, as its card has it. */
export const CREW_LABEL = "Trust No One";

/** What a right vote earns at the reveal (C6.4). */
export const VOTE_BONUS = 40;

/** An alias in a crew. `key` is a whole number from 1000 to 9999 on the wire; it is kept as text and sent back as a number. */
export interface Alias {
  key: string;
  name: string;
}

/** A crewmate's hint: the option they suggested, under their alias. `option` is the option's index (0 is the first). */
export interface CrewHint {
  index: number;
  key: string;
  name: string;
  option: number;
}

/** What the reveal means for the one device it was sent to. */
export interface OwnCrewReveal {
  card: CrewCard | null;
  name: string | null;
  vote: (Alias & { right: boolean }) | null;
  /** 40 for a right vote, else 0. */
  gained: number;
  holding: number;
}

/** A crew's reveal on a player's device: their own crew's Decoy alias, the votes cast and the votes that found it. */
export interface CrewReveal {
  round: number;
  decoy: Alias | null;
  votes: number;
  right: number;
  own: OwnCrewReveal | null;
}

/** The hint state for the open question. */
export interface HintState {
  index: number;
  /** A hint may be sent now. */
  can: boolean;
  /** The option sent, or null. */
  sent: number | null;
}

/** A player's own `crew` field. It is never sent to a plain-look device (C1.3). */
export interface PlayerCrew {
  unit: CrewUnit;
  holding: number;
  round: number;
  /** This player's own alias and card for the round; null between rounds, before the first and for a late joiner. */
  key: string | null;
  name: string | null;
  card: CrewCard | null;
  /** The player's own crew's aliases, their own among them. Nothing in it says who holds an alias. */
  crew: Alias[];
  voting: boolean;
  /** The vote that stands, or null. */
  vote: Alias | null;
  /** True after a skip was accepted: a skip stands as a vote that is in, and shows as null above. */
  skipped: boolean;
  hint: HintState | null;
  hints: CrewHint[];
  reveal: CrewReveal | null;
}

/** One crew on the classroom screen: aliases only, and no player in it. */
export interface ClassCrewRow {
  crew: number;
  aliases: Alias[];
}

/** One crew's line of the classroom reveal. */
export interface ClassRevealRow {
  crew: number;
  decoy: Alias | null;
  votes: number;
  right: number;
}

/** The classroom screen's reveal. */
export interface ClassCrewReveal {
  round: number;
  crews: ClassRevealRow[];
  votes: number;
  right: number;
}

/** The classroom screen's `crew` field. */
export interface ClassCrew {
  unit: CrewUnit;
  /** What the whole class holds. */
  total: number;
  round: number;
  index: number;
  voting: boolean;
  /** Votes still out, and votes in. */
  waiting: number;
  voted: number;
  /** The closed question is the round's last. */
  ends: boolean;
  /** The round's reveal has been sent. */
  revealed: boolean;
  crews: ClassCrewRow[];
  reveal: ClassCrewReveal | null;
}

/** The server's answer to a hint. */
export interface HintAck {
  index: number;
  accepted: boolean;
  /** The option sent, when accepted. */
  option: number | null;
  /** Why it was refused, in the server's words. */
  message: string | null;
}

/** The server's answer to a vote. */
export interface VoteAck {
  round: number;
  accepted: boolean;
  /** The vote that stands, or null after a skip. */
  vote: Alias | null;
  message: string | null;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const whole = (v: unknown): number => Math.max(0, Math.round(num(v)));
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const wholeOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** An alias's key as the game server sends it: a whole number from 1000 to 9999. Kept as text. */
const keyOf = (v: unknown): string | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{4}$/.test(v.trim()) ? Number(v.trim()) : NaN;
  return Number.isInteger(n) && n >= 1000 && n <= 9999 ? String(n) : null;
};

function cardOf(v: unknown): CrewCard | null {
  return v === "HONEST" || v === "DECOY" ? v : null;
}

/** Is this mode Trust No One? */
export function isCrewGame(mode: unknown): boolean {
  return mode === "TRUST_NO_ONE";
}

function parseAlias(raw: unknown): Alias | null {
  const o = obj(raw);
  const key = o ? keyOf(o.key) : null;
  const name = o ? text(o.name) : null;
  return key && name ? { key, name } : null;
}

/** Reads a list of aliases: the entries with a key and a name, in the order the server sent them. */
export function parseAliases(raw: unknown): Alias[] {
  if (!Array.isArray(raw)) return [];
  const out: Alias[] = [];
  for (const r of raw) {
    const a = parseAlias(r);
    if (a) out.push(a);
  }
  return out;
}

/** Reads one hint; null when it lacks an index, an alias or an option. */
export function parseHint(raw: unknown): CrewHint | null {
  const o = obj(raw);
  const alias = o ? parseAlias(o) : null;
  const index = o ? wholeOrNull(o.index) : null;
  const option = o ? wholeOrNull(o.option) : null;
  return o && alias && index !== null && option !== null ? { index, ...alias, option } : null;
}

/** Reads a list of hints, dropping any that are malformed. */
export function parseHints(raw: unknown): CrewHint[] {
  if (!Array.isArray(raw)) return [];
  const out: CrewHint[] = [];
  for (const r of raw) {
    const h = parseHint(r);
    if (h) out.push(h);
  }
  return out;
}

function parseHintState(raw: unknown): HintState | null {
  const o = obj(raw);
  const index = o ? wholeOrNull(o.index) : null;
  return o && index !== null ? { index, can: o.can === true, sent: wholeOrNull(o.sent) } : null;
}

function parseOwn(raw: unknown): OwnCrewReveal | null {
  const o = obj(raw);
  if (!o) return null;
  const vote = parseAlias(o.vote);
  return {
    card: cardOf(o.card),
    name: text(o.name),
    vote: vote ? { ...vote, right: obj(o.vote)?.right === true } : null,
    gained: whole(o.gained),
    holding: whole(o.holding),
  };
}

/**
 * Reads a player's reveal, from a `crewReveal` message or from a `crew` field's `reveal`. Only the Decoy's alias, the
 * two counts and this device's own outcome are kept: anything else a message might carry is dropped here, so it can't
 * be drawn. The right votes are never more than the votes cast.
 */
export function parseCrewReveal(raw: unknown): CrewReveal | null {
  const o = obj(raw);
  if (!o) return null;
  const votes = whole(o.votes);
  return { round: whole(o.round), decoy: parseAlias(o.decoy), votes, right: Math.min(whole(o.right), votes), own: parseOwn(o.own) };
}

/** Reads a player's own `crew` field; null when there is none (any other mode, or a plain-look device). */
export function parsePlayerCrew(raw: unknown): PlayerCrew | null {
  const c = obj(raw);
  if (!c) return null;
  const key = keyOf(c.key);
  const name = text(c.name);
  const hasAlias = key !== null && name !== null;
  return {
    unit: "trust",
    holding: whole(c.holding),
    round: whole(c.round),
    key: hasAlias ? key : null,
    name: hasAlias ? name : null,
    card: hasAlias ? cardOf(c.card) : null,
    crew: hasAlias ? parseAliases(c.crew) : [],
    voting: hasAlias && c.voting === true,
    vote: hasAlias ? parseAlias(c.vote) : null,
    skipped: false,
    hint: hasAlias ? parseHintState(c.hint) : null,
    hints: hasAlias ? parseHints(c.hints) : [],
    reveal: parseCrewReveal(c.reveal),
  };
}

/**
 * The crew a device may draw. A plain-look device (C1.3) is sent no `crew` at all, and this guard keeps it that way
 * whatever arrives: it draws the ordinary quiz, never an alias, a card or a vote, and no word about why.
 */
export function crewFor(plain: boolean, crew: PlayerCrew | null): PlayerCrew | null {
  return plain ? null : crew;
}

/** Reads a `crewHint` message: a crewmate's hint, as it is sent. */
export function parseCrewHint(m: Record<string, unknown>): CrewHint | null {
  return parseHint(m);
}

/** Reads a `crewHints` message: the whole crew's list for the question that closed. Null when it names no question. */
export function parseCrewHints(m: Record<string, unknown>): { index: number; hints: CrewHint[] } | null {
  const index = wholeOrNull(m.index);
  if (index === null) return null;
  return { index, hints: parseHints(m.hints).filter((h) => h.index === index) };
}

/** The hints held now, with one more: a hint from the same alias on the same question replaces the earlier one. */
export function addHint(now: CrewHint[], hint: CrewHint): CrewHint[] {
  return [...now.filter((h) => !(h.index === hint.index && h.key === hint.key)), hint];
}

/** The hints held now, with one question's list replaced by the whole crew's. */
export function setHintsFor(now: CrewHint[], index: number, hints: CrewHint[]): CrewHint[] {
  return [...now.filter((h) => h.index !== index), ...hints];
}

/** The hints for one question, in the order they came. */
export function hintsFor(all: CrewHint[], index: number | null): CrewHint[] {
  return index === null ? [] : all.filter((h) => h.index === index);
}

/** Reads a `hintAck` message. */
export function parseHintAck(m: Record<string, unknown>): HintAck {
  return {
    index: whole(m.index),
    accepted: m.accepted === true,
    option: wholeOrNull(m.option),
    message: text(m.reason) ?? text(m.message),
  };
}

/** Reads a `voteAck` message. */
export function parseVoteAck(m: Record<string, unknown>): VoteAck {
  return { round: whole(m.round), accepted: m.accepted === true, vote: parseAlias(m.vote), message: text(m.reason) ?? text(m.message) };
}

/** A player's `crew` after an accepted vote: it stands until the reveal, and a skip is a vote that is in. */
export function afterVoteAck(now: PlayerCrew, ack: VoteAck): PlayerCrew {
  if (!ack.accepted) return now;
  return { ...now, vote: ack.vote, skipped: ack.vote === null };
}

/** A player's `crew` after an accepted hint: the one hint of the question is sent. */
export function afterHintAck(now: PlayerCrew, ack: HintAck): PlayerCrew {
  if (!ack.accepted || ack.option === null) return now;
  return { ...now, hint: { index: ack.index, can: false, sent: ack.option } };
}

/** A player's `crew` after the reveal: the round is over, so no alias, card or vote is left, and the trust is as it now stands. */
export function afterCrewReveal(now: PlayerCrew, reveal: CrewReveal): PlayerCrew {
  return {
    ...now, holding: reveal.own ? reveal.own.holding : now.holding, key: null, name: null, card: null, crew: [], voting: false,
    vote: null, skipped: false, hint: null, hints: [], reveal,
  };
}

/** The aliases a player may vote for: everyone in their crew but themselves. */
export function voteTargets(c: PlayerCrew): Alias[] {
  return c.crew.filter((a) => a.key !== c.key);
}

/** Reads one row of the classroom's reveal. */
function parseClassRevealRow(raw: unknown): ClassRevealRow | null {
  const o = obj(raw);
  const crew = o ? wholeOrNull(o.crew) : null;
  if (!o || crew === null) return null;
  const votes = whole(o.votes);
  return { crew, decoy: parseAlias(o), votes, right: Math.min(whole(o.right), votes) };
}

/** Reads the classroom's reveal: each crew's Decoy alias and its votes, and the class's totals. Never a player. */
export function parseClassReveal(raw: unknown): ClassCrewReveal | null {
  const o = obj(raw);
  if (!o) return null;
  const crews: ClassRevealRow[] = [];
  for (const r of Array.isArray(o.crews) ? o.crews : []) {
    const row = parseClassRevealRow(r);
    if (row) crews.push(row);
  }
  const votes = whole(o.votes);
  return { round: whole(o.round), crews, votes, right: Math.min(whole(o.right), votes) };
}

/** Reads the classroom screen's `crew` field; null when there is none. */
export function parseClassCrew(raw: unknown): ClassCrew | null {
  const c = obj(raw);
  if (!c) return null;
  const revealed = c.revealed === true;
  const crews: ClassCrewRow[] = [];
  for (const r of Array.isArray(c.crews) ? c.crews : []) {
    const o = obj(r);
    const crew = o ? wholeOrNull(o.crew) : null;
    if (o && crew !== null) crews.push({ crew, aliases: parseAliases(o.aliases) });
  }
  return {
    unit: "trust",
    total: whole(c.total),
    round: whole(c.round),
    index: typeof c.index === "number" && Number.isInteger(c.index) ? c.index : -1,
    voting: c.voting === true,
    waiting: whole(c.waiting),
    voted: whole(c.voted),
    ends: c.ends === true,
    revealed,
    crews,
    // The last reveal is shown only while it is this round's: a reveal left over from the round before is not.
    reveal: revealed ? parseClassReveal(c.reveal) : null,
  };
}

/** A `votes` message on the classroom screen: how many votes are in, and nothing else about them. */
export function applyCrewVotes(now: ClassCrew | null, m: Record<string, unknown>): ClassCrew | null {
  if (!now) return now;
  return { ...now, voting: true, waiting: whole(m.waiting), voted: whole(m.voted) };
}

/** A `crewReveal` message on the classroom screen: the round is revealed, with the class's trust as it now stands. */
export function applyClassCrewReveal(now: ClassCrew | null, m: Record<string, unknown>): ClassCrew | null {
  const reveal = parseClassReveal(m);
  if (!now || !reveal) return now;
  return { ...now, revealed: true, voting: false, waiting: 0, reveal, total: m.total === undefined ? now.total : whole(m.total) };
}

/** "40 trust", "1 trust". Trust has no plural. */
export function trust(n: number, say: Say = english): string {
  return say("{n} trust", { n: n.toLocaleString(pageTag()) });
}

/** What a player holds, for the pill at the top of their screen: "120 trust". */
export function crewHoldingText(c: PlayerCrew, say: Say = english): string {
  return trust(c.holding, say);
}

/** "Trust No One · …" (lobby). */
export function crewLobbyLine(say: Say = english): string {
  return `${CREW_LABEL} · ${say("each round you join a small crew under an alias. Share hints, then vote on which alias holds the Decoy card")}`;
}

/** The words before a player's alias, which the screen puts in bold after them. */
export const YOU_ARE = "This round you are";

/** A player's card in one line. A card the game dealt, said as that and never as something about the player. */
export function cardLine(card: CrewCard | null, say: Say = english): string | null {
  if (card === "HONEST") return say("You hold the Honest card this round.");
  if (card === "DECOY") return say("You hold the Decoy card this round.");
  return null;
}

/** What the card means, in one more line. */
export function cardAbout(card: CrewCard | null, say: Say = english): string | null {
  if (card === "HONEST") return say("A hint you send is the option you picked, right or wrong. It is your opinion, not a fact.");
  if (card === "DECOY") {
    return say("The game dealt it to you, like a part in a play, and it moves on next round. The game chooses the hint you send: it is never the right answer. You lose nothing.");
  }
  return null;
}

/** For a player who joined after the round was dealt: no alias until the next round, so no crew, no hints and no vote. */
export function noAliasNote(say: Say = english): string {
  return say("You join a crew when the next round starts. Until then you play the quiz on your own.");
}

/** "Your crew" heading, and one row of the list: their own alias is marked in words. */
export const CREW_HEADING = "Your crew";
export function crewMember(a: Alias, own: boolean, say: Say = english): string {
  return own ? say("{name} (you)", { name: a.name }) : a.name;
}

/** The heading over the hints on a question. */
export const HINTS_HEADING = "Hints from your crew";

/** "Cosmic Koala suggests option 2". Options are counted from 1, as the numbers on the answer tiles are. */
export function hintLine(h: Pick<CrewHint, "name" | "option">, say: Say = english): string {
  return say("{name} suggests option {n}", { name: h.name, n: h.option + 1 });
}

/** What a hint is, said wherever hints are: a suggestion, never the answer. */
export function hintNote(say: Say = english): string {
  return say("A hint is only a suggestion. It may be right or wrong, and the answer shown after the question is the real one.");
}

/** The button that sends a player's hint. */
export const SHARE_HINT = "Share my hint";

/** What sharing does, under the button. No option is chosen by the player. */
export function shareHintAbout(say: Say = english): string {
  return say("Your crew sees one option number under your alias. You send it once on a question, and it is only a suggestion.");
}

/** After a hint was sent: "Hint sent: option 2." */
export function hintSentLine(option: number, say: Say = english): string {
  return say("Hint sent: option {n}.", { n: option + 1 });
}

/** A hint the server refused: its own reason as written, or what happened and what to do when it sent none. */
export function hintRefused(ack: HintAck, say: Say = english): string {
  return say.known(ack.message ?? say("Your hint did not reach the game. Press it once more."));
}

/** The heading over the vote list. */
export function votePrompt(say: Say = english): string {
  return say("Which alias holds the Decoy card?");
}

/** What a vote is. It is about an alias. */
export function voteAbout(say: Say = english): string {
  return say("Choose one alias in your crew, or skip. Your vote stays secret until the reveal, and you can change it until then.");
}

/** The button that skips. */
export const SKIP = "Skip";

/** The vote that stands, or that a skip does. */
export function standingVote(c: Pick<PlayerCrew, "vote" | "skipped">, say: Say = english): string | null {
  if (c.vote) return say("Your vote: {name}. You can change it until the reveal.", { name: c.vote.name });
  if (c.skipped) return say("You skipped. You can still choose an alias before the reveal.");
  return null;
}

/** A vote the server refused: its own reason as written, or what happened and what to do when it sent none. */
export function voteRefused(ack: VoteAck, say: Say = english): string {
  return say.known(ack.message ?? say("Your vote did not reach the game. Press it once more."));
}

/** No other alias to vote for. */
export function noTargetsNote(say: Say = english): string {
  return say("There is no other alias in your crew yet. You can skip.");
}

/** The vote's confirmation, in one line. */
export function voteAckText(ack: VoteAck): string | null {
  if (!ack.accepted) return null;
  return ack.vote ? `Your vote is in: ${ack.vote.name}. It stays secret until the reveal.` : "You skipped. It stays secret until the reveal.";
}

function listOf(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/** "The Decoy was Cosmic Koala." The alias only: nobody is told which student held it. */
export function revealTitle(r: Pick<CrewReveal, "decoy">, say: Say = english): string {
  return r.decoy ? say("The Decoy was {name}.", { name: r.decoy.name }) : say("The round is over.");
}

/** "3 of 5 found it." The votes cast in the crew and the ones that found it, and nothing about any other alias. */
export function votesLine(r: { votes: number; right: number }, say: Say = english): string {
  if (r.votes === 0) return say("Nobody voted in this crew this round.");
  return say("{n} of {total} found it.", { n: r.right.toLocaleString(pageTag()), total: r.votes.toLocaleString(pageTag()) });
}

/** How the round came out for this one player. A right vote earns its trust; a wrong one costs nothing and the Decoy loses nothing. */
export function ownOutcome(r: CrewReveal, say: Say = english): string | null {
  const own = r.own;
  if (!own) return null;
  const vote = own.vote;
  let line: string;
  if (vote) {
    line = vote.right
      ? say("Your vote was right: {name} held the Decoy card. +{trust}.", { name: vote.name, trust: trust(own.gained, say) })
      : say("Not this time: {name} did not hold the Decoy card. Nothing is lost.", { name: vote.name });
  } else {
    line = say("You skipped this round. Nothing is lost.");
  }
  return own.card === "DECOY" ? `${line} ${say("You held the Decoy card, and it cost you nothing.")}` : line;
}

/** "You now hold 160 trust." */
export function ownHolding(r: CrewReveal, say: Say = english): string | null {
  return r.own ? say("You now hold {what}.", { what: trust(r.own.holding, say) }) : null;
}

/** The reveal in one short line, for the end of a game that stopped inside a round. */
export function finalRevealLine(r: CrewReveal, say: Say = english): string {
  const own = ownOutcome(r, say);
  return own ? `${revealTitle(r, say)} ${votesLine(r, say)} ${own}` : `${revealTitle(r, say)} ${votesLine(r, say)}`;
}

/** "Crew 3". Crews are numbered from 1 and say nothing about their students. */
export function crewTitle(n: number, say: Say = english): string {
  return say("Crew {n}", { n });
}

/** One crew's line of the classroom reveal: "Crew 3: the Decoy was Cosmic Koala. 3 of 5 found it." */
export function classRevealRow(r: ClassRevealRow, say: Say = english): string {
  const who = r.decoy ? say("Crew {n}: the Decoy was {name}.", { n: r.crew, name: r.decoy.name }) : say("Crew {n}: the round is over.", { n: r.crew });
  return who + " " + votesLine(r, say);
}

/** The class's totals at the reveal. */
export function classRevealTotal(r: ClassCrewReveal, say: Say = english): string {
  if (r.votes === 0) return say("No votes were cast this round.");
  return say("Across the class, {n} of {m} votes found the Decoy.", { n: r.right.toLocaleString(pageTag()), m: r.votes.toLocaleString(pageTag()) });
}

/** Every line of the reveal the class sees, in reading order. */
export function classRevealLines(r: ClassCrewReveal, say: Say = english): string[] {
  return [...r.crews.map((row) => classRevealRow(row, say)), classRevealTotal(r, say)];
}

/** How many votes this round has in all. */
export function votesInAll(c: ClassCrew): number {
  return c.waiting + c.voted;
}

/** "Votes in: 12 of 20". */
export function votesText(c: ClassCrew): string {
  const all = votesInAll(c);
  return all === 0 ? "No votes this round" : `Votes in: ${c.voted.toLocaleString(pageTag())} of ${all.toLocaleString(pageTag())}`;
}

/** The facts over the crews, each a number with its label. */
export function crewFacts(c: ClassCrew): { label: string; value: string }[] {
  const holds = { label: "The class holds", value: trust(c.total) };
  return c.voting && !c.revealed ? [holds, { label: "Votes in", value: `${c.voted.toLocaleString(pageTag())} of ${votesInAll(c).toLocaleString(pageTag())}` }] : [holds];
}

/** While the round's last votes are out: when the reveal comes. Null at any other time. */
export function revealWaitNote(c: ClassCrew): string | null {
  if (!c.ends || c.revealed) return null;
  return "This was the round's last question. The reveal comes when every vote is in, or when you press Reveal the Decoy.";
}

/**
 * The host's main button after a question. While the round's last question is closed and its reveal has not come, the
 * button asks for the reveal; it sends the ordinary "next", which the server answers with the reveal (C6.6).
 */
export function hostNextLabel(c: ClassCrew | null, otherwise: string): string {
  return c && c.ends && !c.revealed ? "Reveal the Decoy" : otherwise;
}

/** The line over the crews: the votes while they are out; once the reveal has come, a heading for the panel that says it. */
export function crewStatus(c: ClassCrew): string {
  if (c.revealed && c.reveal) return "This round's reveal";
  if (c.voting) return votesText(c);
  return `Crews of aliases, round ${Math.max(1, c.round).toLocaleString(pageTag())} · the class holds ${trust(c.total)}`;
}

/** What the `role="status"` line reads out. It changes a few times a round at most, so a screen reader is not told about every vote. */
export function crewAnnouncement(c: ClassCrew): string {
  if (c.revealed && c.reveal) return classRevealLines(c.reveal).join(" ");
  if (c.voting) {
    const all = votesInAll(c);
    if (c.waiting === 0) return `All ${all.toLocaleString(pageTag())} ${all === 1 ? "vote is" : "votes are"} in.`;
    return `${all.toLocaleString(pageTag())} ${all === 1 ? "vote" : "votes"} to make.`;
  }
  return `The class holds ${trust(c.total)}.`;
}

/** The end of the game: what the class holds between them. */
export function crewOutcome(c: Pick<ClassCrew, "total">): string {
  return `The class finished with ${trust(c.total)} between them.`;
}
