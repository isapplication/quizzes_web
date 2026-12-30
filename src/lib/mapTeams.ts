/*
 * Map teams (map-teams-design.md): a payoff on the Own-pace round, not a mode. Two to four teams of gardeners turn one
 * shared board of hexagons green: right answers earn tiles, and a student spends them to plant an empty cell beside their
 * team's land. The game server decides every tile, price, cell and place (libs/scoring/MapBoard.java,
 * services/game/.../MapTeams.java); this file only reads what it sends and puts it into words. In particular it never
 * works out a price or how a cell may be planted: both arrive with every message, and may change on the server alone.
 */
import { ARROWS, regionOf } from "./pictureReveal";
import type { Say } from "./say";

// ---------------------------------------------------------------- numbers the server owns (pinned in sharedConstants.test.ts)

/** Payoff.MAP: the payoff's name on the wire. */
export const MAP_PAYOFF = "MAP";
/** MapBoard.MIN_TEAMS to MapBoard.MAX_TEAMS: how many teams can share a board. */
export const MAP_TEAM_COUNTS = [2, 3, 4] as const;
/** MapBoard.DEFAULT_TEAMS: the teams when the teacher picks nothing. */
export const DEFAULT_MAP_TEAMS = 2;
/** MapBoard.LENGTHS: the minutes a round with a board may last. */
export const MAP_MINUTES = [5, 10] as const;
/** MapBoard.CELLS_PER_PLAYER: the cells a board has for each player, before the teams' homes. */
export const CELLS_PER_PLAYER = 4;
/** MapBoard.MIN_CELLS: the smallest board. */
export const MIN_CELLS = 60;
/** MapBoard.MAX_CELLS: the largest board. */
export const MAX_CELLS = 240;
/** MapBoard.Size: the teacher's three sizes, as a share of the suggested board. */
export const MAP_SIZES = { SMALLER: 0.7, SUGGESTED: 1, BIGGER: 1.3 } as const;
export type MapSize = keyof typeof MAP_SIZES;

// ---------------------------------------------------------------- numbers of this file's own

/** A cell on a phone is never narrower than this, in CSS pixels: the board scrolls inside its box before a cell shrinks. */
export const MIN_CELL_PX = 48;
/** More tiles than this in hand, enough for two cells, and the phone reminds the student that their team could use them. */
export const NUDGE_TILES = 9;
/** How long a piece of news stays on the class screen. */
export const NEWS_MS = 8_000;
/** The replay at the end: this long for each cell, within the two limits. */
const REPLAY_CELL_MS = 90;
const REPLAY_MIN_MS = 3_000;
const REPLAY_MAX_MS = 12_000;

// ---------------------------------------------------------------- setup (Host a live game)

export interface MapSetupValue {
  on: boolean;
  teams: number;
  size: MapSize;
  /** Only for the estimate on the card; never sent. */
  students: number;
}

export const NEW_MAP: MapSetupValue = { on: false, teams: DEFAULT_MAP_TEAMS, size: "SUGGESTED", students: 25 };

/** MapBoard.cellsFor: the cells a board should have. The board itself is the nearest shape to it, so this is always "about". */
export function boardEstimate(players: number, teams: number, size: MapSize): number {
  return Math.max(MIN_CELLS, Math.min(MAX_CELLS, Math.round((Math.max(0, players) * CELLS_PER_PLAYER + teams) * MAP_SIZES[size])));
}

/** The length the round takes when this is switched on: the teacher's own when it is allowed, else the shortest that is. */
export const mapMinutes = (minutes: number): number => ((MAP_MINUTES as readonly number[]).includes(minutes) ? minutes : MAP_MINUTES[0]);

