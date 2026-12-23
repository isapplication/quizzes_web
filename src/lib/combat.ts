import { pageTag } from "./pageTag";
import { english, type Say } from "./say";

/**
 * The Combat games (quiz-docs/docs/consent-gated-games-plan.md C2): the words and sizes the screens show for Monster
 * Brawl and Laser Tag. The game server decides every number; this file only reads its `combat` field and turns it into
 * text and layout, so the classroom screen and the phones say the same thing.
 *
 * Two rules hold everywhere below, and they are why these games can be played at school at all:
 *   - Monster Brawl is the class against a monster the game makes up. Nobody plays against a classmate.
 *   - Laser Tag counts a team's lit targets. No message ever names the player who lit one, or the one who didn't.
 * Nothing in the server's `combat` field names a player, so nothing here can either.
 */

export type CombatGame = "MONSTER_BRAWL" | "LASER_TAG";

/** The monster a teacher picks. All four are round, friendly and drawn in flat colour: no teeth, no horror. */
export type MonsterKind = "BLOB" | "SPROUT" | "PEBBLE" | "CLOUD";

export type ToughnessLevel = "EASY" | "NORMAL" | "HARD";

/** Monster Brawl's `combat` field: the monster, its energy, and what the question that just closed took off it. */
export interface BrawlState {
  game: "MONSTER_BRAWL";
  monster: MonsterKind;
  /** The monster's name, from the game server, so both screens call it the same thing. */
  monsterLabel: string;
  toughness: ToughnessLevel;
  /** The energy the monster started with. */
  energy: number;
  left: number;
  /** Energy the class has taken off in all. */
  taken: number;
  /** Energy taken off by the question that just closed (0 in the lobby, after a rejoin, or for a poll). */
  hit: number;
  /** The question that just closed counted (false for a poll, a slide or a no-points question). */
  scored: boolean;
  beaten: boolean;
}

/** One team's targets in Laser Tag: lit by the question that just closed, and lit in all. */
export interface TagTeam {
  team: number;
  name: string;
  lit: number;
  total: number;
}

export interface TagState {
  game: "LASER_TAG";
  /** Targets every team lit together on the question that just closed. */
  lit: number;
  scored: boolean;
  teams: TagTeam[];
}

export type CombatState = BrawlState | TagState;

/** The monsters a teacher picks from when hosting. Each line says what it is, because the name alone says little. */
export const MONSTERS: { value: MonsterKind; label: string; text: string }[] = [
  { value: "BLOB", label: "Blobby", text: "A round jelly that wobbles when the class gets one right" },
  { value: "SPROUT", label: "Sprout", text: "A leafy seedling with very big eyes" },
  { value: "PEBBLE", label: "Pebble", text: "A smiling stone that rocks from side to side" },
  { value: "CLOUD", label: "Nimbus", text: "A puffy cloud that drifts across the screen" },
];

/** How much energy the monster has, as a share of the energy the class could take off in the whole quiz. */
export const TOUGHNESS: { value: ToughnessLevel; label: string; percent: number }[] = [
  { value: "EASY", label: "Easy", percent: 50 },
  { value: "NORMAL", label: "Normal", percent: 70 },
  { value: "HARD", label: "Hard", percent: 85 },
];

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

const MONSTER_KINDS: MonsterKind[] = ["BLOB", "SPROUT", "PEBBLE", "CLOUD"];

function monsterOf(v: unknown): MonsterKind {
  return typeof v === "string" && (MONSTER_KINDS as string[]).includes(v) ? (v as MonsterKind) : "BLOB";
}

/** Reads a `combat` field; null when there is none (any other mode) or it is not one of the two games. */
export function parseCombat(raw: unknown): CombatState | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  if (c.game === "MONSTER_BRAWL") {
    const monster = monsterOf(c.monster);
    return {
      game: "MONSTER_BRAWL",
      monster,
      monsterLabel: typeof c.monsterLabel === "string" && c.monsterLabel ? c.monsterLabel : monsterLabel(monster),
      toughness: c.toughness === "EASY" || c.toughness === "HARD" ? c.toughness : "NORMAL",
      energy: Math.max(0, num(c.energy)),
      left: Math.max(0, num(c.left)),
      taken: Math.max(0, num(c.taken)),
      hit: Math.max(0, num(c.hit)),
      scored: c.scored === true,
      beaten: c.beaten === true,
    };
  }
  if (c.game === "LASER_TAG") {
    const teams = Array.isArray(c.teams) ? c.teams : [];
    return {
      game: "LASER_TAG",
      lit: Math.max(0, num(c.lit)),
      scored: c.scored === true,
      teams: teams.filter((t): t is Record<string, unknown> => !!t && typeof t === "object").map((t) => ({
        team: num(t.team),
        name: typeof t.name === "string" && t.name ? t.name : "Team " + num(t.team),
        lit: Math.max(0, num(t.lit)),
        total: Math.max(0, num(t.total)),
      })),
    };
  }
  return null;
}

/** The name this monster goes by when the server sent none (an older game). */
export function monsterLabel(kind: MonsterKind): string {
  return MONSTERS.find((m) => m.value === kind)?.label ?? "Blobby";
}

const energy = (n: number, say: Say = english) => say("{n} energy", { n: n.toLocaleString(pageTag()) });
export const targets = (n: number, say: Say = english) => say(n === 1 ? "{n} target" : "{n} targets", { n: n.toLocaleString(pageTag()) });

/** How much of the monster's energy is left, 0 to 100, for its bar. */
export function energyPercent(b: BrawlState): number {
  if (b.energy <= 0) return 0;
  return Math.max(0, Math.min(100, (b.left / b.energy) * 100));
}

