import { readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Garden, MapEnd, MapFinal, MapHost, MapPhoneBar, MapPicture, MapReportView, MapSetup } from "../../components/live/MapTeams";
import { demoScenesOfGame, howToPlayGame, MAP_TEAMS_HELP, MAP_TEAMS_HOW, mapTeamsScenes } from "../../lib/howToPlay";
import {
  boardEstimate, boardMinWidth, boardSpan, bestFirst, cellLabel, closedText, countNotes, decidedText, estimateBoard, gainedText, gardenText, heldLabel, type HostMap,
  hostMapAfter, lobbyBoardText, mapAfter, type MapEnding, mapMinutes, mapNews, type MapPhone, mapProblem, mapRequest, MIN_CELL_PX, myPartLines, myTeamText, nearestCell,
  nextCell, NEW_MAP, nudgeText, NUDGE_TILES, parseBoard, parseMapEnding, parseMapMine, parseMapReport, parseShape, plantable, plantText, placeOf, replayAt, replayMs,
  rowsOfCells, teamMark, winnerText,
} from "../../lib/mapTeams";
import { parseOwnHost } from "../../lib/ownPace";
import { english as say, sayIn } from "../../lib/say";

/*
 * Map teams' web side. The game server decides every tile, price, cell and place (MapBoardTest, MapTeamsGameTest); these
 * check that its messages are read safely in any order, that the price and the cells shown are the ones it sent, that every
 * sentence is true of whoever reads it, and that nothing is told by colour, movement or a student's name on the class
 * screen. The prices here are made up on purpose: the web must not know what a cell costs.
 */

type Msg = Record<string, unknown>;
const count = (html: string, part: string) => html.split(part).length - 1;
const show = <P extends object>(c: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(c, props));

/*
 * A small board, two corners missing:
 *    1 2 3        row 0, columns 1 to 3
 *   4 5 6 7       row 1, half a cell to the right
 *    8 9 10       row 2, columns 0 to 2
 */
const LAYOUT = [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2]];
const SHAPE = { rows: 3, cols: 4, cells: 10, layout: LAYOUT, homes: [1, 10] };
const team = (n: number, name: string, more: Msg = {}) => ({ team: n, name, rank: n, cells: 0, members: 2, each: "0.0", ...more });
const land = (more: Msg = {}) => ({ owners: [1, 0, 0, 0, 0, 0, 0, 0, 0, 2], empty: 8, patches: [],
  teams: [team(1, "Green", { legal: [5, 2, 4], newPatch: false }), team(2, "Blue", { legal: [6, 7, 9], newPatch: false })], ...more });
const joined = (more: Msg = {}) => ({ type: "joined", payoff: "MAP", team: 1, teamName: "Green", ...more });
const start = { type: "mapStart", ...SHAPE, land: land(), tilesEach: 4, price: 5, serverTime: 1 };
const phone = (...ms: Msg[]): MapPhone => ms.reduce<MapPhone | null>(mapAfter, mapAfter(mapAfter(null, joined()), start))!;
const rich = (more: Msg = {}) => ({ type: "ownResult", map: { tiles: 7, price: 5, earned: 7, planted: 0, gained: 4, ...more } });
const OWN = parseOwnHost({ startsAt: 1000, endsAt: 301_000, serverTime: 2000, right: 12, moving: 3, finished: 0, offline: 0, stuck: 0, dots: [] })!;
const host = (...ms: Msg[]): HostMap => ms.reduce<HostMap | null>(hostMapAfter, hostMapAfter(hostMapAfter(null, { type: "state", phase: "LOBBY", payoff: "MAP", map: { size: "BIGGER", cells: 78 } }), start))!;

const ENDING = {
  ...SHAPE, order: [{ cell: 2, team: 1, auto: false }, { cell: 9, team: 2, auto: false }, { cell: 5, team: 1, auto: false }, { cell: 7, team: 2, auto: true }],
  land: land({ owners: [1, 1, 0, 0, 1, 0, 2, 0, 2, 2], empty: 4, teams: [team(1, "Green", { rank: 1, cells: 2, members: 1, each: "2.0" }), team(2, "Blue", { rank: 2, cells: 2, members: 2, each: "1.0" })] }),
  planted: 3, plantedAtEnd: 1, full: false, winners: [1], mostCells: [1, 2], decidedByEach: true,
};
const ending = (more: Msg = {}): MapEnding => parseMapEnding({ ...ENDING, ...more })!;

