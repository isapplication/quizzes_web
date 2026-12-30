/*
 * Tower teams (tower-teams-design.md): a payoff on the Own-pace round, not a mode. Two to four teams each build a tower of
 * their own: right answers earn blocks, and a student chooses a place on their team's open floor and what the block is. A
 * full floor makes the tower one higher, a floor that is the same on both sides of its fold line two. The game server
 * decides every block, floor and height (libs/scoring/Tower.java, services/game/.../TowerTeams.java); this file only reads
 * what it sends and puts it into words. It never says what a block costs: a phone gets how far the next one is.
 *
 * Nothing here knows about drawing. The flat picture and the 3D one (components/live/TowerTeams.tsx) both read a TowerView.
 */
import { clockNews, pegName } from "./cubeLines";
import { num, nums, obj, rowsOf, teamMark } from "./mapTeams";
import type { Phrase, Say } from "./say";

// ---------------------------------------------------------------- numbers the server owns (pinned in sharedConstants.test.ts)

/** Payoff.TOWER: the payoff's name on the wire. */
export const TOWER_PAYOFF = "TOWER";
/** Tower.MIN_TEAMS to Tower.MAX_TEAMS: how many teams can build. */
export const TOWER_TEAM_COUNTS = [2, 3, 4] as const;
/** Tower.DEFAULT_TEAMS: the teams when the teacher picks nothing. */
export const DEFAULT_TOWER_TEAMS = 2;
/** Tower.LENGTHS: the minutes a round with towers may last. */
export const TOWER_MINUTES = [5, 10] as const;
/** Tower.SMALL: how wide a floor of small teams is. */
export const SMALL_FLOOR = 2;
/** Tower.LARGE: how wide every other floor is. */
export const LARGE_FLOOR = 3;
/** Tower.SMALL_UP_TO: the largest team that builds small floors. */
export const SMALL_FLOOR_UP_TO = 4;
/** Tower.KINDS: stone, window and garden, numbered from 1. */
export const TOWER_KINDS = [1, 2, 3] as const;
/** Tower.HINTS_UP_TO_GRADE: the highest look whose phones show what matches, unless the teacher says otherwise. */
export const TOWER_HINTS_UP_TO_GRADE = 5;

// ---------------------------------------------------------------- numbers of this file's own

/** A smaller team builds few floors in 5 minutes, so the card suggests 10 (tower-teams-design.md, 4). */
const QUIET_UNDER = 6;
/** The end: the towers go up this long for each floor, within the two limits. */
const RISE_FLOOR_MS = 700;
const RISE_MIN_MS = 3_000;
const RISE_MAX_MS = 14_000;

// ---------------------------------------------------------------- setup (Host a live game)

export interface TowerSetupValue {
  on: boolean;
  teams: number;
  /** Only for the advice on the card; never sent. */
  students: number;
  /** Phones show the kind that matches the other side of the fold. Null until the teacher chooses: the game's look then decides. */
  hints: boolean | null;
}

export const NEW_TOWER: TowerSetupValue = { on: false, teams: DEFAULT_TOWER_TEAMS, students: 25, hints: null };

export const floorSizeFor = (largestTeam: number): number => (largestTeam <= SMALL_FLOOR_UP_TO ? SMALL_FLOOR : LARGE_FLOOR);

export const towerHintsShown = (v: TowerSetupValue, look: number): boolean => v.hints ?? look <= TOWER_HINTS_UP_TO_GRADE;

/** The length the round takes when this is switched on: the teacher's own when it is allowed, else the shortest that is. */
export const towerMinutes = (minutes: number): number => ((TOWER_MINUTES as readonly number[]).includes(minutes) ? minutes : TOWER_MINUTES[0]);

