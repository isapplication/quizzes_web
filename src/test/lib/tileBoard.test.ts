import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TileBoard } from "../../components/live/TileBoard";
import { sayIn } from "../../lib/say";
import { columns, fairBoard, outcome, parseTiles, places, playedLabel, resultLine, teamInitial, type TilePlay, type Tiles, winLine } from "../../lib/tileBoard";

/*
 * Tile Board on the screens. The server decides every turn and point; what is checked here is how its message is read,
 * and that the board names every team in words as well as by colour.
 */

const play = (over: Partial<TilePlay> = {}): TilePlay => ({ tile: 0, team: 1, round: 1, correct: true, points: 100, stealer: 0, stolenPoints: 0, ...over });
function board(over: Partial<Tiles> = {}): Tiles {
  return {
    each: 3, count: 6, covered: false, steal: true, turn: { team: 2, round: 1, worth: 100 }, plays: [], open: null, missed: [],
    teams: [{ team: 1, name: "Rockets", score: 100 }, { team: 2, name: "Comets", score: 0 }], ...over,
  };
}

describe("reading the server's tiles", () => {
  it("reads a board, with no open tile and nothing missed yet", () => {
    const t = parseTiles({ each: 3, count: 6, teams: [{ team: 1, name: "Rockets", score: 0 }], covered: true, steal: false, turn: null });
    expect(t?.covered).toBe(true);
    expect(t?.plays).toEqual([]);
    expect(t?.open).toBeNull();
    expect(t?.missed).toEqual([]);
  });
  it("is nothing for a game that has no board", () => {
    expect(parseTiles(undefined)).toBeNull();
    expect(parseTiles({ count: 6 })).toBeNull();
  });
  it("keeps what has been tried on the open tile", () => {
    const t = parseTiles({ ...board(), open: { tile: 2, team: 1, round: 1, worth: 100, answered: false, offered: false, stealing: false, stealer: 0, stealWorth: 0 } });
    expect(t?.open?.tried).toEqual([]);
  });
});

describe("the board's numbers", () => {
  it("uses only the turns every team gets, so no team is ahead", () => {
    expect(fairBoard(10, 12, 3)).toEqual({ each: 3, count: 9 });
    expect(fairBoard(30, 12, 5)).toEqual({ each: 2, count: 10 });
    expect(fairBoard(4, 12, 6)).toEqual({ each: 0, count: 0 });
  });
  it("lays the tiles in three, four or five columns", () => {
    expect([6, 12, 20].map(columns)).toEqual([3, 4, 5]);
  });
  it("gives a stolen tile to the team that stole it", () => {
    expect(outcome(play({ correct: false, points: 0, stealer: 2, stolenPoints: 50 }))).toEqual({ team: 2, how: "stole" });
    expect(outcome(play({ correct: false, points: 0 }))).toEqual({ team: 1, how: "missed" });
    expect(outcome(play({ correct: false, points: 50 })).how).toBe("part");
  });
  it("puts teams level on points in the same place", () => {
    const t = board({ teams: [{ team: 1, name: "A", score: 300 }, { team: 2, name: "B", score: 300 }, { team: 3, name: "C", score: 100 }] });
    expect(places(t).map((p) => p.rank)).toEqual([1, 1, 3]);
    expect(winLine(t)).toBe("A tie: A and B!");
    expect(winLine(board({ teams: [{ team: 1, name: "Rockets", score: 5 }, { team: 2, name: "Comets", score: 1 }] }))).toBe("Rockets win!");
  });
  it("counts covered scores as nothing when placing teams", () => {
    expect(places(board({ teams: [{ team: 1, name: "A", score: null }] }))[0].score).toBe(0);
  });
});

describe("the words", () => {
  it("names the team, never only its colour", () => {
    const t = board({ plays: [play({ tile: 3 })] });
    expect(playedLabel(t, t.plays[0])).toBe("Tile 4: Rockets got it right. Undo it");
    expect(resultLine(t, play({ correct: false, points: 0, stealer: 2, stolenPoints: 50 }))).toBe("Stolen! 50 points for Comets");
    expect(resultLine(t, play({ correct: false, points: 0 }))).toBe("No points this time");
    expect(teamInitial(" rockets")).toBe("R");
  });
  it("says it in another language too", () => {
    const fr = sayIn("fr");
    expect(winLine(board({ teams: [{ team: 1, name: "Rockets", score: 5 }] }), fr)).toBe("Rockets gagne !");
    expect(resultLine(board(), play(), fr)).toBe("Bravo ! 100 points pour Rockets");
  });
});

const noop = () => {};
const draw = (view: "lobby" | "tiles" | "podium", t: Tiles, ranked = true) =>
  renderToStaticMarkup(createElement(TileBoard, { view, tiles: t, question: null, closed: null, ranked, band: "m68", quiet: true, locale: "en", reportHref: "/teacher/games/g1", send: noop, sound: noop }));

describe("the screens", () => {
  it("shows the lobby's teams and a start button, with no PIN", () => {
    const html = draw("lobby", board());
    expect(html).toContain("Rockets");
    expect(html).toContain("Start game");
    expect(html).not.toMatch(/PIN:/);
  });
  it("shows every tile as a button the teacher taps, and names whose turn it is", () => {
    const html = draw("tiles", board());
    expect((html.match(/data-tile=/g) ?? []).length).toBe(6);
    expect(html).toContain("Comets, choose a tile");
    expect(html).toContain("Round 1 of 3: 100 points");
  });
  it("shows a played tile with its team's name, and covers scores when asked", () => {
    const t = board({ covered: true, plays: [play({ tile: 1 })], teams: [{ team: 1, name: "Rockets", score: null }, { team: 2, name: "Comets", score: null }] });
    const html = draw("tiles", t);
    expect(html).toContain("Tile 2: Rockets got it right. Undo it");
    expect(html).toContain("Covered");
    expect(html).toContain("Take 50 from Rockets");
  });
  it("offers the winners once every tile is open", () => {
    const html = draw("tiles", board({ turn: null }));
    expect(html).toContain("Every tile is open");
    expect(html).toContain("Show the winners");
  });
  it("ends with a podium and the report link, or without places for the youngest", () => {
    const t = board({ turn: null, plays: [play()] });
    const ranked = draw("podium", t);
    expect(ranked).toContain("Rockets win!");
    expect(ranked).toContain("/teacher/games/g1");
    expect(ranked).toContain("Every question was answered right first time");
    const missed = draw("podium", { ...t, missed: [{ tile: 4, text: "What is 7 x 8?", qtype: "QUIZ", choices: ["54", "56"], correctIndexes: [1], explanation: "Seven eights are fifty-six." }] });
    expect(missed).toContain("Worth another look (1)");
    expect(missed).toContain("56");
    expect(draw("podium", board({ turn: null }))).toContain("No tile was played");
    const plain = draw("podium", t, false);
    expect(plain).toContain("Well played, everyone!");
    expect(plain).not.toContain("win!");
    expect(plain).not.toContain("tb-podium");
  });
});
