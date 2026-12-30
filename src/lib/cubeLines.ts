/*
 * Cube Lines (cube-lines-design.md): a payoff on the Own-pace round, not a mode. Two to four teams share one cube of
 * pegs: right answers earn beads, a bead dropped on a peg falls to the lowest free place, and four of a team's beads in
 * a row are a line. The game server decides every bead, line and place (libs/scoring/CubeBoard.java,
 * services/game/.../CubeLines.java); this file only reads what it sends and puts it into words. It never says what a bead
 * costs: a phone gets how far the next one is, and nothing else.
 *
 * Nothing here knows about drawing. The flat picture and the 3D one (components/live/CubeLines.tsx) both read a Cube.
 */
import { nums, num, obj, rowsOf, teamMark } from "./mapTeams";
import { ARROWS } from "./pictureReveal";
import type { Say } from "./say";

// ---------------------------------------------------------------- numbers the server owns (pinned in sharedConstants.test.ts)

/** Payoff.CUBE: the payoff's name on the wire. */
export const CUBE_PAYOFF = "CUBE";
/** CubeBoard.MIN_TEAMS to CubeBoard.MAX_TEAMS: how many teams can share a cube. */
export const CUBE_TEAM_COUNTS = [2, 3, 4] as const;
/** CubeBoard.DEFAULT_TEAMS: the teams when the teacher picks nothing. */
export const DEFAULT_CUBE_TEAMS = 2;
/** CubeBoard.LENGTHS: the minutes a round with a cube may last. */
export const CUBE_MINUTES = [5, 10] as const;
/** CubeBoard.SMALL: how wide the cube of a small class is. */
export const SMALL_CUBE = 4;
/** CubeBoard.LARGE: how wide every other cube is. */
export const LARGE_CUBE = 5;
/** CubeBoard.SMALL_UP_TO: the largest class that plays on the small cube. */
export const SMALL_CUBE_UP_TO = 12;
/** CubeBoard.HINTS_UP_TO_GRADE: the highest look whose phones mark the pegs that finish a line, unless the teacher says otherwise. */
export const HINTS_UP_TO_GRADE = 5;

// ---------------------------------------------------------------- numbers of this file's own

/** A smaller class makes few lines, so the card suggests the settings that give it the most (cube-lines-design.md, 3). */
const QUIET_UNDER = 12;
/** A cube with at most this many beads has only just started, so the screens still say what became of the last one. */
const JUST_STARTED_BEADS = 3;
/** The count at the end: this long for each line, within the two limits. */
const COUNT_LINE_MS = 300;
const COUNT_MIN_MS = 3_000;
const COUNT_MAX_MS = 18_000;
/** How long the clock's own news stays on the class screen. */
const NEWS_MS = 8_000;

// ---------------------------------------------------------------- setup (Host a live game)

export interface CubeSetupValue {
  on: boolean;
  teams: number;
  /** Only for the advice on the card; never sent. */
  students: number;
  /** Phones mark the pegs that finish a line. Null until the teacher chooses: the game's look then decides. */
  hints: boolean | null;
}

export const NEW_CUBE: CubeSetupValue = { on: false, teams: DEFAULT_CUBE_TEAMS, students: 25, hints: null };

export const cubeSizeFor = (players: number): number => (players <= SMALL_CUBE_UP_TO ? SMALL_CUBE : LARGE_CUBE);

export const hintsShown = (v: CubeSetupValue, look: number): boolean => v.hints ?? look <= HINTS_UP_TO_GRADE;

/** The length the round takes when this is switched on: the teacher's own when it is allowed, else the shortest that is. */
export const cubeMinutes = (minutes: number): number => ((CUBE_MINUTES as readonly number[]).includes(minutes) ? minutes : CUBE_MINUTES[0]);