/** What stops this setup from being hosted, in the words of the card; null when nothing does. The code is the API's own. */
export function towerProblem(v: TowerSetupValue, names: string[], minutes: number, say: Say): { code: string; message: string } | null {
  if (!v.on) return null;
  if (!(TOWER_TEAM_COUNTS as readonly number[]).includes(v.teams)) return { code: "invalid_tower_teams", message: say("Tower teams needs 2, 3 or 4 teams. Choose one of them.") };
  if (!(TOWER_MINUTES as readonly number[]).includes(minutes)) return { code: "invalid_tower_length", message: say("Tower teams lasts 5 or 10 minutes. Choose one of them.") };
  const typed = names.map((n) => n.trim());
  // Before the built-in names are here nothing is sent, and the server names the teams itself.
  if (typed.every((n) => n === "")) return null;
  if (typed.some((n) => n.length < 2 || n.length > 20)) return { code: "invalid_team_names", message: say("Each team needs a name of 2 to 20 letters. Fix the team names on this card.") };
  if (new Set(typed.map((n) => n.toLowerCase())).size < typed.length) return { code: "invalid_team_names", message: say("Two teams have the same name. Give each team its own name.") };
  return null;
}

/** The fields the Quiz API reads; empty when it is off, so another payoff's fields stand. */
export function towerRequest(v: TowerSetupValue, names: string[], ownPace: boolean): Record<string, unknown> {
  if (!v.on || !ownPace) return {};
  const typed = names.slice(0, v.teams).map((n) => n.trim());
  return { payoff: TOWER_PAYOFF, picture: null, teamCount: v.teams, teamNames: typed.length === v.teams && typed.every(Boolean) ? typed : null, teamDevices: "EACH", towerHints: v.hints };
}

/** What the teams will build, and what makes a better game for small ones. */
export function towerAdvice(v: TowerSetupValue, minutes: number, say: Say): string {
  const team = Math.ceil(v.students / v.teams);
  const size = floorSizeFor(team);
  const floors = say("With {students} students in {teams} teams, each floor has {n} places.", { students: v.students, teams: v.teams, n: size * size });
  return team < QUIET_UNDER && minutes < 10 ? floors + " " + say("Small teams build few floors: 10 minutes give a better game.") : floors;
}

// ---------------------------------------------------------------- the towers

/** A full floor: the kind on each place, and whether its two sides match. */
export interface Floor {
  kinds: number[];
  matching: boolean;
}

/**
 * One team's tower. Places are numbered from 1, row by row, the far row first; floors from 1 at the ground. {@code open}:
 * the kind on each place of the open floor, 0 for a free one.
 */
export interface TeamTower {
  team: number;
  name: string;
  /** 0 while the team has no players. */
  rank: number;
  height: number;
  blocks: number;
  members: number;
  floors: Floor[];
  open: number[];
}

export interface TowerBoard {
  size: number;
  /** In team order. */
  towers: TeamTower[];
}

const kindsIn = (raw: unknown, size: number): number[] | null =>
  (typeof raw === "string" && raw.length === size ** 2 && /^[0-3]+$/.test(raw) ? [...raw].map(Number) : null);

export function parseTowers(raw: unknown): TowerBoard | null {
  const m = obj(raw);
  const size = num(m?.size);
  if (!m || (size !== SMALL_FLOOR && size !== LARGE_FLOOR)) return null;
  const towers = rowsOf(m.teams).flatMap((t) => {
    const open = kindsIn(t.open, size);
    if (!open) return [];
    const floors = rowsOf(t.floors).flatMap((f) => { const kinds = kindsIn(f.kinds, size); return kinds ? [{ kinds, matching: f.matching === true }] : []; });
    return [{ team: num(t.team), name: String(t.name ?? ""), rank: num(t.rank), height: num(t.height), blocks: num(t.blocks), members: num(t.members), floors, open }];
  });
  return towers.length > 0 ? { size, towers } : null;
}