/** What stops this setup from being hosted, in the words of the card; null when nothing does. The code is the API's own. */
export function mapProblem(v: MapSetupValue, names: string[], minutes: number, say: Say): { code: string; message: string } | null {
  if (!v.on) return null;
  if (!(MAP_TEAM_COUNTS as readonly number[]).includes(v.teams)) return { code: "invalid_map_teams", message: say("Map teams needs 2, 3 or 4 teams. Choose one of them.") };
  if (!(MAP_MINUTES as readonly number[]).includes(minutes)) return { code: "invalid_map_length", message: say("Map teams lasts 5 or 10 minutes. Choose one of them.") };
  const typed = names.map((n) => n.trim());
  // Before the built-in names are here nothing is sent, and the server names the teams itself.
  if (typed.every((n) => n === "")) return null;
  if (typed.some((n) => n.length < 2 || n.length > 20)) return { code: "invalid_team_names", message: say("Each team needs a name of 2 to 20 letters. Fix the team names above the board size.") };
  if (new Set(typed.map((n) => n.toLowerCase())).size < typed.length) return { code: "invalid_team_names", message: say("Two teams have the same name. Give each team its own name.") };
  return null;
}

/** The fields the Quiz API reads; empty when it is off, so another payoff's fields stand. */
export function mapRequest(v: MapSetupValue, names: string[], ownPace: boolean): Record<string, unknown> {
  if (!v.on || !ownPace) return {};
  const typed = names.slice(0, v.teams).map((n) => n.trim());
  return { payoff: MAP_PAYOFF, picture: null, teamCount: v.teams, teamNames: typed.length === v.teams && typed.every(Boolean) ? typed : null, teamDevices: "EACH", mapSize: v.size };
}

export function estimateBoard(v: MapSetupValue, say: Say): string {
  return say("For {students} students in {teams} teams the board has about {n} cells.", { students: v.students, teams: v.teams, n: boardEstimate(v.students, v.teams, v.size) });
}

// ---------------------------------------------------------------- what the game server sends

/** Reading a message safely: what is not the expected kind becomes nothing. Shared with the other team payoff (cubeLines.ts). */
export const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
export const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
export const rowsOf = (v: unknown) => (Array.isArray(v) ? v.flatMap((x) => { const o = obj(x); return o ? [o] : []; }) : []);
export const nums = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : []);

/** The board as it is laid out, which never changes in a game. Every second row is drawn half a cell to the right. */
export interface Shape {
  rows: number;
  cols: number;
  cells: number;
  /** Where cell n stands: its row and column, from 0, at n - 1. Always read, never worked out: two corners are missing. */
  layout: [number, number][];
  /** Each team's home cell, in team order. */
  homes: number[];
}

/** One team's figures. {@code each}: cells for each player, already written the way it must be read. */
export interface TeamLand {
  team: number;
  name: string;
  /** 0 while the team has no players. */
  rank: number;
  cells: number;
  members: number;
  each: string;
  /** The cells this team may plant, for a phone; {@code newPatch}: it is boxed in, so they are all the empty ones. */
  legal: number[];
  newPatch: boolean;
}

export interface Land {
  /** The team that holds cell n, at n - 1; 0 for empty land. */
  owners: number[];
  empty: number;
  /** In team order. */
  teams: TeamLand[];
  /** Each time a boxed-in team started again somewhere else, oldest first. */
  patches: { cell: number; team: number }[];
}

export interface MapBoard extends Shape {
  land: Land;
}