describe("the setup card", () => {
  const on = { ...NEW_MAP, on: true };
  const names = ["Green", "Blue"];

  it("estimates the board the way MapBoard.cellsFor does, within its smallest and largest", () => {
    expect([boardEstimate(25, 2, "SUGGESTED"), boardEstimate(25, 2, "SMALLER"), boardEstimate(25, 2, "BIGGER")]).toEqual([102, 71, 133]);
    expect(boardEstimate(2, 2, "SUGGESTED")).toBe(60);
    expect(boardEstimate(500, 4, "BIGGER")).toBe(240);
    expect(estimateBoard({ ...on, students: 30, teams: 3 }, say)).toBe("For 30 students in 3 teams the board has about 123 cells.");
  });

  it("asks for nothing while it is off, and sends the fields the Quiz API reads", () => {
    expect(mapRequest(NEW_MAP, names, true)).toEqual({});
    expect(mapRequest(on, names, false)).toEqual({});
    expect(mapRequest({ ...on, size: "BIGGER" }, [" Green ", "Blue"], true)).toEqual({ payoff: "MAP", picture: null, teamCount: 2, teamNames: ["Green", "Blue"], teamDevices: "EACH", mapSize: "BIGGER" });
    // Untouched names stay the server's own.
    expect(mapRequest({ ...on, teams: 4 }, [], true)).toMatchObject({ teamCount: 4, teamNames: null });
  });

  it("catches each refusal before the request and says what to do", () => {
    expect(mapProblem(NEW_MAP, ["A"], 2, say)).toBeNull();
    expect(mapProblem(on, names, 5, say)).toBeNull();
    expect(mapProblem(on, ["", ""], 5, say)).toBeNull();
    expect(mapProblem({ ...on, teams: 5 }, names, 5, say)?.code).toBe("invalid_map_teams");
    expect(mapProblem(on, names, 3, say)?.code).toBe("invalid_map_length");
    expect(mapProblem(on, ["Green", "B"], 5, say)).toMatchObject({ code: "invalid_team_names" });
    expect(mapProblem(on, ["Green", "green "], 5, say)?.message).toBe("Two teams have the same name. Give each team its own name.");
    expect([2, 3, 5, 10].map(mapMinutes)).toEqual([5, 5, 5, 10]);
  });

  it("is one switch until it is on, then named fields, real radios and the live estimate", () => {
    const props = { onChange: () => {}, minutes: 5, teamNames: names, names: createElement("i", null, "NAMES"), note: null };
    const off = show(MapSetup, { ...props, value: NEW_MAP });
    expect(count(off, "<input")).toBe(1);
    expect(off).not.toContain("NAMES");
    const html = show(MapSetup, { ...props, value: on, note: "Class escape is off now, because a round has one payoff." });
    expect(html).toContain("NAMES");
    expect(html).toMatch(/<fieldset[^>]*><legend>Size of the board<\/legend>/);
    expect(count(html, 'type="radio"')).toBe(3);
    expect(count(html, "<option")).toBe(3);
    expect(html).toContain("the board has about 102 cells.");
    expect(html).toMatch(/role="status"[^>]*>Class escape is off now/);
    expect(show(MapSetup, { ...props, minutes: 2, value: on })).toMatch(/is-short" role="status">Map teams lasts 5 or 10 minutes/);
  });
});

describe("a phone's part, message by message", () => {
  it("stays out of a game without it, and out of one that has another payoff", () => {
    expect(mapAfter(null, { type: "ownResult" })).toBeNull();
    expect(mapAfter(null, { type: "joined", mode: "TEAM", team: 2 })).toBeNull();
    expect(mapAfter(phone(), { type: "joined", payoff: "ESCAPE" })).toBeNull();
  });

  it("knows its team in the lobby, follows a move, and keeps it when the board is laid out", () => {
    const lobby = mapAfter(null, joined())!;
    expect(lobby).toMatchObject({ team: 1, board: null });
    const moved = mapAfter(lobby, { type: "team", team: 2, teamName: "Blue" });
    const p = mapAfter(moved, start)!;
    expect(p).toMatchObject({ team: 2, tilesEach: 4, tiles: { tiles: 0, price: 5 } });
    expect(plantable(p)).toEqual({ cells: [6, 7, 9], newPatch: false });
  });

  it("takes the balance, the price and what an answer earned from the server and works out none of them", () => {
    const p = phone(rich());
    expect(p.tiles).toEqual({ tiles: 7, price: 5, earned: 7, planted: 0 });
    expect(p.gained).toBe(4);
    expect([gainedText(4, say), gainedText(1, say), gainedText(0, say), gainedText(null, say)]).toEqual(["+4 tiles", "+1 tile", "", ""]);
    // A wrong answer earns nothing, and the balance stands.
    expect(phone(rich(), rich({ tiles: 7, gained: 0 }))).toMatchObject({ gained: 0, tiles: { tiles: 7 } });
  });

  it("takes new land when it comes, and leaves everything alone when the message is broken", () => {
    const p = phone({ type: "mapLand", land: land({ owners: [1, 0, 0, 0, 0, 2, 0, 0, 0, 2], empty: 7 }) });
    expect(p.board?.land.owners[5]).toBe(2);
    expect(phone({ type: "mapLand", land: { owners: [1] } }).board?.land).toEqual(phone().board?.land);
    expect(parseShape({ ...SHAPE, layout: LAYOUT.slice(1) })).toBeNull();
    expect(parseBoard({ ...SHAPE, land: { owners: [1] } })).toBeNull();
  });

  it("says a planting in words, with the team's new total, and a new patch as one", () => {
    const planted = (more: Msg = {}, cells = 2) => phone(rich(), { type: "mapPlanted", ok: true, cell: 5, paid: 5, newPatch: false, tiles: 2, price: 6, earned: 7, planted: 1,
      land: land({ owners: [1, 0, 0, 0, 1, 0, 0, 0, 0, 2], teams: [team(1, "Green", { cells, legal: [6] }), team(2, "Blue")] }), ...more });
    expect(plantText(planted(), say)).toBe("You planted cell 5. Green now has 2 cells.");
    expect(plantText(planted({}, 1), say)).toBe("You planted cell 5. Green now has 1 cell.");
    expect(plantText(planted({ newPatch: true }), say)).toBe("You planted cell 5 and started a new patch. Green now has 2 cells.");
    expect(planted().tiles).toEqual({ tiles: 2, price: 6, earned: 7, planted: 1 });
    expect(plantText(phone(), say)).toBe("");
  });

  it("shows every refusal in the server's own words, takes the land that came with it, and speaks the student's language", () => {
    const no = (reason: string, message: string) => phone(rich(), { type: "mapPlanted", ok: false, cell: 5, reason, message, tiles: 7, price: 5, earned: 7, planted: 0,
      land: land({ owners: [1, 0, 0, 0, 2, 0, 0, 0, 0, 2] }) });
    const words = [
      ["closed", "The garden opens when the round starts. Wait for the countdown."],
      ["closed", "Time is up, so the garden is closed. Your tiles are not lost: they are planted for you at the end, while there is empty land."],
      ["closed", "Time is up, so the garden is closed. Look up at the class screen for the count."],
      ["cell", "There is no cell 99 on this board. Pick one of the marked cells."],
      ["home", "Cell 10 is where Blue started, so it cannot be planted. Pick one of the marked cells."],
      ["taken", "Blue got to cell 5 first. You have lost nothing: you still have 7 tiles. Pick another marked cell."],
      ["taken", "Blue got to cell 5 first. You have lost nothing: you still have 1 tile. Pick another marked cell."],
      ["notNext", "Cell 7 does not touch your team's land. Pick one of the marked cells."],
      ["tiles", "Your next cell costs 5 tiles and you have 1 tile. Each right answer earns 4, so keep answering."],
      ["tiles", "Your next cell costs 1 tile and you have 0 tiles. You have been through every question, so there are no more to earn."],
    ];
    for (const [reason, message] of words) {
      const p = no(reason, message);
      expect(plantText(p, say)).toBe(message);
      expect(p.board?.land.owners[4]).toBe(2);
      for (const code of ["fr", "zh", "pt", "es", "ar"] as const) {
        const said = plantText(p, sayIn(code));
        expect(said, code + ": " + message).not.toBe(message);
        expect(said).not.toMatch(/\{\w+\}|cell|tile/);
      }
    }
    expect(plantText(no("tiles", ""), say)).toBe("That cell was not planted, and you have lost nothing. Pick another marked cell.");
  });

  it("comes back on a rejoin with the board, its own tiles and its team, and starts clean in a new game", () => {
    const p = mapAfter(phone(rich()), joined({ team: 2, map: { ...SHAPE, land: land(), tiles: 3, price: 8, earned: 11, planted: 2 } }))!;
    expect(p).toMatchObject({ team: 2, tilesEach: 4, note: null, gained: null, tiles: { tiles: 3, price: 8, earned: 11, planted: 2 } });
    expect(mapAfter(phone(rich()), joined())).toMatchObject({ board: null, tiles: { tiles: 0 } });
  });
});

describe("what the garden says", () => {
  it("tells a student what to do now, whatever they hold, without ever naming a price of its own", () => {
    expect(gardenText(phone(rich()), true, say)).toBe("Tap a marked cell next to your team's land to plant it. Each one shows its price.");
    expect(gardenText(phone(), true, say)).toBe("You need more tiles for the next cell. A right answer earns 4.");
    expect(gardenText(phone(), false, say)).toBe("You need more tiles for the next cell, and you have been through every question. Your team keeps every cell you planted.");
    const boxed = land({ teams: [team(1, "Green", { legal: [6, 8], newPatch: true }), team(2, "Blue")] });
    expect(gardenText(phone(rich(), { type: "mapLand", land: boxed }), true, say)).toBe("No empty cell touches your team's land, so you can plant any empty cell and start a new patch.");
    const full = land({ empty: 0, teams: [team(1, "Green", { legal: [] }), team(2, "Blue")] });
    expect(gardenText(phone(rich(), { type: "mapLand", land: full }), true, say)).toBe("There is no empty land left to plant.");
  });

  it("reminds a student only above the web's own line, and only of tiles they could plant", () => {
    const with_ = (tiles: number, price = 5) => phone(rich({ tiles, price }));
    expect(nudgeText(with_(NUDGE_TILES), say)).toBe("");
    expect(nudgeText(with_(NUDGE_TILES + 1), say)).toBe("Your team is waiting for you: plant your tiles in the garden.");
    expect(nudgeText(with_(NUDGE_TILES + 1, 50), say)).toBe("");
    // Where a cell is dear, holding the price of one is not hoarding: only two cells' worth is.
    expect(nudgeText(with_(19, 12), say)).toBe("");
    expect(nudgeText(with_(24, 12), say)).not.toBe("");
  });

  it("says when the garden has closed, and what becomes of unspent tiles", () => {
    expect(closedText(phone(rich()), say)).toBe("The garden is closed. Your tiles are not lost: they are planted for you at the end, while there is empty land.");
    expect(closedText(phone(), say)).toBe("The garden is closed. Look up at the class screen for the count.");
  });
});

describe("the board as a grid", () => {
  const board = parseBoard({ ...SHAPE, land: land() })!;

  it("places cells from the layout it was sent, every second row half a cell to the right", () => {
    expect([placeOf(board, 1), placeOf(board, 4), placeOf(board, 8)]).toEqual([{ x: 1, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 2 }]);
    expect(rowsOfCells(board)).toEqual([[1, 2, 3], [4, 5, 6, 7], [8, 9, 10]]);
    expect(boardSpan(board).across).toBe(4.5);
    expect(boardSpan(board).down).toBeCloseTo(2 * 0.866 + 1.1547, 3);
  });

  it("is wider than a phone rather than smaller than a fingertip", () => {
    expect(MIN_CELL_PX).toBeGreaterThanOrEqual(44);
    expect(boardMinWidth({ rows: 13, cols: 19 })).toBe(Math.ceil(19.5 * MIN_CELL_PX));
  });

  it("moves an arrow to the nearest cell that way, in line first, and lets the key scroll when there is none", () => {
    const all = [2, 3, 4, 5, 6, 7, 8, 9];
    expect(nextCell(4, "ArrowRight", board, all)).toBe(5);
    expect(nextCell(4, "ArrowRight", board, [7, 2])).toBe(7);
    expect(nextCell(4, "ArrowLeft", board, all)).toBe(8);
    expect(nextCell(8, "ArrowLeft", board, all)).toBeNull();
    expect([4, 5]).toContain(nextCell(9, "ArrowUp", board, all));
    expect(nextCell(2, "ArrowDown", board, [9])).toBe(9);
    expect(nextCell(9, "ArrowDown", board, all)).toBeNull();
    expect(nextCell(5, "Enter", board, all)).toBeNull();
  });

  it("goes to the nearest cell that is left once one is planted", () => {
    expect(nearestCell(5, board, [5, 9])).toBe(5);
    expect(nearestCell(5, board, [6, 8])).toBe(6);
    expect(nearestCell(0, board, [6, 8])).toBe(6);
    expect(nearestCell(5, board, [])).toBe(0);
  });

  it("names a cell by its number and where it is, or by whose it is, and never by a colour", () => {
    expect([cellLabel(1, board, say), cellLabel(5, board, say), cellLabel(10, board, say)]).toEqual(["Cell 1, top left", "Cell 5, middle left", "Cell 10, bottom middle"]);
    expect([heldLabel(3, board, say), heldLabel(10, board, say)]).toEqual(["Cell 3, empty", "Cell 10, where Blue started"]);
    expect(heldLabel(2, parseBoard({ ...SHAPE, land: land({ owners: [1, 2, 0, 0, 0, 0, 0, 0, 0, 2] }) })!, say)).toMatch(/^Cell 2, Blue$/);
  });

  it("marks a team with its letter, or its number when two teams share one", () => {
    expect([teamMark(board.land.teams, 1), teamMark(board.land.teams, 2)]).toEqual(["G", "B"]);
    const same = [{ team: 1, name: "Green" }, { team: 2, name: "gold" }, { team: 3, name: "Élan" }];
    expect(same.map((t) => teamMark(same, t.team))).toEqual(["1", "2", "É"]);
  });
});

describe("the garden on a phone", () => {
  const html = (p: MapPhone) => show(Garden, { phone: p, more: true, onPlant: () => {} });

  it("is a scrolling grid with one tab stop, and only cells that may be planted are buttons, each with its price", () => {
    const g = html(phone(rich()));
    expect(g).toMatch(/role="region" tabindex="0" aria-label="The board\. It scrolls/);
    expect(count(g, 'role="row"')).toBe(3);
    expect(count(g, 'role="gridcell"')).toBe(10);
    expect(count(g, "data-grid-cell=")).toBe(3);
    expect(g.match(/data-grid-cell="\d+" tabindex="0"/g)?.length).toBe(1);
    expect(g).toContain('aria-label="Cell 5, middle left. Price: 5"');
    expect(g).toContain('aria-label="Cell 10, where Blue started"');
    expect(g).toContain("min-width:" + boardMinWidth({ rows: 3, cols: 4 }) + "px");
  });

  it("offers the same cells as a numbered list", () => {
    const g = html(phone(rich()));
    expect([...g.matchAll(/data-list-cell="(\d+)"/g)].map((m) => m[1])).toEqual(["2", "4", "5"]);
    expect([...g.matchAll(/data-grid-cell="(\d+)"/g)].map((m) => m[1])).toEqual(["2", "4", "5"]);
    expect(g).toMatch(/<h2[^>]*>Or choose a cell by its number<\/h2>/);
  });

  it("keeps a cell that cannot be paid for focusable and says so, and never disables it", () => {
    const g = html(phone());
    expect(count(g, 'aria-disabled="true"')).toBe(6);
    expect(g).not.toMatch(/ disabled=/);
    expect(count(html(phone(rich())), 'aria-disabled="true"')).toBe(0);
  });

  it("has one status line, and no cell of the board is a live region", () => {
    const g = html(phone(rich()));
    expect(count(g, 'role="status"')).toBe(1);
    expect(g).not.toContain("aria-live");
  });

  it("shows the tiles over a question and opens in a native dialog; done shows it at once, and closed says why it cannot", () => {
    const bar = (p: MapPhone, stage: "question" | "result" | "done" | "closed") => show(MapPhoneBar, { phone: p, stage, onPlant: () => {} });
    expect(bar(phone(rich()), "question")).toMatch(/Tiles: 7.*Go and plant.*<dialog/);
    expect(bar(phone(), "question")).toContain("See the garden");
    expect(bar(phone(rich()), "result")).toContain("+4 tiles");
    expect(bar(phone(rich()), "question")).not.toContain("+4 tiles");
    expect(bar(phone(rich()), "done")).toContain('role="grid"');
    expect(bar(phone(rich()), "closed")).toContain("Your tiles are not lost");
    expect(bar(phone(rich()), "closed")).not.toContain("<button");
    expect(bar(mapAfter(null, joined())!, "question")).toBe("");
  });
});

describe("the class screen", () => {
  const ownHost = (l: Msg, serverTime = 5000) => ({ type: "ownHost", serverTime, map: { land: l, canPlant: 2 } });

  it("says how big the board will be in the lobby, and follows who joins", () => {
    const lobby = hostMapAfter(null, { type: "state", phase: "LOBBY", payoff: "MAP", map: { size: "BIGGER", cells: 78 } });
    expect(lobbyBoardText(lobby!, say)).toBe("The board has about 78 cells for the students here now. It is laid out when you press Start.");
    expect(hostMapAfter(lobby, { type: "lobby", map: { size: "BIGGER", cells: 82 } })?.cells).toBe(82);
    expect(hostMapAfter(lobby, { type: "state", payoff: "PICTURE" })).toBeNull();
    expect(hostMapAfter(null, ownHost(land()))).toBeNull();
  });

  it("restores the board on a reconnect without calling old patches news", () => {
    const s = hostMapAfter(null, { type: "state", phase: "ROUND", payoff: "MAP", map: { ...SHAPE, land: land({ patches: [{ cell: 6, team: 1 }] }), canPlant: 3 } })!;
    expect(s).toMatchObject({ canPlant: 3, news: null });
    expect(hostMapAfter(s, ownHost(land({ patches: [{ cell: 6, team: 1 }] })))?.news).toBeNull();
  });

  it("tells a new patch once, then the last minute, and says nothing for a cell that is simply planted", () => {
    const s = host(ownHost(land({ owners: [1, 1, 0, 0, 0, 0, 0, 0, 0, 2], empty: 7 })));
    expect(mapNews(s, 200_000, 5000, 3, say)).toBe("");
    const patched = hostMapAfter(s, ownHost(land({ patches: [{ cell: 6, team: 1 }] }), 9000))!;
    expect(mapNews(patched, 200_000, 9500, 3, say)).toBe("Green started a new patch.");
    expect(mapNews(patched, 200_000, 9000 + 60_000, 3, say)).toBe("");
    expect(mapNews(s, 59_000, 5000, 3, say)).toBe("1 minute left");
    expect(mapNews(s, 0, 5000, 3, say)).toBe("Time is up. Students are finishing the question they are on.");
    expect(mapNews(host(ownHost(land({ empty: 0 }))), 60_000, 5000, 3, say)).toBe("The whole board is planted!");
  });

  it("shows the board in words, each team's two figures and End now, and no student", () => {
    const l = land({ owners: [1, 1, 0, 0, 0, 0, 0, 0, 0, 2], empty: 7, teams: [team(1, "Green", { cells: 1, members: 3, each: "0.3" }), team(2, "Blue", { members: 0, rank: 0 })] });
    const html = show(MapHost, { map: host(ownHost(l)), own: OWN, serverNow: () => 61_000, onEnd: () => {} });
    expect(html).toContain('role="img" aria-label="The board: 1 of 8 cells are planted"');
    expect(html).toMatch(/<b>1<\/b> <small>cells<\/small>/);
    expect(html).toMatch(/<b>0\.3<\/b> <small>for each player<\/small>/);
    expect(html).toContain("no players yet");
    expect(html).toContain('role="timer">4:00');
    expect(html).toContain("End now");
    expect(count(html, 'role="status"')).toBe(1);
    expect(count(html, 'class="mt-cell')).toBe(10);
  });

  it("counts down before the round begins", () => {
    expect(show(MapHost, { map: host(), own: OWN, serverNow: () => -1000, onEnd: () => {} })).toContain('aria-label="Starting in 2"');
  });
});

describe("the count", () => {
  it("has one true winner line for every way it can end", () => {
    expect(winnerText(ending(), say)).toBe("Green wins the garden!");
    expect(winnerText(ending({ winners: [1, 2] }), say)).toBe("A tie: Green, Blue!");
    expect(winnerText(ending({ winners: [] }), say)).toBe("Nobody planted a cell this time, so no team wins.");
  });

  it("says that cells for each player decided it whenever the most cells did not win alone", () => {
    expect(decidedText(ending({ mostCells: [2] }), say)).toBe("The most cells for each player wins: 2.0. Blue planted the most cells in all, but teams are not the same size, so cells for each player decided it.");
    expect(decidedText(ending(), say)).toContain("Green, Blue planted the most cells in all");
    expect(decidedText(ending({ decidedByEach: false }), say)).toBe("The most cells for each player wins: 2.0.");
    expect(decidedText(ending({ winners: [], decidedByEach: false }), say)).toBe("");
  });

  it("says what was planted at the end, and that the board is full, only when it is so", () => {
    expect(countNotes(ending(), say)).toEqual(["1 cell was planted at the end, with tiles that were not spent."]);
    expect(countNotes(ending({ plantedAtEnd: 6, full: true }), say)).toEqual(["The whole board is planted!", "6 cells were planted at the end, with tiles that were not spent."]);
    expect(countNotes(ending({ plantedAtEnd: 0 }), say)).toEqual([]);
  });

  it("replays the board in the order it was planted and ends on the figures the server sent", () => {
    const e = ending();
    expect(replayAt(e, 0).owners).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
    expect(replayAt(e, replayMs(e) / 2).owners).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 2, 2]);
    const done = replayAt(e, replayMs(e) + 1);
    expect(done.owners).toEqual(e.board.land.owners);
    expect([done.count(1), done.count(2)]).toEqual([2, 2]);
    expect(replayMs(ending({ order: [] }))).toBe(0);
  });

  it("is the result and the finished board before anything moves, with the replay one press away", () => {
    const html = show(MapEnd, { ending: ending(), quiet: true });
    expect(html).toMatch(/<h1[^>]*>Green wins the garden!<\/h1>/);
    expect(html).toContain("Play the replay");
    expect(count(html, "is-winner")).toBe(1);
    expect(count(html, "is-auto")).toBe(1);
    expect(html.indexOf(">Green<")).toBeLessThan(html.indexOf(">Blue<"));
    expect(show(MapEnd, { ending: ending({ order: [], winners: [] }) })).not.toContain("replay");
    expect(bestFirst([{ ...ending().board.land.teams[0], rank: 0 }, ending().board.land.teams[1]]).map((t) => t.team)).toEqual([2, 1]);
  });
});

