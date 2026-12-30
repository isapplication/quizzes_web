import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SoloPuzzle } from "../../components/SoloPuzzle";
import { allowedGames, ARCADE_GAMES, gameTitle, isPuzzle, puzzleStartText } from "../../lib/arcade";
import { droppedText, teamMarks, whatNowText } from "../../lib/cubeLines";
import { english } from "../../lib/say";
import {
  cubeAlone, goalText, type PieceNote, puzzleCardText, puzzleResultText, type PuzzleTurn, type PuzzleView, reachedText, towerAlone,
} from "../../lib/soloPuzzle";
import { placedText, towerMarks, towerNowText, towerText } from "../../lib/towerTeams";

// The look's fonts are fetched when the app is built; a test has none.
vi.mock("next/font/google", () => {
  const stub = () => ({ variable: "" });
  return { Andika: stub, Fredoka: stub, Inter: stub, Lexend: stub, Space_Grotesk: stub };
});

/** As SoloPuzzles.View sends it: a bead on peg 1, one more to drop. */
const cube = (over: Partial<PuzzleView> = {}, board: Record<string, unknown> = {}): PuzzleView => ({
  game: "CUBE", grade: 4, goal: 3, done: 0, pieces: 1, percent: 50, earned: 2, placed: 1, hints: true, flatOnly: true,
  last: { move: { place: 1, kind: 0 }, floor: 1, lines: 0, finishedFloor: false, matching: false, reachedGoal: false },
  board: { cube: 1, size: 4, places: "1" + "0".repeat(63), lines: [], teams: [{ team: 1, name: "", rank: 1, members: 1, lines: 0, beads: 1, finish: [2] }], ...board },
  ...over,
});
/** Two floors of 2 by 2 done, the second one matching, and one block on the open floor. */
const tower = (over: Partial<PuzzleView> = {}): PuzzleView => ({
  game: "TOWER", grade: 8, goal: 4, done: 3, pieces: 2, percent: 0, earned: 11, placed: 9, hints: false, flatOnly: true, last: null,
  board: { size: 2, teams: [{ team: 1, name: "", rank: 1, members: 1, height: 3, blocks: 9, open: "1000",
    floors: [{ kinds: "1123", matching: false }, { kinds: "1212", matching: true }] }] },
  ...over,
});
const landed = (over: Partial<NonNullable<PuzzleView["last"]>> = {}): PieceNote =>
  ({ ok: true, last: { move: { place: 1, kind: 0 }, floor: 1, lines: 0, finishedFloor: false, matching: false, reachedGoal: false, ...over } });
const refused: PieceNote = { ok: false, message: "That peg is full. Choose another peg." };