export const towerOf = (board: TowerBoard | null, team: number): TeamTower | null => board?.towers.find((t) => t.team === team) ?? null;
/** Each team's letter, by its number. */
export type Marks = Record<number, string>;
export const towerMarks = (towers: Pick<TeamTower, "team" | "name">[]): Marks => Object.fromEntries(towers.map((t) => [t.team, towers.length > 1 ? teamMark(towers, t.team) : ""]));
/** The number of the floor being built. */
export const openFloorOf = (tower: TeamTower): number => tower.floors.length + 1;
export const floorHeight = (floor: Floor): number => (floor.matching ? 2 : 1);

/** Whether this floor folds left to right; the others fold front to back. */
export const foldsAcross = (floor: number): boolean => floor % 2 === 1;

/** Tower.across: the place on the other side of a floor's fold line, or the place itself when it is on the line. */
export function acrossFold(place: number, floor: number, size: number): number {
  const column = (place - 1) % size;
  const row = Math.floor((place - 1) / size);
  return foldsAcross(floor) ? row * size + (size - 1 - column) + 1 : (size - 1 - row) * size + column + 1;
}

/** Tower.kindsNeeded: how many different kinds a matching floor has. */
export const kindsNeeded = (size: number): number => (size === SMALL_FLOOR ? 2 : TOWER_KINDS.length);

/** The kind that would match on a free place, from the block across the fold; 0 when there is none, or the place is taken. */
export function matchingKind(tower: TeamTower, place: number, size: number): number {
  return tower.open[place - 1] > 0 ? 0 : tower.open[acrossFold(place, openFloorOf(tower), size) - 1];
}

/** Whether the open floor can still become a matching one. */
export function canStillMatch(tower: TeamTower, size: number): boolean {
  const floor = openFloorOf(tower);
  const seen = new Set(tower.open.filter((kind) => kind > 0));
  let freeChoices = 0;
  for (let place = 1; place <= tower.open.length; place++) {
    const other = acrossFold(place, floor, size);
    const [here, there] = [tower.open[place - 1], tower.open[other - 1]];
    if (here > 0 && there > 0 && here !== there) return false;
    // Two free places across from each other, or a free one on the line, are one choice that is still open.
    if (here === 0 && there === 0 && place <= other) freeChoices++;
  }
  return seen.size + freeChoices >= kindsNeeded(size);
}

/** What a picture of the towers shows: the same for the flat one and the 3D one. */
export interface TowerView {
  size: number;
  towers: TeamTower[];
  /** The letters, when they were given among more teams than this picture shows. */
  marks?: Marks;
  /** One team's tower alone, cut to its top floors: a phone's picture. */
  close?: boolean;
  /** The place the student has chosen on the open floor, and the kind they hold up to it (0: none yet). */
  chosen?: number;
  kind?: number;
  /** The teams whose tower has a roof: the winners, once they are named. */
  roofed?: number[];
}

/** How many full floors a phone's picture keeps under the open one. */
export const CLOSE_FLOORS = 3;

/** The floors a picture shows, each with its own number: all of them, or the top few of a close picture. */
export const shownFloors = (tower: TeamTower, close: boolean): { floor: number; is: Floor }[] =>
  tower.floors.map((is, i) => ({ floor: i + 1, is })).slice(close ? -CLOSE_FLOORS : 0);

/** A place on a floor as every screen names it: the column's letter and the row's number, "B1". */
export const placeName = (place: number, size: number): string => pegName(place, size);

const KIND_NAMES: Record<number, Phrase> = { 1: "Stone", 2: "Window", 3: "Garden" };
export const kindName = (kind: number, say: Say): string => (KIND_NAMES[kind] ? say(KIND_NAMES[kind]) : "");

// ---------------------------------------------------------------- the phone

/** What came of the last block. A new object each time, so that the same words twice are still news. */
export interface PlaceNote {
  ok: boolean;
  floor: number;
  place: number;
  finishedFloor: boolean;
  matching: boolean;
  /** Why it was not placed, in the game server's own words. */
  message: string | null;
}