/** What stops this setup from being hosted, in the words of the card; null when nothing does. The code is the API's own. */
export function cubeProblem(v: CubeSetupValue, names: string[], minutes: number, say: Say): { code: string; message: string } | null {
  if (!v.on) return null;
  if (!(CUBE_TEAM_COUNTS as readonly number[]).includes(v.teams)) return { code: "invalid_cube_teams", message: say("Cube Lines needs 2, 3 or 4 teams. Choose one of them.") };
  if (!(CUBE_MINUTES as readonly number[]).includes(minutes)) return { code: "invalid_cube_length", message: say("Cube Lines lasts 5 or 10 minutes. Choose one of them.") };
  const typed = names.map((n) => n.trim());
  // Before the built-in names are here nothing is sent, and the server names the teams itself.
  if (typed.every((n) => n === "")) return null;
  if (typed.some((n) => n.length < 2 || n.length > 20)) return { code: "invalid_team_names", message: say("Each team needs a name of 2 to 20 letters. Fix the team names on this card.") };
  if (new Set(typed.map((n) => n.toLowerCase())).size < typed.length) return { code: "invalid_team_names", message: say("Two teams have the same name. Give each team its own name.") };
  return null;
}

/** The fields the Quiz API reads; empty when it is off, so another payoff's fields stand. */
export function cubeRequest(v: CubeSetupValue, names: string[], ownPace: boolean): Record<string, unknown> {
  if (!v.on || !ownPace) return {};
  const typed = names.slice(0, v.teams).map((n) => n.trim());
  return { payoff: CUBE_PAYOFF, picture: null, teamCount: v.teams, teamNames: typed.length === v.teams && typed.every(Boolean) ? typed : null, teamDevices: "EACH", cubeHints: v.hints };
}

/** What the class will play on, and what makes a better game for a small one. */
export function cubeAdvice(v: CubeSetupValue, minutes: number, say: Say): string {
  const cube = say("For {students} students the cube is {n} beads wide, {n} deep and {n} high.", { students: v.students, n: cubeSizeFor(v.students) });
  const quiet = v.students < QUIET_UNDER && (v.teams > 2 || minutes < 10);
  return quiet ? cube + " " + say("A small class makes few lines: 2 teams and 10 minutes give the best game.") : cube;
}

// ---------------------------------------------------------------- the cube

/** Beads of one team that make a line. */
export interface CubeLine {
  team: number;
  places: number[];
}

/**
 * One cube. Places and pegs are numbered from 1: the bottom layer first, each layer row by row, the far row first. So a
 * layer's places are its pegs in the same order, and everything about where a bead is can be worked out from its number.
 */
export interface Cube {
  /** Which cube of the round this is, from 1. */
  cube: number;
  size: number;
  /** The team in each place, at its number less 1; 0 for an empty one. */
  places: number[];
  lines: CubeLine[];
}

export interface CubeTeam {
  team: number;
  name: string;
  /** 0 while the team has no players. */
  rank: number;
  lines: number;
  beads: number;
  members: number;
  /** The pegs that finish a line for this team, for a phone in a game with hints. */
  finish: number[];
}

export interface CubeBoard extends Cube {
  /** In team order. */
  teams: CubeTeam[];
}

export function parseCube(raw: unknown): Cube | null {
  const m = obj(raw);
  const size = num(m?.size);
  if (!m || (size !== SMALL_CUBE && size !== LARGE_CUBE) || typeof m.places !== "string" || m.places.length !== size ** 3 || !/^\d+$/.test(m.places)) return null;
  const inside = (place: number) => place >= 1 && place <= size ** 3;
  return {
    cube: Math.max(1, num(m.cube, 1)), size, places: [...m.places].map(Number),
    lines: rowsOf(m.lines).map((l) => ({ team: num(l.team), places: nums(l.places).filter(inside) })).filter((l) => l.places.length > 1),
  };
}

const parseTeams = (raw: unknown): CubeTeam[] => rowsOf(raw).map((t) => ({ team: num(t.team), name: String(t.name ?? ""), rank: num(t.rank), lines: num(t.lines),
  beads: num(t.beads), members: num(t.members), finish: nums(t.finish) }));

export function parseBoard(raw: unknown): CubeBoard | null {
  const cube = parseCube(raw);
  return cube && { ...cube, teams: parseTeams(obj(raw)?.teams) };
}