export function parseShape(raw: unknown): Shape | null {
  const m = obj(raw);
  if (!m || !Array.isArray(m.layout)) return null;
  const layout = m.layout.flatMap((p) => (Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number" ? [[p[0], p[1]] as [number, number]] : []));
  const cells = num(m.cells);
  if (cells < 1 || layout.length !== cells || layout.length !== m.layout.length) return null;
  return { rows: num(m.rows, 1), cols: num(m.cols, 1), cells, layout, homes: nums(m.homes) };
}

export function parseLand(raw: unknown, cells: number): Land | null {
  const m = obj(raw);
  const owners = nums(m?.owners);
  if (!m || owners.length !== cells) return null;
  return {
    owners, empty: num(m.empty),
    teams: rowsOf(m.teams).map((t) => ({ team: num(t.team), name: String(t.name ?? ""), rank: num(t.rank), cells: num(t.cells), members: num(t.members),
      each: String(t.each ?? "0.0"), legal: nums(t.legal), newPatch: t.newPatch === true })),
    patches: rowsOf(m.patches).map((p) => ({ cell: num(p.cell), team: num(p.team) })),
  };
}

export function parseBoard(raw: unknown): MapBoard | null {
  const shape = parseShape(raw);
  const land = shape && parseLand(obj(raw)?.land, shape.cells);
  return shape && land ? { ...shape, land } : null;
}

/** A student's own tiles: what they hold, what their next cell costs, and what they have earned and planted. */
export interface Tiles {
  tiles: number;
  price: number;
  earned: number;
  planted: number;
}

function parseTiles(raw: unknown, before: Tiles): Tiles {
  const m = obj(raw);
  return m ? { tiles: Math.max(0, num(m.tiles, before.tiles)), price: num(m.price, before.price), earned: num(m.earned, before.earned), planted: num(m.planted, before.planted) } : before;
}

export const teamOf = (land: Pick<Land, "teams">, team: number): TeamLand | null => land.teams.find((t) => t.team === team) ?? null;

export const nameOfTeam = (land: Pick<Land, "teams">, team: number): string => teamOf(land, team)?.name || String(team);

/** The mark a team's cells carry, so that colour is never the only sign: its first letter, or its number when two share one. */
export function teamMark(teams: Pick<TeamLand, "team" | "name">[], team: number): string {
  const letter = (name: string) => ([...name.trim()][0] ?? "").toUpperCase();
  const mine = letter(teams.find((t) => t.team === team)?.name ?? "");
  return mine && teams.filter((t) => letter(t.name) === mine).length === 1 ? mine : String(team);
}

// ---------------------------------------------------------------- the phone

/** What came of the last tap. A new object each time, so that the same words twice are still news. */
export interface PlantNote {
  ok: boolean;
  cell: number;
  /** What it cost, and whether it started a new patch; only when it was planted. */
  paid: number;
  newPatch: boolean;
  /** Why it was not planted, in the game server's own words. */
  message: string | null;
}

export interface MapPhone {
  /** Null until the round starts: the board is laid out for the class that is there then. */
  board: MapBoard | null;
  team: number;
  tiles: Tiles;
  /** What the last answer earned; null before the first one. */
  gained: number | null;
  /** How many tiles a right answer earns, when the server has said so. */
  tilesEach: number | null;
  note: PlantNote | null;
}

const NEW_PHONE: MapPhone = { board: null, team: 0, tiles: { tiles: 0, price: 1, earned: 0, planted: 0 }, gained: null, tilesEach: null, note: null };

const withLand = (board: MapBoard | null, raw: unknown): MapBoard | null => {
  const land = board && parseLand(raw, board.cells);
  return board && land ? { ...board, land } : board;
};

/** A phone's part of the game after a message; the same object when the message is not about it. Null in any other game. */
export function mapAfter(s: MapPhone | null, m: Record<string, unknown>): MapPhone | null {
  if (m.type === "joined") {
    if (m.payoff !== MAP_PAYOFF) return m.payoff === undefined ? s : null;
    const board = parseBoard(m.map);
    return { ...NEW_PHONE, tilesEach: s?.tilesEach ?? null, team: num(m.team), board, tiles: parseTiles(board ? m.map : null, NEW_PHONE.tiles) };
  }
  if (m.type === "mapStart") {
    const board = parseBoard(m);
    return board ? { ...(s ?? NEW_PHONE), board, tiles: { ...NEW_PHONE.tiles, price: num(m.price, 1) }, tilesEach: num(m.tilesEach) || null, gained: null, note: null } : s;
  }
  if (!s) return s;
  switch (m.type) {
    case "team": return { ...s, team: num(m.team) };
    case "mapLand": return { ...s, board: withLand(s.board, m.land) };
    case "ownResult": return obj(m.map) ? { ...s, tiles: parseTiles(m.map, s.tiles), gained: num(obj(m.map)?.gained) } : s;
    case "mapPlanted":
      return { ...s, board: withLand(s.board, m.land), tiles: parseTiles(m, s.tiles),
        note: { ok: m.ok === true, cell: num(m.cell), paid: num(m.paid), newPatch: m.newPatch === true, message: typeof m.message === "string" && m.message ? m.message : null } };
    default: return s;
  }
}

/** The cells this phone's team may plant now, in number order, and whether the team is boxed in. */
export function plantable(p: Pick<MapPhone, "board" | "team">): { cells: number[]; newPatch: boolean } {
  const mine = p.board && teamOf(p.board.land, p.team);
  return mine ? { cells: [...mine.legal].sort((a, b) => a - b), newPatch: mine.newPatch } : { cells: [], newPatch: false };
}

export const canAfford = (t: Tiles) => t.tiles >= t.price;

// ---------------------------------------------------------------- the board as a grid

/** Where a cell's middle is, in cells across and rows down: every second row stands half a cell to the right. */
export function placeOf(shape: Pick<Shape, "layout">, cell: number): { x: number; y: number } {
  const [row, col] = shape.layout[cell - 1] ?? [0, 0];
  return { x: col + (row % 2) * 0.5, y: row };
}

/** How wide and tall the board is, in cells: a hexagon standing on its point is 2/√3 as tall as it is wide, and rows overlap. */
export function boardSpan(shape: Pick<Shape, "rows" | "cols">): { across: number; down: number } {
  return { across: shape.cols + (shape.rows > 1 ? 0.5 : 0), down: (shape.rows - 1) * (Math.sqrt(3) / 2) + 2 / Math.sqrt(3) };
}

/** How wide the phone's board must be so that no cell is narrower than {@link MIN_CELL_PX}. */
export const boardMinWidth = (shape: Pick<Shape, "rows" | "cols">): number => Math.ceil(boardSpan(shape).across * MIN_CELL_PX);

/** The cells of each row, left to right, for a grid that is read row by row. */
export function rowsOfCells(shape: Pick<Shape, "layout">): number[][] {
  const rows = new Map<number, number[]>();
  shape.layout.forEach(([row], i) => rows.set(row, [...(rows.get(row) ?? []), i + 1]));
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, cells]) => cells);
}