describe("a student's own ending", () => {
  const mine = (more: Msg = {}) => parseMapMine({ earned: 12, planted: 0, plantedForYou: 0, left: 0, over: 0, firstRight: 0, reached: 3, ...more })!;

  it("is true for a win, a shared win and every other team, and never says anyone lost", () => {
    expect([myTeamText(ending(), 1, say), myTeamText(ending(), 2, say)]).toEqual(["Your team wins!", "Your team planted 2 cells."]);
    expect(myTeamText(ending({ winners: [1, 2] }), 2, say)).toBe("Your team shares the win!");
    expect(myTeamText(ending({ winners: [] }), 2, say)).toBe("Nobody planted a cell this time, so no team wins.");
    expect(myTeamText(ending(), 0, say)).toBe("Your team was part of this garden.");
  });

  it("tells a student their own part, keeps apart what was planted for them, and never counts a zero", () => {
    expect(myPartLines(mine({ planted: 3, plantedForYou: 1, firstRight: 4 }), say)).toEqual([
      "You planted 3 cells yourself.",
      "At the end 1 cell was planted for you with the tiles you had left.",
      "You got 4 questions right the first time.",
    ]);
    expect(myPartLines(mine({ planted: 1, plantedForYou: 2, firstRight: 1 }), say)).toEqual([
      "You planted 1 cell yourself.",
      "At the end 2 cells were planted for you with the tiles you had left.",
      "You got 1 question right the first time.",
    ]);
    expect(myPartLines(mine(), say)).toEqual(["You were part of this garden."]);
  });

  it("does not tell who won before the class screen has counted", () => {
    const html = show(MapFinal, { ending: ending(), mine: mine({ planted: 3 }), team: 1 });
    expect(html).toContain("Look up at the class screen for the count.");
    expect(html).toContain("You planted 3 cells yourself.");
    expect(html).not.toMatch(/wins|mt-final/);
  });

  it("shows no place and no points", () => {
    const html = show(MapFinal, { ending: ending(), mine: mine({ planted: 3 }), team: 2, counted: true });
    expect(html).toContain("Your team planted 2 cells.");
    expect(html).toContain("You planted 3 cells yourself.");
    expect(html).not.toMatch(/points|place|2nd/);
  });
});