export interface TowerPhone {
  /** No 3D picture is offered in this game. */
  flatOnly: boolean;
  /** Free places show the kind that would match. */
  hints: boolean;
  /** Null until the round starts. */
  board: TowerBoard | null;
  team: number;
  /** The blocks this student holds, and how far the next one is, from 0 to 99. */
  blocks: number;
  percent: number;
  /** What the last answer brought: whole blocks, or only a step closer. Null before the first answer. */
  gained: { blocks: number; closer: boolean } | null;
  note: PlaceNote | null;
  /** Played alone in an assignment (soloPuzzle.ts): no team and no class screen to look at. */
  alone?: boolean;
}

const NEW_PHONE: TowerPhone = { flatOnly: false, hints: false, board: null, team: 0, blocks: 0, percent: 0, gained: null, note: null };

const withBlocks = (s: TowerPhone, m: Record<string, unknown> | null): TowerPhone =>
  (m ? { ...s, blocks: Math.max(0, num(m.blocks, s.blocks)), percent: Math.min(99, Math.max(0, num(m.percent, s.percent))) } : s);

function withBoard<T extends { board: TowerBoard | null }>(s: T, raw: unknown): T {
  const board = parseTowers(raw);
  return board ? { ...s, board } : s;
}

/** A phone's part of the game after a message; the same object when the message is not about it. Null in any other game. */
export function towerAfter(s: TowerPhone | null, m: Record<string, unknown>): TowerPhone | null {
  if (m.type === "joined") {
    if (m.payoff !== TOWER_PAYOFF) return m.payoff === undefined ? s : null;
    const tower = obj(m.tower);
    return withBoard(withBlocks({ ...NEW_PHONE, team: num(m.team), flatOnly: tower?.flatOnly === true, hints: tower?.hints === true }, tower), tower?.board);
  }
  if (m.type === "towerStart") return withBoard({ ...NEW_PHONE, team: s?.team ?? 0, flatOnly: m.flatOnly === true, hints: m.hints === true }, m.board);
  if (!s) return s;
  switch (m.type) {
    case "team": return { ...s, team: num(m.team) };
    case "towerBoard": return withBoard(s, m.board);
    case "ownResult": {
      const tower = obj(m.tower);
      return tower ? { ...withBlocks(s, tower), gained: { blocks: num(tower.gained), closer: tower.closer === true } } : s;
    }
    case "towerPlaced":
      return { ...withBoard(withBlocks(s, m), m.board),
        note: { ok: m.ok === true, floor: num(m.floor), place: num(m.place), finishedFloor: m.finishedFloor === true, matching: m.matching === true,
          message: typeof m.message === "string" && m.message ? m.message : null } };
    default: return s;
  }
}

// ---------------------------------------------------------------- words on the phone

/** One tower in one line, for whoever cannot see the picture: the places say the rest. */
export function towerText(tower: TeamTower, size: number, say: Say): string {
  return say("{team}: {n} high. Floor {floor} has {m} of {total} blocks.", { team: tower.name, n: tower.height, floor: openFloorOf(tower),
    m: tower.open.filter((kind) => kind > 0).length, total: size * size });
}

/** How this floor folds, with the names a student reads on the places. */
export function foldText(floor: number, size: number, say: Say): string {
  return foldsAcross(floor) ? say("This floor folds left to right: column {a} goes with column {b}.", { a: "A", b: String.fromCharCode(64 + size) })
    : say("This floor folds front to back: row {a} goes with row {b}.", { a: 1, b: size });
}

/** What makes this floor a matching one, or that it can't be any more. */
export function matchText(tower: TeamTower, size: number, say: Say): string {
  return canStillMatch(tower, size) ? say("The same on both sides, with at least {n} kinds, stands 2 high.", { n: kindsNeeded(size) })
    : say("This floor can't match any more. Fill it anyway: it still makes your tower 1 higher.");
}