/**
 * The cell an arrow key moves to: the nearest of {@code among} that lies that way, one in line with this one before any
 * other. Null when there is none, and the key is then left to scroll the board.
 */
export function nextCell(cell: number, key: string, shape: Pick<Shape, "layout">, among: number[]): number | null {
  if (!(ARROWS as readonly string[]).includes(key)) return null;
  const from = placeOf(shape, cell);
  const sideways = key === "ArrowLeft" || key === "ArrowRight";
  const way = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
  let best: number | null = null;
  let bestScore = Infinity;
  for (const n of among) {
    const to = placeOf(shape, n);
    const along = (sideways ? to.x - from.x : to.y - from.y) * way;
    const aside = Math.abs(sideways ? to.y - from.y : to.x - from.x);
    if (along <= 0) continue;
    // In line: the same row, or a cell that overlaps this one sideways. Anything else comes after every cell in line.
    const inLine = sideways ? aside === 0 : aside < 1;
    const score = (inLine ? 0 : 1000) + along * 10 + aside * (inLine ? 1 : 25);
    if (score < bestScore) { best = n; bestScore = score; }
  }
  return best;
}

/** The nearest of {@code among} to a cell: where the focus goes once that cell is planted. 0 when there is none. */
export function nearestCell(cell: number, shape: Pick<Shape, "layout">, among: number[]): number {
  if (among.includes(cell)) return cell;
  if (cell < 1) return among[0] ?? 0;
  const at = placeOf(shape, cell);
  const far = (n: number) => { const p = placeOf(shape, n); return Math.hypot(p.x - at.x, p.y - at.y); };
  return among.reduce((best, n) => (best === 0 || far(n) < far(best) ? n : best), 0);
}