export const pegsOf = (cube: Pick<Cube, "size">): number => cube.size ** 2;
export const pegOf = (place: number, size: number): number => ((place - 1) % size ** 2) + 1;
/** From 1 at the bottom. */
export const layerOf = (place: number, size: number): number => Math.floor((place - 1) / size ** 2) + 1;
/** The teams on a peg, from the bottom. */
const onPeg = (cube: Pick<Cube, "size" | "places">, peg: number): number[] =>
  cube.places.filter((team, i) => team > 0 && pegOf(i + 1, cube.size) === peg);

/** The place a bead dropped on this peg would come to rest in; 0 when the peg is full. */
export function landingPlace(cube: Pick<Cube, "size" | "places">, peg: number): number {
  const layer = onPeg(cube, peg).length;
  return layer < cube.size ? layer * cube.size ** 2 + peg : 0;
}

/** The places that have filled since {@code before}. On a new cube, every bead it has. */
export function newBeads(before: Cube | null, after: Cube): number[] {
  const old = before && before.cube === after.cube && before.size === after.size ? before.places : [];
  return after.places.flatMap((team, i) => (team > 0 && !old[i] ? [i + 1] : []));
}

const beadsIn = (cube: Pick<Cube, "places">): number => cube.places.filter((team) => team > 0).length;

/** Every place that is part of a line. */
export const linedPlaces = (cube: Pick<Cube, "lines">): Set<number> => new Set(cube.lines.flatMap((l) => l.places));

/** "B3": the peg's column as a letter and its row as a number, the same on every screen and from every side. */
export const pegName = (peg: number, size: number): string => String.fromCharCode(65 + ((peg - 1) % size)) + (Math.floor((peg - 1) / size) + 1);

/**
 * The pegs as they lie before someone who has walked {@code turns} quarters round the cube, the far row first: from the
 * near side, then from the right, the far side and the left. Both the picture and the buttons are laid out by this.
 */
export function pegRows(size: number, turns: number): number[][] {
  const t = ((turns % 4) + 4) % 4;
  const steps = Array.from({ length: size }, (_, i) => i);
  const last = size - 1;
  return steps.map((r) => steps.map((c) => {
    const [row, col] = t === 0 ? [r, c] : t === 1 ? [last - c, r] : t === 2 ? [last - r, last - c] : [c, last - r];
    return row * size + col + 1;
  }));
}

/** The peg an arrow key moves to, in the rows as they are shown; null at an edge, and the key is then left alone. */
export function nextPeg(peg: number, key: string, rows: number[][]): number | null {
  if (!(ARROWS as readonly string[]).includes(key)) return null;
  const r = rows.findIndex((row) => row.includes(peg));
  if (r < 0) return null;
  const c = rows[r].indexOf(peg);
  const down = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
  const right = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  return rows[r + down]?.[c + right] ?? null;
}

export const teamOf = (teams: CubeTeam[], team: number): CubeTeam | null => teams.find((t) => t.team === team) ?? null;
export const nameOfTeam = (teams: CubeTeam[], team: number): string => teamOf(teams, team)?.name || String(team);
/** Each team's letter, at its number; the figure 0 has none. Both pictures write it on the team's beads. */
export const teamMarks = (teams: CubeTeam[]): string[] => ["", ...teams.map((t) => (teams.length > 1 ? teamMark(teams, t.team) : ""))];

/** What a picture of the cube shows: the same for the flat one and the 3D one. */
export interface CubeView {
  cube: Cube;
  teams: CubeTeam[];
  /** The peg the student has chosen: its column is marked, and where the bead would land. */
  chosen?: number;
  /** The student's own team, whose bead it would be. */
  mine?: number;
  /** The beads that have just landed. */
  fresh?: number[];
  /** The line being counted. */
  lit?: number[];
}

// ---------------------------------------------------------------- the phone

/** What came of the last bead. A new object each time, so that the same words twice are still news. */
export interface DropNote {
  ok: boolean;
  peg: number;
  layer: number;
  lines: number;
  /** Why it was not dropped, in the game server's own words. */
  message: string | null;
}