/** Everything a screen reader needs about a place: its name, what is on it, and a hint. */
export function placeLabel(place: number, tower: TeamTower, size: number, hints: boolean, say: Say): string {
  const name = placeName(place, size);
  const kind = tower.open[place - 1];
  if (kind > 0) return say("Place {place}, taken: {kind}.", { place: name, kind: kindName(kind, say) });
  const match = hints ? matchingKind(tower, place, size) : 0;
  return [say("Place {place}, free.", { place: name }), match > 0 ? say("To match: {kind}.", { kind: kindName(match, say) }) : ""].filter(Boolean).join(" ");
}

/** The one line that says what to do now. {@code more}: this student still has questions to earn a block from. */
export function towerNowText(p: TowerPhone, chosen: number, kind: number, more: boolean, say: Say): string {
  if (p.blocks === 0) return more ? say("You need a block to build. A right answer brings the next one closer.") : p.alone ? say("You have placed all your blocks.") : say("You have placed all your blocks. Watch the towers on the class screen.");
  const tower = towerOf(p.board, p.team);
  if (!tower || !p.board || !chosen) return say("Choose a free place on the floor.");
  const name = placeName(chosen, p.board.size);
  if (tower.open[chosen - 1] > 0) return say("Place {place} is taken. Choose another one.", { place: name });
  return kind > 0 ? say("{kind} on place {place}. Press the button to build.", { kind: kindName(kind, say), place: name }) : say("Place {place}. Now choose what your block is.", { place: name });
}

/** What came of the last block. A refusal is the game server's own sentence. */
export function placedText(p: TowerPhone, say: Say): string {
  const { note, board } = p;
  if (!note) return "";
  if (!note.ok) return note.message ? say.known(note.message) : say("The block was not placed, and you still have it. Choose a place again.");
  return [say("Your block is on floor {n}, place {place}.", { n: note.floor, place: placeName(note.place, board?.size ?? LARGE_FLOOR) }),
    !note.finishedFloor ? "" : note.matching ? say("The floor is full and it matches: your tower is 2 higher!") : say("The floor is full: your tower is 1 higher!")].filter(Boolean).join(" ");
}

/** What the last answer brought, or nothing to say when it brought nothing. */
export function blocksBroughtText(p: TowerPhone, say: Say): string {
  const { gained } = p;
  if (!gained) return "";
  if (gained.blocks > 0) return gained.blocks === 1 ? say("+1 block") : say("+{n} blocks", { n: gained.blocks });
  return gained.closer ? say("Your next block is closer") : "";
}

/** Once the clock has stopped: building is over. */
export function towerClosedText(p: TowerPhone, say: Say): string {
  return p.blocks > 0 ? say("Building has stopped. A block you still hold is not placed, and it costs your team nothing. Look up at the class screen for the towers.")
    : say("Building has stopped. Look up at the class screen for the towers.");
}

// ---------------------------------------------------------------- the class screen

/** The class screen's towers. The one name it carries is the last student to place a block. */
export interface HostTowers {
  flatOnly: boolean;
  /** In the lobby: how wide the floors would be for the students who are in now. */
  size: number;
  board: TowerBoard | null;
  /** How many students hold a block this moment. */
  canPlace: number;
  last: { id: string; name: string; team: number; finishedFloor: boolean; matching: boolean; placed: number } | null;
}

const NEW_HOST: HostTowers = { flatOnly: false, size: 0, board: null, canPlace: 0, last: null };

function withHostTowers(s: HostTowers, raw: unknown): HostTowers {
  const m = obj(raw);
  if (!m) return s;
  const last = obj(m.last);
  return { ...withBoard(s, m.board), size: num(m.size, s.size), flatOnly: typeof m.flatOnly === "boolean" ? m.flatOnly : s.flatOnly, canPlace: num(m.canPlace),
    last: last ? { id: String(last.id ?? ""), name: String(last.name ?? ""), team: num(last.team), finishedFloor: last.finishedFloor === true, matching: last.matching === true, placed: num(last.placed) } : s.last };
}