/** "Cell 48, top left": how a cell is named in the list and by a screen reader. Never by a colour. */
export function cellLabel(cell: number, shape: Shape, say: Say): string {
  const n = cell;
  const [row, col] = shape.layout[cell - 1] ?? [0, 0];
  switch (regionOf(row * shape.cols + col + 1, shape.cols, shape.rows)) {
    case 0: return say("Cell {n}, top left", { n });
    case 1: return say("Cell {n}, top middle", { n });
    case 2: return say("Cell {n}, top right", { n });
    case 3: return say("Cell {n}, middle left", { n });
    case 4: return say("Cell {n}, centre", { n });
    case 5: return say("Cell {n}, middle right", { n });
    case 6: return say("Cell {n}, bottom left", { n });
    case 7: return say("Cell {n}, bottom middle", { n });
    default: return say("Cell {n}, bottom right", { n });
  }
}

/** A cell nobody can plant from here, in words: whose it is, or that it is empty. */
export function heldLabel(cell: number, board: MapBoard, say: Say): string {
  const team = board.land.owners[cell - 1] ?? 0;
  if (team === 0) return say("Cell {n}, empty", { n: cell });
  const name = nameOfTeam(board.land, team);
  return board.homes.includes(cell) ? say("Cell {n}, where {team} started", { n: cell, team: name }) : say("Cell {n}, {team}", { n: cell, team: name });
}

// ---------------------------------------------------------------- words on the phone

export const priceText = (t: Tiles, say: Say) => say("Price: {n}", { n: t.price });

/** What the last answer earned: how many tiles, or nothing to say when it earned none. */
export function gainedText(gained: number | null, say: Say): string {
  return gained ? (gained === 1 ? say("+1 tile") : say("+{n} tiles", { n: gained })) : "";
}

/** "Green now has 22 cells." */
function nowHas(t: TeamLand, say: Say): string {
  return t.cells === 1 ? say("{team} now has 1 cell.", { team: t.name }) : say("{team} now has {n} cells.", { team: t.name, n: t.cells });
}

/** What came of the last tap, in words. A refusal is the game server's own sentence, said in the student's language. */
export function plantText(p: MapPhone, say: Say): string {
  const { note, board } = p;
  if (!note) return "";
  if (!note.ok) return note.message ? say.known(note.message) : say("That cell was not planted, and you have lost nothing. Pick another marked cell.");
  const mine = board && teamOf(board.land, p.team);
  return [note.newPatch ? say("You planted cell {n} and started a new patch.", { n: note.cell }) : say("You planted cell {n}.", { n: note.cell }),
    mine ? nowHas(mine, say) : ""].filter(Boolean).join(" ");
}

/** The one line that says what to do in the garden now. {@code more}: this student still has questions to earn from. */
export function gardenText(p: MapPhone, more: boolean, say: Say): string {
  const { cells, newPatch } = plantable(p);
  if (cells.length === 0) return say("There is no empty land left to plant.");
  if (!canAfford(p.tiles)) {
    return !more ? say("You need more tiles for the next cell, and you have been through every question. Your team keeps every cell you planted.")
      : p.tilesEach ? say("You need more tiles for the next cell. A right answer earns {n}.", { n: p.tilesEach }) : say("You need more tiles for the next cell. A right answer earns more.");
  }
  return newPatch ? say("No empty cell touches your team's land, so you can plant any empty cell and start a new patch.")
    : say("Tap a marked cell next to your team's land to plant it. Each one shows its price.");
}

/** Once the clock has stopped: the garden is closed, and what becomes of tiles that are still unspent. */
export function closedText(p: MapPhone, say: Say): string {
  const left = canAfford(p.tiles) && (p.board?.land.empty ?? 0) > 0;
  return left ? say("The garden is closed. Your tiles are not lost: they are planted for you at the end, while there is empty land.") : say("The garden is closed. Look up at the class screen for the count.");
}