describe("the report", () => {
  const map = { ...ENDING, size: "SMALLER", land: { ...ENDING.land, teams: ENDING.land.teams.map((t) => ({ ...t, earned: 9, left: 3, over: 1, planters: 1 })) } };
  const round = { map, students: [{ id: "a", name: "Sara", team: 1, tiles: 9, cells: 2, cellsAtEnd: 0, tilesLeft: 3, tilesOver: 3 }, { id: "b", name: "Omar", team: 2, tiles: 9, cells: 1, cellsAtEnd: 1, tilesLeft: 4, tilesOver: 1 }] };

  it("reads the board, the teams best first and each student's figures", () => {
    const r = parseMapReport(round)!;
    expect(r.size).toBe("SMALLER");
    expect(r.teams[0]).toMatchObject({ team: 1, earned: 9, left: 3, over: 1, planters: 1 });
    expect(r.students[1]).toEqual({ name: "Omar", team: 2, tiles: 9, cells: 1, cellsAtEnd: 1, tilesLeft: 4, tilesOver: 1 });
    expect(parseMapReport({ students: [] })).toBeNull();
    expect(parseMapReport(null)).toBeNull();
  });

  it("shows the board, both tables, what was planted at the end as such, and that nothing here is a mark", () => {
    const html = show(MapReportView, { report: parseMapReport(round)! });
    expect(html).toContain("Green wins the garden!");
    expect(html).toContain("A dashed ring: planted at the end with tiles that were not spent");
    expect(count(html, "<caption")).toBe(2);
    expect(html).toContain("Planted for them at the end");
    expect(html).toContain("Omar");
    expect(html).toContain("they never reach the gradebook");
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note, demo and help, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "MAP")).toBe(MAP_TEAMS_HOW);
    expect(howToPlayGame("CLASSIC", false, "MAP")).not.toBe(MAP_TEAMS_HOW);
    expect(mapTeamsScenes().map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "MAP")).toEqual(mapTeamsScenes());
    expect(MAP_TEAMS_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(MAP_TEAMS_HELP.points.join(" ")).toMatch(/Tile Board/);
  });

  it("never states a price, or how full a board gets or how long that takes: the server may change all three", () => {
    const told = [MAP_TEAMS_HELP.summary, ...MAP_TEAMS_HELP.points, ...MAP_TEAMS_HOW.teacher, MAP_TEAMS_HOW.students, MAP_TEAMS_HOW.tip, ...mapTeamsScenes().flatMap((s) => [s.teacher, s.student ?? ""])].join(" ");
    expect(told).toContain("shows its price");
    expect(told).not.toMatch(/\d+ tiles?|costs? (\d|one|two|three)|quarters|half of (it|the board)|per ?cent|%/i);
    expect(readFileSync("src/lib/mapTeams.ts", "utf8")).not.toMatch(/TOP_PRICE|TILES_EACH/);
  });

  it("is on the host form, the class screen, the phone, the report and Every way to play", () => {
    const has = (file: string, parts: string[]) => {
      const text = readFileSync(file, "utf8");
      for (const part of parts) expect(text, file).toContain(part);
    };
    has("src/components/HostGame.tsx", ["...mapRequest(land,", "mapProblem(land, shownNames, roundMinutes, say)", "setLand({ ...land, on: false })", "payoffTeams > 0 ? false"]);
    has("src/components/live/HostScreen.tsx", ["hostMapAfter(l, m", "<MapHost", "<MapEnd", "|| building || mapOn || cubeOn || towerOn;"]);
    has("src/components/PlayerGame.tsx", ["mapAfter(l, m", 'type: "mapPlant", cell', "<MapFinal"]);
    has("src/app/teacher/games/[gameId]/page.tsx", ["<MapReportView report={mapReport}"]);
    has("src/app/teacher/how-to-play/page.tsx", ["tryMap()", "MAP_TEAMS_HELP.points", "how={MAP_TEAMS_HOW} scenes={mapTeamsScenes()}"]);
  });
});