describe("Cube Lines and Tower alone (solo-3d-games-design.md)", () => {
  it("are games beside the three worlds, offered only when the server and the school offer them", () => {
    expect(ARCADE_GAMES).not.toContain("CUBE");
    expect(isPuzzle("CUBE") && isPuzzle("TOWER")).toBe(true);
    expect(isPuzzle("OASIS") || isPuzzle("NONE") || isPuzzle(null)).toBe(false);
    expect(allowedGames(["TOWER", "OASIS", "CUBE"])).toEqual(["OASIS", "CUBE", "TOWER"]);
    expect(allowedGames(["OASIS"])).toEqual(["OASIS"]);
    expect(gameTitle("CUBE") + ", " + gameTitle("TOWER") + ", " + gameTitle("OASIS")).toBe("Cube Lines, Tower, Oasis");
  });

  it("read the puzzle as a phone in the live game reads its board", () => {
    const phone = cubeAlone(cube(), { gained: 1, closer: true }, landed({ lines: 1 }), english)!;
    expect(phone).toMatchObject({ alone: true, team: 1, beads: 1, percent: 50, gained: { beads: 1, closer: true }, fresh: [1],
      note: { ok: true, peg: 1, layer: 1, lines: 1, message: null } });
    expect(phone.board?.places).toHaveLength(64);
    expect(towerAlone(cube(), null, null, english)).toBeNull();

    const built = towerAlone(tower(), null, landed({ move: { place: 2, kind: 3 }, floor: 2, finishedFloor: true, matching: true }), english)!;
    expect(built).toMatchObject({ alone: true, blocks: 2, hints: false, gained: null, note: { ok: true, floor: 2, place: 2, finishedFloor: true, matching: true } });
    expect(towerText(built.board!.towers[0], 2, english)).toBe("Your tower: 3 high. Floor 3 has 1 of 4 blocks.");
    expect(cubeAlone(tower(), null, null, english)).toBeNull();
  });

  it("light the place the last bead fell to, layer by layer", () => {
    expect(cubeAlone(cube(), null, landed({ move: { place: 6, kind: 0 }, floor: 3 }), english)!.fresh).toEqual([38]);
    expect(cubeAlone(cube(), null, refused, english)!.fresh).toEqual([]);
  });

  it("never speak of a team, a class screen or a clock to a student who plays alone", () => {
    const lone = cubeAlone(cube(), null, landed({ lines: 1 }), english)!;
    expect(droppedText(lone, 1, english)).toBe("Your bead is on peg A1, layer 1. That is a line!");
    expect(droppedText(cubeAlone(cube(), null, landed({ lines: 2 }), english)!, 1, english)).toContain("That is 2 lines at once!");
    expect(droppedText(cubeAlone(cube(), null, refused, english)!, 1, english)).toBe("That peg is full. Choose another peg.");
    const none = cubeAlone(cube({ pieces: 0 }), null, null, english)!;
    expect(whatNowText(none, 0, false, english)).toBe("You have dropped all your beads.");
    expect(whatNowText(none, 0, true, english)).toBe("You need a bead to drop. A right answer brings the next one closer.");
    const full = cubeAlone(cube({}, { places: "1".repeat(64) }), null, null, english)!;
    expect(whatNowText(full, 0, false, english)).toBe("Your cube is full. Every line you made counts.");
    const noBlocks = towerAlone(tower({ pieces: 0 }), null, null, english)!;
    expect(towerNowText(noBlocks, 0, 0, false, english)).toBe("You have placed all your blocks.");
    expect(placedText(towerAlone(tower(), null, refused, english)!, english)).toBe("That peg is full. Choose another peg.");
    expect(teamMarks(lone.board!.teams)).toEqual(["", ""]);
    expect(towerMarks(noBlocks.board!.towers)).toEqual({ 1: "" });
  });

  it("say how far the goal is, and that it was reached once", () => {
    expect(goalText({ game: "CUBE", goal: 3, done: 1 }, english)).toBe("Goal: 1 of 3 lines");
    expect(goalText({ game: "CUBE", goal: 1, done: 0 }, english)).toBe("Goal: 0 of 1 line");
    expect(goalText({ game: "CUBE", goal: 3, done: 5 }, english)).toBe("Goal reached: 5 lines");
    expect(goalText({ game: "TOWER", goal: 4, done: 4 }, english)).toBe("Goal reached: 4 of 4 high");
    expect(goalText({ game: "CUBE", goal: 0, done: 1 }, english)).toBe("1 line");
    expect(reachedText(cube(), landed({ reachedGoal: true }), english)).toContain("You reached your goal!");
    expect(reachedText(tower(), landed({ reachedGoal: true }), english)).toContain("your tower can still grow");
    expect(reachedText(cube(), landed(), english)).toBe("");
    expect(reachedText(cube(), refused, english)).toBe("");
  });

  it("tell the teacher the result in one cell and the rules in one card", () => {
    expect(puzzleResultText("CUBE", 2, 3, english)).toBe("2 of 3 lines");
    expect(puzzleResultText("CUBE", 5, 3, english)).toBe("5 lines (goal 3)");
    expect(puzzleResultText("TOWER", 0, 4, english)).toBe("0 of 4 high");
    expect(puzzleResultText("CUBE", 0, 0, english)).toBe("0 lines");
    expect(puzzleCardText("TOWER", english)).toContain("Tower needs at least 4 questions with a right answer, and is best for grades 3 to 12.");
    for (const game of ["CUBE", "TOWER"] as const) expect(puzzleStartText(game, english)).toContain("Wrong answers never take anything away.");
  });
});