/** A reminder above {@link NUDGE_TILES} unspent tiles that would plant two cells or more; empty otherwise. */
export function nudgeText(p: MapPhone, say: Say): string {
  return p.tiles.tiles > NUDGE_TILES && p.tiles.tiles >= 2 * p.tiles.price && plantable(p).cells.length > 0 ? say("Your team is waiting for you: plant your tiles in the garden.") : "";
}

// ---------------------------------------------------------------- the class screen

/** The class screen's board: totals and teams only, never a student's name. */
export interface HostMap {
  /** In the lobby: how big the board would be for the students who are in now. */
  size: MapSize | null;
  cells: number;
  board: MapBoard | null;
  /** How many students could plant a cell this moment. */
  canPlant: number;
  /** The last teams to start a new patch, and when it was heard of (the server's clock). */
  news: { teams: number[]; at: number } | null;
}

const NEW_HOST: HostMap = { size: null, cells: 0, board: null, canPlant: 0, news: null };

function lobbySize(s: HostMap, raw: unknown): HostMap {
  const m = obj(raw);
  return m && typeof m.size === "string" && m.size in MAP_SIZES ? { ...s, size: m.size as MapSize, cells: num(m.cells) } : s;
}

/** The class screen's board after a message; a message that is not about it changes nothing. */
export function hostMapAfter(s: HostMap | null, m: Record<string, unknown>): HostMap | null {
  if (m.type === "state") {
    if (m.payoff !== MAP_PAYOFF) return m.payoff === undefined ? s : null;
    const next = lobbySize(NEW_HOST, m.map);
    return m.phase === "ROUND" ? { ...next, board: parseBoard(m.map), canPlant: num(obj(m.map)?.canPlant) } : next;
  }
  if (m.type === "mapStart") {
    const board = parseBoard(m);
    return board ? { ...(s ?? NEW_HOST), board, canPlant: 0, news: null } : s;
  }
  if (!s) return s;
  if (m.type === "lobby") return lobbySize(s, m.map);
  if (m.type !== "ownHost" || !s.board) return s;
  const map = obj(m.map);
  const land = parseLand(map?.land, s.board.cells);
  if (!map || !land) return s;
  const started = land.patches.slice(s.board.land.patches.length).map((p) => p.team);
  return { ...s, board: { ...s.board, land }, canPlant: num(map.canPlant), news: started.length > 0 ? { teams: [...new Set(started)], at: num(m.serverTime) } : s.news };
}

/** The lobby's line about the board that is waiting for this class. */
export function lobbyBoardText(s: HostMap, say: Say): string {
  return s.cells > 0 ? say("The board has about {n} cells for the students here now. It is laid out when you press Start.", { n: s.cells }) : "";
}

/** The board in words, for whoever cannot see it: the figures beside it say the rest. */
export function boardText(board: MapBoard, say: Say): string {
  const land = board.cells - board.homes.length;
  return say("The board: {n} of {m} cells are planted", { n: Math.max(0, land - board.land.empty), m: land });
}

/**
 * The one line of news beside the board. It is the only part of the round read out by a screen reader, so it changes a
 * few times in a round and never with every cell.
 */
export function mapNews(s: HostMap, left: number, now: number, moving: number, say: Say): string {
  if (s.board?.land.empty === 0) return say("The whole board is planted!");
  if (left <= 0) return moving > 0 ? say("Time is up. Students are finishing the question they are on.") : say("Time is up.");
  if (s.news && now - s.news.at < NEWS_MS && s.board) {
    return s.news.teams.map((t) => say("{team} started a new patch.", { team: nameOfTeam(s.board!.land, t) })).join(" ");
  }
  if (left <= 30_000 && left > 30_000 - NEWS_MS) return say("30 seconds left");
  if (left <= 60_000 && left > 60_000 - NEWS_MS) return say("1 minute left");
  return "";
}

// ---------------------------------------------------------------- the ending