export interface CubePhone {
  /** No 3D picture is offered in this game. */
  flatOnly: boolean;
  /** Null until the round starts. */
  board: CubeBoard | null;
  team: number;
  /** The beads this student holds, and how far the next one is, from 0 to 99. */
  beads: number;
  percent: number;
  /** What the last answer brought: whole beads, or only a step closer. Null before the first answer. */
  gained: { beads: number; closer: boolean } | null;
  note: DropNote | null;
  /** The places filled since the board before this one, for the picture to drop them in. */
  fresh: number[];
  /** Played alone in an assignment (soloPuzzle.ts): one cube, no team and no class screen to look at. */
  alone?: boolean;
}

const NEW_PHONE: CubePhone = { flatOnly: false, board: null, team: 0, beads: 0, percent: 0, gained: null, note: null, fresh: [] };

const withBeads = (s: CubePhone, m: Record<string, unknown> | null): CubePhone =>
  (m ? { ...s, beads: Math.max(0, num(m.beads, s.beads)), percent: Math.min(99, Math.max(0, num(m.percent, s.percent))) } : s);

function withBoard<T extends { board: CubeBoard | null; fresh: number[] }>(s: T, raw: unknown): T {
  const board = parseBoard(raw);
  return board ? { ...s, board, fresh: newBeads(s.board, board) } : s;
}

/** A phone's part of the game after a message; the same object when the message is not about it. Null in any other game. */
export function cubeAfter(s: CubePhone | null, m: Record<string, unknown>): CubePhone | null {
  if (m.type === "joined") {
    if (m.payoff !== CUBE_PAYOFF) return m.payoff === undefined ? s : null;
    const cube = obj(m.cube);
    // Beads that were there before this phone joined are not news: they do not fall again.
    return { ...withBoard(withBeads({ ...NEW_PHONE, team: num(m.team), flatOnly: cube?.flatOnly === true }, cube), cube?.board), fresh: [] };
  }
  if (m.type === "cubeStart") return withBoard({ ...NEW_PHONE, team: s?.team ?? 0, flatOnly: m.flatOnly === true }, m.board);
  if (!s) return s;
  switch (m.type) {
    case "team": return { ...s, team: num(m.team) };
    case "cubeBoard": return withBoard(s, m.board);
    case "ownResult": {
      const cube = obj(m.cube);
      return cube ? { ...withBeads(s, cube), gained: { beads: num(cube.gained), closer: cube.closer === true } } : s;
    }
    case "cubeDropped": {
      const lines = Array.isArray(m.lines) ? m.lines.length : 0;
      return { ...withBoard(withBeads(s, m), m.board),
        note: { ok: m.ok === true, peg: num(m.peg), layer: num(m.layer), lines, message: typeof m.message === "string" && m.message ? m.message : null } };
    }
    default: return s;
  }
}

// ---------------------------------------------------------------- words on the phone

/** The cube in one line, for whoever cannot see the picture: the pegs say the rest. */
export function cubeText(cube: Cube, say: Say): string {
  return say("Cube {n}: {m} of {total} places have a bead", { n: cube.cube, m: beadsIn(cube), total: cube.places.length });
}

/** That a cube has just been filled and the next one started; empty for the rest of the time. */
export function newCubeText(cube: Cube, say: Say): string {
  return cube.cube > 1 && beadsIn(cube) <= JUST_STARTED_BEADS ? say("Cube {n} is full, and its lines stay counted. Cube {m} has started.", { n: cube.cube - 1, m: cube.cube }) : "";
}

/** Everything a screen reader needs about a peg: its name, what is on it, where a bead would land, and a hint. */
export function pegLabel(peg: number, board: CubeBoard, team: number, say: Say): string {
  const beads = onPeg(board, peg).map((t) => nameOfTeam(board.teams, t)).join(", ");
  const name = pegName(peg, board.size);
  if (!landingPlace(board, peg)) return say("Peg {peg}, full. From the bottom: {beads}.", { peg: name, beads });
  return [beads ? say("Peg {peg}. From the bottom: {beads}.", { peg: name, beads }) : say("Peg {peg}, empty.", { peg: name }),
    finishesLine(peg, board, team) ? say("Your bead would finish a line here.") : ""].filter(Boolean).join(" ");
}