describe("the look", () => {
  it("is built from theme variables only, keeps controls at 44 px, and moves only for people who have not asked for stillness", () => {
    const css = readFileSync("src/theme/map-teams.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    const still = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "");
    expect(css).not.toBe(still);
    expect(still).not.toMatch(/transition|animation/);
    expect(css).toMatch(/\.mt-item \{[^}]*min-height: 44px/);
    expect(css).toMatch(/\.mt-setup \.check \{ min-height: 44px/);
    expect(css).toMatch(/\.mt-chip \{[^}]*font-weight: 800; color: black/);
    expect(css).toMatch(/\.mt-pill \{[^}]*font-weight: 800[^}]*color: black/);
    expect(css).toContain("direction: ltr");
    expect(css).toContain("@media (forced-colors: active)");
  });

  it("gives every team a pattern of its own as well as its colour, and the letter on every cell", () => {
    const css = readFileSync("src/theme/map-teams.css", "utf8");
    const patterns = [2, 3, 4].map((n) => new RegExp("\\.team-" + n + " \\{ --pat: ([^}]+)\\}").exec(css)?.[1]);
    expect(new Set([...patterns, "none"]).size).toBe(4);
    const html = show(MapPicture, { board: ending().board });
    expect(count(html, "<b>G</b>")).toBe(3);
    expect(count(html, "<b>B</b>")).toBe(3);
    expect(html).toContain('aria-hidden="true"');
  });
});