/** The ending every screen gets: the board, the order it was planted in, and who won. It names no student. */
export interface MapEnding {
  board: MapBoard;
  /** Every planted cell in the order it was planted; {@code auto}: planted at the end with tiles nobody had spent. */
  order: { cell: number; team: number; auto: boolean }[];
  planted: number;
  plantedAtEnd: number;
  full: boolean;
  /** The teams with the most cells for each player; several are level, none means nobody planted. */
  winners: number[];
  mostCells: number[];
  /** The winners are not simply the teams with the most cells, so the screen must say what decided it. */
  decidedByEach: boolean;
}

export function parseMapEnding(raw: unknown): MapEnding | null {
  const m = obj(raw);
  const board = parseBoard(raw);
  if (!m || !board) return null;
  return {
    board, order: rowsOf(m.order).flatMap((c) => (num(c.cell) >= 1 && num(c.cell) <= board.cells ? [{ cell: num(c.cell), team: num(c.team), auto: c.auto === true }] : [])),
    planted: num(m.planted), plantedAtEnd: num(m.plantedAtEnd), full: m.full === true, winners: nums(m.winners), mostCells: nums(m.mostCells), decidedByEach: m.decidedByEach === true,
  };
}

/** The teams as a podium lists them: best first, a team nobody was in last. */
export const bestFirst = (teams: TeamLand[]): TeamLand[] => [...teams].sort((a, b) => (a.rank || 99) - (b.rank || 99) || a.team - b.team);

export const replayMs = (e: MapEnding): number => (e.order.length === 0 ? 0 : Math.max(REPLAY_MIN_MS, Math.min(REPLAY_MAX_MS, e.order.length * REPLAY_CELL_MS)));

/** The board this long into the replay: the homes, and the first cells planted. Each team's count grows with it. */
export function replayAt(e: MapEnding, elapsed: number): { owners: number[]; count: (team: number) => number } {
  const total = replayMs(e);
  const shown = total === 0 ? e.order.length : Math.max(0, Math.min(e.order.length, Math.floor((elapsed / total) * e.order.length)));
  const owners = e.board.land.owners.map(() => 0);
  e.board.homes.forEach((cell, i) => { owners[cell - 1] = i + 1; });
  const counts = new Map<number, number>();
  for (const c of e.order.slice(0, shown)) {
    owners[c.cell - 1] = c.team;
    counts.set(c.team, (counts.get(c.team) ?? 0) + 1);
  }
  return { owners, count: (team) => counts.get(team) ?? 0 };
}

const teamNamesOf = (e: MapEnding, teams: number[]) => teams.map((t) => nameOfTeam(e.board.land, t)).join(", ");

/** Who won, in one true line: a team, several that are level, or nobody when nothing was planted. */
export function winnerText(e: MapEnding, say: Say): string {
  if (e.winners.length === 0) return say("Nobody planted a cell this time, so no team wins.");
  return e.winners.length === 1 ? say("{team} wins the garden!", { team: teamNamesOf(e, e.winners) }) : say("A tie: {teams}!", { teams: teamNamesOf(e, e.winners) });
}

/** What decided it. Always the cells for each player, and it says so plainly when another team planted more in all. */
export function decidedText(e: MapEnding, say: Say): string {
  if (e.winners.length === 0) return "";
  const each = teamOf(e.board.land, e.winners[0])?.each ?? "";
  const line = say("The most cells for each player wins: {each}.", { each });
  if (!e.decidedByEach) return line;
  return line + " " + (e.mostCells.length === 1 ? say("{team} planted the most cells in all, but teams are not the same size, so cells for each player decided it.", { team: teamNamesOf(e, e.mostCells) })
    : say("{teams} planted the most cells in all, but teams are not the same size, so cells for each player decided it.", { teams: teamNamesOf(e, e.mostCells) }));
}

/** That tiles nobody had spent were planted at the end, and that the board is full: only what is true. */
export function countNotes(e: MapEnding, say: Say): string[] {
  return [e.full ? say("The whole board is planted!") : "",
    e.plantedAtEnd === 1 ? say("1 cell was planted at the end, with tiles that were not spent.")
      : e.plantedAtEnd > 1 ? say("{n} cells were planted at the end, with tiles that were not spent.", { n: e.plantedAtEnd }) : ""].filter(Boolean);
}