export const finishesLine = (peg: number, board: CubeBoard, team: number): boolean => teamOf(board.teams, team)?.finish.includes(peg) === true;

/** The one line that says what to do now. {@code more}: this student still has questions to earn a bead from. */
export function whatNowText(p: CubePhone, chosen: number, more: boolean, say: Say): string {
  if (p.beads === 0) return more ? say("You need a bead to drop. A right answer brings the next one closer.") : p.alone ? say("You have dropped all your beads.") : say("You have dropped all your beads. Watch the cube on the class screen.");
  const board = p.board;
  if (p.alone && board && beadsIn(board) === board.places.length) return say("Your cube is full. Every line you made counts.");
  const place = board && chosen ? landingPlace(board, chosen) : 0;
  if (!board || !chosen) return say("Choose a peg. Your bead falls to the lowest free place on it.");
  if (!place) return say("Peg {peg} is full. Choose another one.", { peg: pegName(chosen, board.size) });
  return say("On peg {peg} your bead lands on layer {n}.", { peg: pegName(chosen, board.size), n: layerOf(place, board.size) });
}

/**
 * What came of the last bead. {@code expected}: the layer the phone showed when it was dropped; a bead that landed higher
 * met another one on the way, and the phone says so. A refusal is the game server's own sentence.
 */
export function droppedText(p: CubePhone, expected: number, say: Say): string {
  const { note, board } = p;
  if (!note) return "";
  if (!note.ok) return note.message ? say.known(note.message) : say("The bead was not dropped, and you still have it. Choose a peg again.");
  const size = board?.size ?? LARGE_CUBE;
  return [say("Your bead is on peg {peg}, layer {n}.", { peg: pegName(note.peg, size), n: note.layer }),
    expected > 0 && note.layer > expected ? say("Another bead landed there first, so yours is on top of it.") : "",
    p.alone && note.lines > 0 ? (note.lines === 1 ? say("That is a line!") : say("That is {n} lines at once!", { n: note.lines }))
      : note.lines === 1 ? say("That is a line for your team!") : note.lines > 1 ? say("That is {n} lines for your team!", { n: note.lines }) : ""].filter(Boolean).join(" ");
}

/** What the last answer brought, or nothing to say when it brought nothing. */
export function broughtText(p: CubePhone, say: Say): string {
  const { gained } = p;
  if (!gained) return "";
  if (gained.beads > 0) return gained.beads === 1 ? say("+1 bead") : say("+{n} beads", { n: gained.beads });
  return gained.closer ? say("Your next bead is closer") : "";
}

/** Once the clock has stopped: the cube is closed. */
export function cubeClosedText(p: CubePhone, say: Say): string {
  return p.beads > 0 ? say("The cube is closed. A bead you still hold is not dropped, and it costs your team nothing. Look up at the class screen for the count.")
    : say("The cube is closed. Look up at the class screen for the count.");
}

// ---------------------------------------------------------------- the class screen

/** The class screen's cube. The one name it carries is the last student to drop a bead. */
export interface HostCube {
  flatOnly: boolean;
  /** In the lobby: how wide the cube would be for the students who are in now. */
  size: number;
  board: CubeBoard | null;
  /** How many students hold a bead this moment. */
  canDrop: number;
  last: { id: string; name: string; team: number; lines: number; drop: number } | null;
  fresh: number[];
}

const NEW_HOST: HostCube = { flatOnly: false, size: 0, board: null, canDrop: 0, last: null, fresh: [] };

function withHostCube(s: HostCube, raw: unknown): HostCube {
  const m = obj(raw);
  if (!m) return s;
  const last = obj(m.last);
  return { ...withBoard(s, m.board), size: num(m.size, s.size), flatOnly: typeof m.flatOnly === "boolean" ? m.flatOnly : s.flatOnly, canDrop: num(m.canDrop),
    last: last ? { id: String(last.id ?? ""), name: String(last.name ?? ""), team: num(last.team), lines: num(last.lines), drop: num(last.drop) } : s.last };
}