describe("the puzzle on the page", () => {
  const drawn = (puzzle: PuzzleView, turn: PuzzleTurn | null, finished: boolean) =>
    renderToStaticMarkup(createElement(SoloPuzzle, { puzzle, turn, finished, onPlace: async () => refused }));

  it("is a bar beside a question: what is held, the goal, the way to the board, and what an answer brought", () => {
    const asking = drawn(cube(), null, false);
    for (const text of ["Beads: 1", "Goal: 0 of 3 lines", "Drop a bead", 'aria-valuenow="50"']) expect(asking).toContain(text);
    expect(asking).not.toContain("+1 bead");
    expect(drawn(cube(), { gained: 1, closer: true }, false)).toContain("+1 bead");
    expect(drawn(cube(), { gained: 0, closer: true }, false)).toContain("Your next bead is closer");
    expect(drawn(tower({ pieces: 0 }), null, false)).toContain("See the tower");
  });

  it("is the board itself after the last question, with no team list, no cube number and no clock", () => {
    const cubeEnd = drawn(cube(), null, true);
    expect(cubeEnd).toContain("Your cube");
    expect(cubeEnd).toContain("Drop the bead");
    const towerEnd = drawn(tower(), null, true);
    expect(towerEnd).toContain("Your tower");
    expect(towerEnd).toContain("Place the block");
    for (const page of [cubeEnd, towerEnd]) expect(page).not.toMatch(/The teams|Cube 1<|clock|class screen|undefined|NaN/);
  });

  it("points out a finishing peg only when the server sends one", () => {
    expect(drawn(cube(), null, true)).toContain("Your bead would finish a line here.");
    const team = { team: 1, name: "", rank: 1, members: 1, lines: 0, beads: 1 };
    expect(drawn(cube({ hints: false }, { teams: [team] }), null, true)).not.toContain("Your bead would finish a line here.");
  });
});

describe("where it is", () => {
  const has = (file: string, parts: string[]) => {
    const text = readFileSync(file, "utf8");
    for (const part of parts) expect(text, file).toContain(part);
  };
  it("is on the play page, the assign box, the practice link, the report, the admin page and Every way to play", () => {
    has("src/app/a/[code]/page.tsx", ['+ "/piece"', "attemptKey: key, place, kind, placed", '"board_moved_on"', "finished={false}", "finished onPlace"]);
    has("src/components/AssignBox.tsx", ["puzzleCardText(game, say)", 'game === "NONE" || isPuzzle(game) ? null : breakEvery']);
    has("src/app/teacher/quiz/[quizId]/page.tsx", ["{ quizId, game: practiceGame }"]);
    has("src/app/teacher/assignments/[id]/page.tsx", ["puzzleResultText(a.game, t.built ?? 0, t.builtOf ?? 0, say)"]);
    has("src/app/admin/arcade-games/page.tsx", ["data.offered ?? ARCADE_GAMES"]);
    has("src/app/teacher/how-to-play/page.tsx", ["tryAlone(g)", '"/api/v1/assignments/practice-link"']);
  });

  it("knows what the server refuses, in every language", async () => {
    for (const locale of ["fr", "zh", "pt", "es", "ar"]) {
      const { words } = await import("../../lib/words/" + locale + ".ts") as { words: Record<string, string> };
      for (const text of ["There is no such peg on this cube. Choose one of the pegs you see.", "There is no such place on this floor. Choose one of the places you see.",
        "Choose what your block is: stone, window or garden.", "You have no bead to drop. A right answer brings the next one closer.",
        "You have no block to place. A right answer brings the next one closer.", "That peg is full. Choose another peg.",
        "There is a block there already. You still have your block: choose another place.",
        "This page was behind, so nothing was placed. Look at the board as it is now, then choose again."]) expect(words, locale).toHaveProperty([text]);
    }
  });
});