/** The monster's energy, short: "22 / 40". */
export function energyText(b: BrawlState): string {
  return `${b.left.toLocaleString(pageTag())} / ${b.energy.toLocaleString(pageTag())}`;
}

/** The classroom screen's line after a question: "−8 energy this round · 22 to go". */
export function brawlStatus(b: BrawlState): string {
  if (b.beaten) return `${b.monsterLabel} is out of energy. The class did it!`;
  const round = b.hit > 0 ? `−${energy(b.hit)} this round` : "No energy off this round";
  return `${round} · ${b.left.toLocaleString(pageTag())} to go`;
}

/** What the `role="status"` line reads out after a question. Nobody is named: the class did this together. */
export function brawlAnnouncement(b: BrawlState): string {
  if (b.beaten) return `${b.monsterLabel} is out of energy. The whole class did it.`;
  return `The class took ${energy(b.hit)} off ${b.monsterLabel}. ${b.left.toLocaleString(pageTag())} of ${b.energy.toLocaleString(pageTag())} left.`;
}

/** The class outcome at the end: a win, or a kind word, never a loss. */
export function brawlOutcome(b: BrawlState, say: Say = english): string {
  return b.beaten ? say("The class beat {monster}!", { monster: b.monsterLabel })
    : say("So close: the class took {energy} off {monster}, {left} to go", { energy: energy(b.taken, say), monster: b.monsterLabel, left: b.left.toLocaleString(pageTag()) });
}

/** "Monster Brawl · Blobby, 40 energy (Normal, 70%)" (lobby). */
export function brawlLobbyLine(b: BrawlState): string {
  const level = TOUGHNESS.find((t) => t.value === b.toughness) ?? TOUGHNESS[1];
  return `Monster Brawl · ${b.monsterLabel}, ${energy(b.energy)} (${level.label}, ${level.percent}%)`;
}

/** A player's line after a question. The class's doing, not theirs: a wrong answer is never called out here. */
export function brawlPlayerText(b: BrawlState, say: Say = english): string | null {
  if (!b.scored) return null;
  if (b.beaten) return say("{monster} is beaten!", { monster: b.monsterLabel });
  return b.hit > 0 ? say("The class took {energy} off {monster}", { energy: energy(b.hit, say), monster: b.monsterLabel }) : say("{monster} held on this round", { monster: b.monsterLabel });
}

/** The most targets a team's board is drawn with; above it each lamp stands for several targets. */
export const MAX_LAMPS = 20;

/** The lamps a team's board is drawn with: {@code old} already lit, {@code fresh} lit by the last question. */
export function lampUnits(t: TagTeam, all: TagState): { old: number; fresh: number; per: number } {
  const most = Math.max(1, ...all.teams.map((x) => x.total));
  const per = Math.max(1, Math.ceil(most / MAX_LAMPS));
  const total = Math.ceil(t.total / per);
  const before = Math.min(Math.ceil((t.total - t.lit) / per), t.lit > 0 ? Math.max(0, total - 1) : total);
  return { old: before, fresh: total - before, per };
}

/** "Falcons, 23 targets": every board's label, so colour is never the only cue. */
export function tagTeamLabel(t: TagTeam, say: Say = english): string {
  return `${t.name}, ${targets(t.total, say)}`;
}

/** A team's board height as a share (0 to 100) of the leading team's. */
export function tagPercent(t: TagTeam, all: TagState): number {
  const most = Math.max(1, ...all.teams.map((x) => x.total));
  return Math.max(0, Math.min(100, (t.total / most) * 100));
}

/** The classroom screen's line after a question: "8 targets lit this round". */
export function tagStatus(t: TagState): string {
  return t.lit > 0 ? `${targets(t.lit)} lit this round` : "No targets lit this round";
}

/** What the `role="status"` line reads out: each team's targets. Teams, never players. */
export function tagAnnouncement(t: TagState): string {
  return t.teams.map((x) => `${x.name} lit ${targets(x.lit)}, ${x.total.toLocaleString(pageTag())} in all.`).join(" ");
}

/** The end of the game: each team's targets in all. There is no round to speak of by then. Teams, never players. */
export function tagOutcome(t: TagState): string {
  return t.teams.map((x) => `${x.name} lit ${targets(x.total)}.`).join(" ");
}

/** "Laser Tag · 4 teams" (lobby). */
export function tagLobbyLine(t: TagState): string {
  return `Laser Tag · ${t.teams.length} ${t.teams.length === 1 ? "team" : "teams"} lighting targets`;
}

/** A player's line after a question: their team's targets, never their own answer held up to the class. */
export function tagPlayerText(t: TagState, team: number, say: Say = english): string | null {
  const mine = t.teams.find((x) => x.team === team);
  if (!mine || !t.scored) return null;
  return mine.lit > 0 ? say("Your team lit {targets}", { targets: targets(mine.lit, say) }) : say("No targets this time: the ones you lit stay lit");
}

/** The lobby line for whichever Combat game is being hosted. */
export function combatLobbyLine(c: CombatState): string {
  return c.game === "MONSTER_BRAWL" ? brawlLobbyLine(c) : tagLobbyLine(c);
}

/** When each team's "lit" sound plays after a question (ms), one after another, for teams that lit something. */
export function litCueTimes(t: TagState, spreadMs = 2000): number[] {
  const lighting = t.teams.filter((x) => x.lit > 0).length;
  if (lighting === 0) return [];
  const step = Math.min(400, spreadMs / lighting);
  return Array.from({ length: lighting }, (_, i) => Math.round(i * step));
}