/** The class screen's cube after a message; a message that is not about it changes nothing. */
export function hostCubeAfter(s: HostCube | null, m: Record<string, unknown>): HostCube | null {
  if (m.type === "state") {
    if (m.payoff !== CUBE_PAYOFF) return m.payoff === undefined ? s : null;
    return { ...withHostCube(NEW_HOST, m.phase === "PODIUM" ? null : m.cube), fresh: [] };
  }
  if (m.type === "cubeStart") return withBoard({ ...NEW_HOST, size: s?.size ?? 0, flatOnly: m.flatOnly === true }, m.board);
  if (!s) return s;
  return m.type === "lobby" || m.type === "ownHost" ? withHostCube(s, m.cube) : s;
}

/** The lobby's line about the cube that is waiting for this class. */
export function lobbyCubeText(s: HostCube, say: Say): string {
  return s.size > 0 ? say("The cube is {n} beads wide, {n} deep and {n} high for the students here now. It is set when you press Start.", { n: s.size }) : "";
}

/** Who dropped the last bead, and whether it made a line. {@code who}: the name as this screen shows it. */
export function lastDropText(s: HostCube, who: string, say: Say): string {
  if (!s.last || !s.board) return say("Right answers earn beads. The first one is on its way.");
  const team = nameOfTeam(s.board.teams, s.last.team);
  return s.last.lines === 0 ? say("Last bead: {name}, {team}", { name: who, team })
    : s.last.lines === 1 ? say("{name} finished a line for {team}!", { name: who, team }) : say("{name} finished {n} lines for {team}!", { name: who, n: s.last.lines, team });
}

/**
 * The one line of news beside the cube. It is the only part of the round read out by a screen reader, so it changes a
 * few times in a round and never with every bead.
 */
export function cubeNews(s: HostCube, left: number, moving: number, say: Say): string {
  return clockNews(left, moving, say) || (s.board ? newCubeText(s.board, say) : "");
}

/** The clock's own news: a minute left, half a minute, and that time is up; empty for the rest of the round. */
export function clockNews(left: number, moving: number, say: Say): string {
  if (left <= 0) return moving > 0 ? say("Time is up. Students are finishing the question they are on.") : say("Time is up.");
  if (left <= 30_000 && left > 30_000 - NEWS_MS) return say("30 seconds left");
  if (left <= 60_000 && left > 60_000 - NEWS_MS) return say("1 minute left");
  return "";
}

// ---------------------------------------------------------------- the ending

/** The ending every screen gets: every cube with its lines in the order they were made, and who won. It names no student. */
export interface CubeEnding {
  flatOnly: boolean;
  cubes: Cube[];
  teams: CubeTeam[];
  /** The teams with the most lines; several are level, none means nobody made one. */
  winners: number[];
  dropped: number;
}

export function parseCubeEnding(raw: unknown): CubeEnding | null {
  const m = obj(raw);
  const cubes = rowsOf(m?.cubes).flatMap((c) => { const cube = parseCube(c); return cube ? [cube] : []; });
  return m && cubes.length > 0 ? { flatOnly: m.flatOnly === true, cubes, teams: parseTeams(m.teams), winners: nums(m.winners), dropped: num(m.dropped) } : null;
}

/** The teams as a podium lists them: best first, a team nobody was in last. */
export const bestFirst = (teams: CubeTeam[]): CubeTeam[] => [...teams].sort((a, b) => (a.rank || 99) - (b.rank || 99) || a.team - b.team);

const linesOf = (e: CubeEnding) => e.cubes.flatMap((cube, at) => cube.lines.map((line) => ({ at, line })));

export function countMs(e: CubeEnding): number {
  const lines = linesOf(e).length;
  return lines === 0 ? 0 : Math.max(COUNT_MIN_MS, Math.min(COUNT_MAX_MS, lines * COUNT_LINE_MS));
}

/** The count this long after it began: how many lines are counted, the one being counted now, its cube, and each team's number. */
export function countAt(e: CubeEnding, elapsed: number): { counted: number; cube: Cube; line: CubeLine | null; count: (team: number) => number } {
  const lines = linesOf(e);
  const total = countMs(e);
  const counted = total === 0 ? 0 : Math.max(0, Math.min(lines.length, Math.floor((elapsed / total) * lines.length) + 1));
  const now = lines[counted - 1];
  return { counted, cube: e.cubes[now?.at ?? 0], line: now?.line ?? null, count: (team) => lines.slice(0, counted).filter((l) => l.line.team === team).length };
}