/** One student's own part, on their own phone only. */
export interface MapMine {
  earned: number;
  planted: number;
  plantedForYou: number;
  left: number;
  over: number;
  firstRight: number;
  reached: number;
}

export function parseMapMine(raw: unknown): MapMine | null {
  const m = obj(raw);
  return m && { earned: num(m.earned), planted: num(m.planted), plantedForYou: num(m.plantedForYou), left: num(m.left), over: num(m.over), firstRight: num(m.firstRight), reached: num(m.reached) };
}

/** How it ended for this student's team. There is no losing line: a team that did not win reads what it grew. */
export function myTeamText(e: MapEnding, team: number, say: Say): string {
  const mine = teamOf(e.board.land, team);
  if (!mine) return say("Your team was part of this garden.");
  if (e.winners.length === 0) return say("Nobody planted a cell this time, so no team wins.");
  if (e.winners.includes(team)) return e.winners.length === 1 ? say("Your team wins!") : say("Your team shares the win!");
  return mine.cells === 1 ? say("Your team planted 1 cell.") : mine.cells > 0 ? say("Your team planted {n} cells.", { n: mine.cells }) : say("Your team was part of this garden.");
}

/** A student's own part in a few short sentences. Nothing is counted as zero: what did not happen is not said. */
export function myPartLines(m: MapMine, say: Say): string[] {
  const lines: string[] = [];
  if (m.planted > 0) lines.push(m.planted === 1 ? say("You planted 1 cell yourself.") : say("You planted {n} cells yourself.", { n: m.planted }));
  if (m.plantedForYou > 0) lines.push(m.plantedForYou === 1 ? say("At the end 1 cell was planted for you with the tiles you had left.") : say("At the end {n} cells were planted for you with the tiles you had left.", { n: m.plantedForYou }));
  if (m.firstRight > 0) lines.push(m.firstRight === 1 ? say("You got 1 question right the first time.") : say("You got {n} questions right the first time.", { n: m.firstRight }));
  return lines.length > 0 ? lines : [say("You were part of this garden.")];
}

// ---------------------------------------------------------------- the report (LIVE_GAME.ROUND_RESULT, GameReports.roundResult)

export interface MapReport {
  ending: MapEnding;
  size: MapSize | null;
  teams: (TeamLand & { earned: number; left: number; over: number; planters: number })[];
  students: { name: string; team: number; tiles: number; cells: number; cellsAtEnd: number; tilesLeft: number; tilesOver: number }[];
}

/** The board's part of an Own-pace round's report; null for a round without one, or one that ended before it began. */
export function parseMapReport(round: unknown): MapReport | null {
  const r = obj(round);
  const m = obj(r?.map);
  const ending = parseMapEnding(m);
  if (!r || !m || !ending) return null;
  const raw = new Map(rowsOf(obj(m.land)?.teams).map((t) => [num(t.team), t]));
  return {
    ending, size: typeof m.size === "string" && m.size in MAP_SIZES ? (m.size as MapSize) : null,
    teams: bestFirst(ending.board.land.teams).map((t) => {
      const more = raw.get(t.team);
      return { ...t, earned: num(more?.earned), left: num(more?.left), over: num(more?.over), planters: num(more?.planters) };
    }),
    students: rowsOf(r.students).map((s) => ({ name: String(s.name ?? ""), team: num(s.team), tiles: num(s.tiles), cells: num(s.cells), cellsAtEnd: num(s.cellsAtEnd),
      tilesLeft: num(s.tilesLeft), tilesOver: num(s.tilesOver) })),
  };
}

export const sizeText = (size: MapSize, say: Say): string => (size === "SMALLER" ? say("Smaller") : size === "BIGGER" ? say("Bigger") : say("Suggested"));