/** The class screen's towers after a message; a message that is not about them changes nothing. */
export function hostTowersAfter(s: HostTowers | null, m: Record<string, unknown>): HostTowers | null {
  if (m.type === "state") {
    if (m.payoff !== TOWER_PAYOFF) return m.payoff === undefined ? s : null;
    return withHostTowers(NEW_HOST, m.phase === "PODIUM" ? null : m.tower);
  }
  if (m.type === "towerStart") return withBoard({ ...NEW_HOST, size: s?.size ?? 0, flatOnly: m.flatOnly === true }, m.board);
  if (!s) return s;
  return m.type === "lobby" || m.type === "ownHost" ? withHostTowers(s, m.tower) : s;
}

/** The lobby's line about the floors that are waiting for this class. */
export function lobbyTowerText(s: HostTowers, say: Say): string {
  return s.size > 0 ? say("Each floor has {n} places for the students here now. It is set when you press Start.", { n: s.size * s.size }) : "";
}

/** Who placed the last block, and whether it finished a floor. {@code who}: the name as this screen shows it. */
export function lastBlockText(s: HostTowers, who: string, say: Say): string {
  if (!s.last || !s.board) return say("Right answers earn blocks. The first one is on its way.");
  const team = towerOf(s.board, s.last.team)?.name || String(s.last.team);
  return !s.last.finishedFloor ? say("Last block: {name}, {team}", { name: who, team })
    : s.last.matching ? say("{name} finished a matching floor for {team}!", { name: who, team }) : say("{name} finished a floor for {team}!", { name: who, team });
}

/** The one line of news beside the towers, and the only part of the round a screen reader reads out: the clock's own. */
export const towerNews = clockNews;

/** Every tower in one line each, for whoever cannot see the picture. */
export const towersText = (board: TowerBoard, say: Say): string => board.towers.map((t) => towerText(t, board.size, say)).join(" ");

// ---------------------------------------------------------------- the ending

/** The ending every screen gets: every tower, and who won. It names no student. */
export interface TowerEnding extends TowerBoard {
  flatOnly: boolean;
  /** The teams with the tallest tower; several are level, none means nobody finished a floor. */
  winners: number[];
}

export function parseTowerEnding(raw: unknown): TowerEnding | null {
  const m = obj(raw);
  const board = parseTowers(m);
  return m && board && { ...board, flatOnly: m.flatOnly === true, winners: nums(m.winners) };
}

/** The teams as a podium lists them: best first, a team nobody was in last. */
export const tallestFirst = (towers: TeamTower[]): TeamTower[] => [...towers].sort((a, b) => (a.rank || 99) - (b.rank || 99) || a.team - b.team);

const mostFloors = (e: TowerBoard): number => Math.max(0, ...e.towers.map((t) => t.floors.length));

export function riseMs(e: TowerEnding): number {
  const floors = mostFloors(e);
  return floors === 0 ? 0 : Math.max(RISE_MIN_MS, Math.min(RISE_MAX_MS, floors * RISE_FLOOR_MS));
}

/** How many floors have gone up this long after the end began. */
export function floorsUpAt(e: TowerEnding, elapsed: number): number {
  const floors = mostFloors(e);
  const total = riseMs(e);
  return total === 0 ? 0 : Math.max(1, Math.min(floors, Math.floor((elapsed / total) * floors) + 1));
}

/** The towers with only their first floors up. The open floor's blocks, which count for no height, come with the last one. */
export function towersUpTo(e: TowerBoard, floorsUp: number): TeamTower[] {
  return e.towers.map((t) => {
    if (t.floors.length < floorsUp || floorsUp >= mostFloors(e)) return t;
    const floors = t.floors.slice(0, floorsUp);
    return { ...t, floors, open: t.open.map(() => 0), height: floors.reduce((sum, f) => sum + floorHeight(f), 0) };
  });
}