const teamNames = (e: CubeEnding, teams: number[]) => teams.map((t) => nameOfTeam(e.teams, t)).join(", ");

/** Who won, in one true line: a team, several that are level, or nobody when there was no line. */
export function cubeWinnerText(e: CubeEnding, say: Say): string {
  if (e.winners.length === 0) return say("Nobody made a line this time, so no team wins.");
  return e.winners.length === 1 ? say("{team} wins the cube!", { team: teamNames(e, e.winners) }) : say("A tie: {teams}!", { teams: teamNames(e, e.winners) });
}

/** What decided it. */
export function cubeDecidedText(e: CubeEnding, say: Say): string {
  const best = teamOf(e.teams, e.winners[0] ?? 0)?.lines ?? 0;
  return best === 0 ? "" : best === 1 ? say("The most lines wins: 1 line.") : say("The most lines wins: {n} lines.", { n: best });
}

/** One student's own part, on their own phone only. */
export interface CubeMine {
  dropped: number;
  linesFinished: number;
  firstRight: number;
}

export function parseCubeMine(raw: unknown): CubeMine | null {
  const m = obj(raw);
  return m && { dropped: num(m.dropped), linesFinished: num(m.linesFinished), firstRight: num(m.firstRight) };
}

/** How it ended for this student's team. There is no losing line: a team that did not win reads what it made. */
export function myTeamText(e: CubeEnding, team: number, say: Say): string {
  const mine = teamOf(e.teams, team);
  if (!mine) return say("Your team was part of this cube.");
  if (e.winners.length === 0) return say("Nobody made a line this time, so no team wins.");
  if (e.winners.includes(team)) return e.winners.length === 1 ? say("Your team wins!") : say("Your team shares the win!");
  return mine.lines === 1 ? say("Your team made 1 line.") : mine.lines > 0 ? say("Your team made {n} lines.", { n: mine.lines }) : say("Your team was part of this cube.");
}

/** A student's own part in a few short sentences. Nothing is counted as zero: what did not happen is not said. */
export function myPartLines(m: CubeMine, say: Say): string[] {
  const lines: string[] = [];
  if (m.dropped > 0) lines.push(m.dropped === 1 ? say("You dropped 1 bead.") : say("You dropped {n} beads.", { n: m.dropped }));
  if (m.linesFinished > 0) lines.push(m.linesFinished === 1 ? say("You finished 1 line.") : say("You finished {n} lines.", { n: m.linesFinished }));
  if (m.firstRight > 0) lines.push(m.firstRight === 1 ? say("You got 1 question right the first time.") : say("You got {n} questions right the first time.", { n: m.firstRight }));
  return lines.length > 0 ? lines : [say("You were part of this cube.")];
}

// ---------------------------------------------------------------- the report (LIVE_GAME.ROUND_RESULT, GameReports.roundResult)

export interface CubeReport {
  ending: CubeEnding;
  teams: (CubeTeam & { earned: number; left: number })[];
  students: { name: string; team: number; beads: number; dropped: number; left: number }[];
}

/** The cube's part of an Own-pace round's report; null for a round without one, or one that ended before it began. */
export function parseCubeReport(round: unknown): CubeReport | null {
  const r = obj(round);
  const ending = parseCubeEnding(r?.cube);
  if (!r || !ending) return null;
  const raw = new Map(rowsOf(obj(r.cube)?.teams).map((t) => [num(t.team), t]));
  return {
    ending,
    teams: bestFirst(ending.teams).map((t) => ({ ...t, earned: num(raw.get(t.team)?.earned), left: num(raw.get(t.team)?.left) })),
    students: rowsOf(r.students).map((s) => ({ name: String(s.name ?? ""), team: num(s.team), beads: num(s.beads), dropped: num(s.beadsDropped), left: num(s.beadsLeft) })),
  };
}