/** Who won, in one true line: a team, several that are level, or nobody when no floor was finished. */
export function towerWinnerText(e: TowerEnding, say: Say): string {
  if (e.winners.length === 0) return say("Nobody finished a floor this time, so no team wins.");
  const names = e.winners.map((team) => towerOf(e, team)?.name || String(team)).join(", ");
  return e.winners.length === 1 ? say("{team} built the tallest tower!", { team: names }) : say("A tie: {teams}!", { teams: names });
}

/** What decided it: the height, or the open floor when two towers are as tall. */
export function towerDecidedText(e: TowerEnding, say: Say): string {
  const best = towerOf(e, e.winners[0] ?? 0);
  if (!best) return "";
  const asTall = e.towers.filter((t) => t.height === best.height).length;
  return asTall > e.winners.length ? say("More than one tower is {n} high. This one has more blocks on its open floor.", { n: best.height }) : say("The tallest tower wins: {n} high.", { n: best.height });
}

/** One student's own part, on their own phone only. */
export interface TowerMine {
  placed: number;
  matchingFinished: number;
  firstRight: number;
}

export function parseTowerMine(raw: unknown): TowerMine | null {
  const m = obj(raw);
  return m && { placed: num(m.placed), matchingFinished: num(m.matchingFinished), firstRight: num(m.firstRight) };
}

/** How it ended for this student's team. There is no losing line: a team that did not win reads what it built. */
export function myTowerText(e: TowerEnding, team: number, say: Say): string {
  const mine = towerOf(e, team);
  if (!mine) return say("Your team was part of this game.");
  if (e.winners.length === 0) return say("Nobody finished a floor this time, so no team wins.");
  if (e.winners.includes(team)) return e.winners.length === 1 ? say("Your team wins!") : say("Your team shares the win!");
  return mine.height > 0 ? say("Your team's tower is {n} high.", { n: mine.height }) : say("Your team was part of this game.");
}

/** A student's own part in a few short sentences. Nothing is counted as zero: what did not happen is not said. */
export function myBlocksLines(m: TowerMine, say: Say): string[] {
  const lines: string[] = [];
  if (m.placed > 0) lines.push(m.placed === 1 ? say("You placed 1 block.") : say("You placed {n} blocks.", { n: m.placed }));
  if (m.matchingFinished > 0) lines.push(m.matchingFinished === 1 ? say("You finished 1 matching floor.") : say("You finished {n} matching floors.", { n: m.matchingFinished }));
  if (m.firstRight > 0) lines.push(m.firstRight === 1 ? say("You got 1 question right the first time.") : say("You got {n} questions right the first time.", { n: m.firstRight }));
  return lines.length > 0 ? lines : [say("You were part of this game.")];
}

// ---------------------------------------------------------------- the report (LIVE_GAME.ROUND_RESULT, GameReports.roundResult)

export interface TowerReport {
  ending: TowerEnding;
  teams: (TeamTower & { earned: number; left: number })[];
  students: { name: string; team: number; earned: number; placed: number; left: number }[];
}

/** The towers' part of an Own-pace round's report; null for a round without them, or one that ended before it began. */
export function parseTowerReport(round: unknown): TowerReport | null {
  const r = obj(round);
  const ending = parseTowerEnding(r?.tower);
  if (!r || !ending) return null;
  const raw = new Map(rowsOf(obj(r.tower)?.teams).map((t) => [num(t.team), t]));
  return {
    ending,
    teams: tallestFirst(ending.towers).map((t) => ({ ...t, earned: num(raw.get(t.team)?.earned), left: num(raw.get(t.team)?.left) })),
    students: rowsOf(r.students).map((s) => ({ name: String(s.name ?? ""), team: num(s.team), earned: num(s.blocks), placed: num(s.blocksPlaced), left: num(s.blocksLeft) })),
  };
}
