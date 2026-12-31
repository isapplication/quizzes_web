import { readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CubeEnd, CubeFinal, CubeHost, CubePhoneBar, CubeReportView, CubeSetup, DropPanel, FlatCube } from "../../components/live/CubeLines";
import { CUBE_LINES_HELP, CUBE_LINES_HOW, cubeLinesScenes, demoScenesOfGame, howToPlayGame } from "../../lib/howToPlay";
import {
  bestFirst, broughtText, countAt, countMs, cubeAdvice, cubeAfter, cubeClosedText, cubeDecidedText, type CubeEnding, cubeMinutes, cubeNews, type CubePhone, cubeProblem,
  cubeRequest, cubeSizeFor, cubeText, cubeWinnerText, droppedText, hintsShown, type HostCube, hostCubeAfter, landingPlace, lastDropText, layerOf, linedPlaces, lobbyCubeText,
  myPartLines, myTeamText, newBeads, newCubeText, NEW_CUBE, nextPeg, parseBoard, parseCube, parseCubeEnding, parseCubeMine, parseCubeReport, pegLabel, pegName, pegOf, pegRows,
  whatNowText,
} from "../../lib/cubeLines";
import { parseOwnHost } from "../../lib/ownPace";
import { english as say, sayIn } from "../../lib/say";

/*
 * Cube Lines' web side. The game server decides every bead, line and place (CubeBoardTest, CubeLinesGameTest); these check
 * that its messages are read safely in any order, that what a phone shows about a peg is true, that every sentence is true
 * of whoever reads it, and that nothing is told by colour or movement alone.
 */

type Msg = Record<string, unknown>;
const count = (html: string, part: string) => html.split(part).length - 1;
const show = <P extends object>(c: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(c, props));

/** A cube of 4 with these teams at these places, everything else empty. */
const places = (at: Record<number, number>, size = 4) => Array.from({ length: size ** 3 }, (_, i) => at[i + 1] ?? 0).join("");
const team = (n: number, name: string, more: Msg = {}) => ({ team: n, name, rank: n, lines: 0, beads: 0, members: 2, ...more });
const board = (at: Record<number, number> = {}, more: Msg = {}) => ({ cube: 1, size: 4, places: places(at), lines: [], teams: [team(1, "Green"), team(2, "Blue")], ...more });
const beads = (more: Msg = {}) => ({ beads: 1, percent: 0, earned: 1, dropped: 0, ...more });
const start = (b: Msg = board()) => ({ type: "cubeStart", flatOnly: false, hints: true, board: b, beads: 0, percent: 0, earned: 0, dropped: 0, serverTime: 1 });
const phone = (...ms: Msg[]): CubePhone => ms.reduce<CubePhone | null>(cubeAfter, cubeAfter(cubeAfter(null, { type: "joined", payoff: "CUBE", team: 1 }), start()))!;
const dropped = (more: Msg = {}) => ({ type: "cubeDropped", ok: true, peg: 7, place: 7, layer: 1, lines: [], ...beads({ beads: 0, dropped: 1 }), board: board({ 7: 1 }), ...more });
const holding = phone({ type: "ownResult", cube: beads({ gained: 1, closer: true }) });
const OWN = parseOwnHost({ startsAt: 1000, endsAt: 301_000, serverTime: 2000, right: 12, moving: 3, finished: 0, offline: 0, stuck: 0, dots: [] })!;
const host = (...ms: Msg[]): HostCube => ms.reduce<HostCube | null>(hostCubeAfter, hostCubeAfter(hostCubeAfter(null, { type: "state", phase: "LOBBY", payoff: "CUBE", cube: { size: 4, flatOnly: false } }), start()))!;

const LINE_1 = { team: 1, places: [1, 2, 3, 4] };
const LINE_2 = { team: 2, places: [5, 6, 7, 8] };
const ENDING = {
  size: 4, flatOnly: false, dropped: 9, winners: [1],
  cubes: [{ cube: 1, size: 4, places: places({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 2, 7: 2, 8: 2 }), lines: [LINE_1, LINE_2] }, { cube: 2, size: 4, places: places({ 1: 1, 6: 1, 11: 1, 16: 1 }), lines: [{ team: 1, places: [1, 6, 11, 16] }] }],
  teams: [team(1, "Green", { lines: 2, beads: 8 }), team(2, "Blue", { lines: 1, beads: 4 })],
};
const ending = (more: Msg = {}): CubeEnding => parseCubeEnding({ ...ENDING, ...more })!;

describe("the setup card", () => {
  const on = { ...NEW_CUBE, on: true };
  const names = ["Green", "Blue"];

  it("sends nothing when it is off or the game has no own-pace round, and only its own fields when it is on", () => {
    expect(cubeRequest(NEW_CUBE, names, true)).toEqual({});
    expect(cubeRequest(on, names, false)).toEqual({});
    expect(cubeRequest(on, names, true)).toEqual({ payoff: "CUBE", picture: null, teamCount: 2, teamNames: names, teamDevices: "EACH", cubeHints: null });
    expect(cubeRequest({ ...on, hints: false }, ["Green"], true)).toMatchObject({ teamNames: null, cubeHints: false });
  });

  it("names what stops it with the API's own codes", () => {
    expect(cubeProblem(on, names, 5, say)).toBeNull();
    expect(cubeProblem(NEW_CUBE, [], 2, say)).toBeNull();
    expect(cubeProblem(on, ["", ""], 5, say)).toBeNull();
    expect(cubeProblem({ ...on, teams: 5 }, names, 5, say)?.code).toBe("invalid_cube_teams");
    expect(cubeProblem(on, names, 3, say)?.code).toBe("invalid_cube_length");
    expect(cubeProblem(on, ["G", "Blue"], 5, say)?.code).toBe("invalid_team_names");
    expect(cubeProblem(on, ["Blue", "blue "], 5, say)?.message).toBe("Two teams have the same name. Give each team its own name.");
    expect([2, 3, 5, 10].map(cubeMinutes)).toEqual([5, 5, 5, 10]);
  });

  it("advises a small class, and lets the look decide the hints until the teacher does", () => {
    expect([1, 12, 13, 40].map(cubeSizeFor)).toEqual([4, 4, 5, 5]);
    expect(cubeAdvice({ ...on, students: 30 }, 5, say)).toBe("For 30 students the cube is 5 beads wide, 5 deep and 5 high.");
    expect(cubeAdvice({ ...on, students: 8 }, 5, say)).toContain("2 teams and 10 minutes give the best game");
    expect(cubeAdvice({ ...on, students: 8 }, 10, say)).not.toContain("best game");
    expect([hintsShown(on, 5), hintsShown(on, 6), hintsShown({ ...on, hints: true }, 9), hintsShown({ ...on, hints: false }, 3)]).toEqual([true, false, true, false]);
    const html = show(CubeSetup, { value: { ...on, teams: 3 }, onChange: () => {}, minutes: 2, look: 4, teamNames: names, names: null, note: "Cube Lines is off now, because a round has one payoff." });
    expect(html).toContain("Cube Lines lasts 5 or 10 minutes. Choose one of them.");
    expect(html).toContain("Cube Lines is off now, because a round has one payoff.");
    expect(count(html, "<option")).toBe(3);
  });
});

describe("the cube's numbers", () => {
  it("knows a place's peg and layer, and where a bead would land", () => {
    const cube = parseCube(board({ 7: 1, 23: 2 }))!;
    expect([pegOf(7, 4), layerOf(7, 4), pegOf(23, 4), layerOf(23, 4), pegOf(64, 4), layerOf(64, 4)]).toEqual([7, 1, 7, 2, 16, 4]);
    expect(landingPlace(cube, 7)).toBe(39);
    expect(landingPlace(cube, 8)).toBe(8);
    expect(landingPlace(parseCube(board({ 7: 1, 23: 2, 39: 1, 55: 1 }))!, 7)).toBe(0);
    expect([pegName(1, 4), pegName(4, 4), pegName(5, 4), pegName(25, 5)]).toEqual(["A1", "D1", "A2", "E5"]);
  });

  it("lays the pegs out from each side, and four quarters bring them back", () => {
    expect(pegRows(4, 0)[0]).toEqual([1, 2, 3, 4]);
    // From the right: the near corner on that side comes to the left hand, the far row is the left column.
    expect(pegRows(4, 1)[0]).toEqual([13, 9, 5, 1]);
    expect(pegRows(4, 2)[0]).toEqual([16, 15, 14, 13]);
    expect(pegRows(4, 3)[0]).toEqual([4, 8, 12, 16]);
    expect(pegRows(5, 4)).toEqual(pegRows(5, 0));
    expect(pegRows(5, -1)).toEqual(pegRows(5, 3));
    for (const turns of [0, 1, 2, 3]) expect(pegRows(5, turns).flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it("moves with the arrows over the pegs as they are shown, and stops at an edge", () => {
    const rows = pegRows(4, 0);
    expect([nextPeg(1, "ArrowRight", rows), nextPeg(1, "ArrowDown", rows), nextPeg(1, "ArrowLeft", rows), nextPeg(16, "ArrowDown", rows)]).toEqual([2, 5, null, null]);
    expect(nextPeg(13, "ArrowRight", pegRows(4, 1))).toBe(9);
    expect(nextPeg(1, "Enter", rows)).toBeNull();
    expect(nextPeg(99, "ArrowRight", rows)).toBeNull();
  });

  it("refuses a cube it cannot read, and finds the beads that are new", () => {
    expect(parseCube(null)).toBeNull();
    expect(parseCube({ ...board(), size: 6 })).toBeNull();
    expect(parseCube({ ...board(), places: "0011" })).toBeNull();
    expect(parseCube({ ...board(), places: "x".repeat(64) })).toBeNull();
    expect(parseBoard({ ...board(), lines: [LINE_1, { team: 1, places: [99] }] })!.lines).toEqual([LINE_1]);
    const [one, two] = [parseCube(board({ 7: 1 }))!, parseCube(board({ 7: 1, 23: 2 }))!];
    expect(newBeads(one, two)).toEqual([23]);
    expect(newBeads(two, two)).toEqual([]);
    // On a fresh cube every bead is new, whatever the last one had in that place.
    expect(newBeads(two, { ...one, cube: 2 })).toEqual([7]);
    expect([...linedPlaces({ lines: [LINE_1, { team: 1, places: [4, 7, 10, 13] }] })]).toEqual([1, 2, 3, 4, 7, 10, 13]);
  });
});

describe("the phone", () => {
  it("is null in any other game and empty until the round starts", () => {
    expect(cubeAfter(null, { type: "joined", payoff: "MAP" })).toBeNull();
    expect(cubeAfter(null, { type: "cubeBoard", board: board() })).toBeNull();
    expect(cubeAfter(null, { type: "joined", payoff: "CUBE", team: 2 })).toMatchObject({ board: null, team: 2, beads: 0 });
    expect(show(CubePhoneBar, { phone: cubeAfter(null, { type: "joined", payoff: "CUBE", team: 2 })!, stage: "question" as const, onDrop: () => {} })).toBe("");
  });

  it("comes back to its beads and the cube after a reload, with no bead falling again", () => {
    const back = cubeAfter(null, { type: "joined", payoff: "CUBE", team: 2, cube: { board: board({ 7: 1 }), flatOnly: true, hints: false, ...beads({ beads: 2, percent: 33 }) } })!;
    expect(back).toMatchObject({ team: 2, flatOnly: true, beads: 2, percent: 33, fresh: [], note: null });
  });

  it("keeps the beads of the last answer and of each drop, and leaves other messages alone", () => {
    expect(holding).toMatchObject({ beads: 1, gained: { beads: 1, closer: true } });
    expect(broughtText(holding, say)).toBe("+1 bead");
    expect(broughtText(phone({ type: "ownResult", cube: beads({ gained: 2 }) }), say)).toBe("+2 beads");
    expect(broughtText(phone({ type: "ownResult", cube: beads({ beads: 0, percent: 50, gained: 0, closer: true }) }), say)).toBe("Your next bead is closer");
    expect(broughtText(phone({ type: "ownResult", cube: beads({ gained: 0, closer: false }) }), say)).toBe("");
    expect(cubeAfter(holding, { type: "ownResult" })).toBe(holding);
    expect(cubeAfter(holding, { type: "tick" })).toBe(holding);
    const after = cubeAfter(holding, dropped())!;
    expect(after).toMatchObject({ beads: 0, fresh: [7], note: { ok: true, peg: 7, layer: 1 } });
    expect(cubeAfter(after, { type: "cubeBoard", board: board({ 7: 1, 8: 2 }) })).toMatchObject({ beads: 0, fresh: [8] });
  });

  it("says what is on a peg, that it is full, and that a bead would finish a line there", () => {
    const b = parseBoard(board({ 7: 1, 23: 2, 8: 1, 24: 1, 40: 2, 56: 1 }, { teams: [team(1, "Green", { finish: [7] }), team(2, "Blue")] }))!;
    expect(pegLabel(1, b, 1, say)).toBe("Peg A1, empty.");
    expect(pegLabel(7, b, 1, say)).toBe("Peg C2. From the bottom: Green, Blue. Your bead would finish a line here.");
    expect(pegLabel(7, b, 2, say)).toBe("Peg C2. From the bottom: Green, Blue.");
    expect(pegLabel(8, b, 1, say)).toBe("Peg D2, full. From the bottom: Green, Green, Blue, Green.");
  });

  it("says what to do now, in every state", () => {
    expect(whatNowText(phone(), 0, true, say)).toBe("You need a bead to drop. A right answer brings the next one closer.");
    expect(whatNowText(phone(), 0, false, say)).toBe("You have dropped all your beads. Watch the cube on the class screen.");
    expect(whatNowText(holding, 0, true, say)).toBe("Choose a peg. Your bead falls to the lowest free place on it.");
    expect(whatNowText(holding, 7, true, say)).toBe("On peg C2 your bead lands on layer 1.");
    const full = cubeAfter(holding, { type: "cubeBoard", board: board({ 7: 1, 23: 2, 39: 1, 55: 1 }) })!;
    expect(whatNowText(full, 7, true, say)).toBe("Peg C2 is full. Choose another one.");
  });

  it("says where the bead went, that another got there first, and each line it made", () => {
    expect(droppedText(holding, 0, say)).toBe("");
    expect(droppedText(cubeAfter(holding, dropped())!, 1, say)).toBe("Your bead is on peg C2, layer 1.");
    expect(droppedText(cubeAfter(holding, dropped({ layer: 2 }))!, 1, say)).toBe("Your bead is on peg C2, layer 2. Another bead landed there first, so yours is on top of it.");
    expect(droppedText(cubeAfter(holding, dropped({ lines: [[1, 2, 3, 4]] }))!, 1, say)).toBe("Your bead is on peg C2, layer 1. That is a line for your team!");
    expect(droppedText(cubeAfter(holding, dropped({ lines: [[1], [2]] }))!, 1, say)).toContain("That is 2 lines for your team!");
  });

  it("says a refusal in the game server's words, in the student's language, and keeps the bead", () => {
    for (const message of ["The cube opens when the round starts. Wait for the countdown.", "Time is up, so the cube is closed. Look up at the class screen for the count.",
      "That cube is full and a new one has started. You still have your bead: choose a peg on the new cube.", "You have dropped all your beads, and there are no more questions to earn one with.",
      "You have no bead to drop. A right answer brings the next one closer.", "There is no such peg on this cube. Choose one of the pegs you see.", "That peg is full. Choose another peg."]) {
      const refused = cubeAfter(holding, { type: "cubeDropped", ok: false, peg: 7, reason: "x", message, ...beads(), board: board() })!;
      expect(refused.beads).toBe(1);
      expect(droppedText(refused, 1, say)).toBe(message);
      for (const locale of ["fr", "zh", "pt", "es", "ar"] as const) expect(droppedText(refused, 1, sayIn(locale)), locale).not.toBe(message);
    }
    expect(droppedText(cubeAfter(holding, { type: "cubeDropped", ok: false, peg: 7 })!, 1, say)).toBe("The bead was not dropped, and you still have it. Choose a peg again.");
  });

  it("shows how far the next bead is in words and as a value, and only the way to the cube while a question is open", () => {
    const html = show(CubePhoneBar, { phone: phone({ type: "ownResult", cube: beads({ beads: 0, percent: 66, gained: 0, closer: true }) }), stage: "result" as const, onDrop: () => {} });
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="66"');
    expect(html).toContain("Your next bead is closer");
    expect(html).toContain("See the cube");
    expect(html).not.toContain('role="grid"');
    expect(show(CubePhoneBar, { phone: holding, stage: "question" as const, onDrop: () => {} })).toContain("Drop a bead");
    expect(show(CubePhoneBar, { phone: holding, stage: "question" as const, onDrop: () => {} })).not.toContain("+1 bead");
    expect(show(CubePhoneBar, { phone: holding, stage: "done" as const, onDrop: () => {} })).toContain('role="grid"');
    const closed = show(CubePhoneBar, { phone: holding, stage: "closed" as const, onDrop: () => {} });
    expect(closed).toContain(cubeClosedText(holding, say));
    expect(closed).not.toContain("<button");
    expect(cubeClosedText(phone(), say)).toBe("The cube is closed. Look up at the class screen for the count.");
  });

  it("is played with real buttons: one tab stop, every peg named, a full peg still readable, hints never only a colour", () => {
    const b = board({ 8: 1, 24: 1, 40: 2, 56: 1 }, { teams: [team(1, "Green", { finish: [7] }), team(2, "Blue")] });
    const html = show(DropPanel, { phone: cubeAfter(holding, { type: "cubeBoard", board: b })!, more: true, onDrop: () => {} });
    expect(count(html, "data-peg=")).toBe(16);
    expect(count(html, 'tabindex="0"')).toBe(1);
    expect(count(html, 'role="row"')).toBe(4);
    expect(html).toContain('aria-label="Peg D2, full. From the bottom: Green, Green, Blue, Green."');
    expect(count(html, "★")).toBe(1);
    // The bead is dropped by a button of its own, and it says why it cannot be pressed yet instead of vanishing.
    expect(html).toContain('aria-disabled="true">Drop the bead');
    expect(html).toContain("Choose a peg. Your bead falls to the lowest free place on it.");
  });
});

describe("the flat picture", () => {
  it("draws every layer, each team with its own shape and letter, and marks lines, the chosen peg and where the bead lands", () => {
    const cube = parseBoard(board({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 9: 3, 13: 4 }, { lines: [LINE_1], teams: [team(1, "Green"), team(2, "Blue"), team(3, "Red"), team(4, "Gold")] }))!;
    const html = show(FlatCube, { cube, teams: cube.teams, chosen: 5, fresh: [13], label: cubeText(cube, say) });
    expect(count(html, "<figure")).toBe(4);
    expect(html).toContain('aria-label="Cube 1: 7 of 64 places have a bead"');
    expect(html).toContain("Layer 1, the bottom");
    expect(html).toContain("Layer 4, the top");
    expect(count(html, " is-line")).toBe(4);
    expect(count(html, " is-new")).toBe(1);
    expect(count(html, " is-ghost")).toBe(1);
    // The chosen peg is marked on every layer: one bead already on it, one ghost, two still empty above.
    expect(count(html, " is-column")).toBe(3);
    // Green and Gold begin alike, so those two have their numbers instead.
    for (const letter of ["1", "B", "R", "4"]) expect(html).toContain(">" + letter + "</text>");
    expect(html).toContain("<rect class=\"cu-body\"");
    expect(html).toContain("<path class=\"cu-body\"");
    expect(html).toContain("cu-body is-ring");
  });
});

describe("the class screen", () => {
  it("is fed by its own messages only, and shows who dropped the last bead under the name this screen may show", () => {
    expect(hostCubeAfter(null, { type: "state", payoff: "MAP" })).toBeNull();
    expect(hostCubeAfter(null, { type: "ownHost", cube: {} })).toBeNull();
    const lobby = hostCubeAfter(null, { type: "state", phase: "LOBBY", payoff: "CUBE", cube: { size: 4, flatOnly: false } })!;
    expect(lobbyCubeText(lobby, say)).toBe("The cube is 4 beads wide, 4 deep and 4 high for the students here now. It is set when you press Start.");
    expect(lobbyCubeText(hostCubeAfter(lobby, { type: "lobby", cube: { size: 5 } })!, say)).toContain("5 beads wide");
    const h = host({ type: "ownHost", cube: { board: board({ 7: 1 }), flatOnly: false, canDrop: 3, last: { id: "u1", name: "Omar", team: 1, lines: 0, drop: 1 } } });
    expect(h).toMatchObject({ canDrop: 3, fresh: [7] });
    expect(lastDropText(host(), "", say)).toBe("Right answers earn beads. The first one is on its way.");
    expect(lastDropText(h, "Player 4", say)).toBe("Last bead: Player 4, Green");
    expect(lastDropText({ ...h, last: { ...h.last!, lines: 1 } }, "Omar", say)).toBe("Omar finished a line for Green!");
    expect(lastDropText({ ...h, last: { ...h.last!, lines: 2 } }, "Omar", say)).toBe("Omar finished 2 lines for Green!");
    const html = show(CubeHost, { cube: h, own: OWN, serverNow: () => 100_000, nameOf: () => "Player 4", onEnd: () => {} });
    expect(html).toContain("Last bead: Player 4, Green");
    expect(html).not.toContain("Omar");
    expect(html).toContain("Holding a bead");
    expect(html).toContain("End now");
  });

  it("counts down first, and reads its news out only a few times in a round", () => {
    expect(show(CubeHost, { cube: host(), own: OWN, serverNow: () => 0, nameOf: (_, n) => n, onEnd: () => {} })).toContain("Starting in 1");
    expect(cubeNews(host(), 200_000, 3, say)).toBe("");
    expect(cubeNews(host(), 59_000, 3, say)).toBe("1 minute left");
    expect(cubeNews(host(), 29_000, 3, say)).toBe("30 seconds left");
    expect(cubeNews(host(), 0, 3, say)).toBe("Time is up. Students are finishing the question they are on.");
    expect(cubeNews(host(), 0, 0, say)).toBe("Time is up.");
    const second = host({ type: "ownHost", cube: { board: board({ 7: 1 }, { cube: 2 }), canDrop: 0 } });
    expect(cubeNews(second, 200_000, 3, say)).toBe("Cube 1 is full, and its lines stay counted. Cube 2 has started.");
    expect(newCubeText(parseCube(board({ 1: 1, 2: 1, 3: 1, 5: 1 }, { cube: 2 }))!, say)).toBe("");
  });
});

describe("the count and the ending", () => {
  it("counts the lines in the order they were made, cube after cube, and ends on every team's number", () => {
    const e = ending();
    expect(countMs(e)).toBe(3_000);
    expect(countMs(ending({ cubes: [{ cube: 1, size: 4, places: places({ 1: 1 }), lines: [] }] }))).toBe(0);
    expect(countMs(ending({ cubes: [{ ...ENDING.cubes[0], lines: Array.from({ length: 200 }, () => LINE_1) }] }))).toBe(18_000);
    expect(countAt(e, 0)).toMatchObject({ counted: 1, line: LINE_1, cube: { cube: 1 } });
    expect(countAt(e, 1_100)).toMatchObject({ counted: 2, line: LINE_2 });
    const last = countAt(e, 99_999);
    expect(last).toMatchObject({ counted: 3, cube: { cube: 2 } });
    expect([last.count(1), last.count(2)]).toEqual([2, 1]);
  });

  it("names the winner, a tie, or nobody, and what decided it", () => {
    expect(cubeWinnerText(ending(), say)).toBe("Green wins the cube!");
    expect(cubeDecidedText(ending(), say)).toBe("The most lines wins: 2 lines.");
    expect(cubeWinnerText(ending({ winners: [1, 2] }), say)).toBe("A tie: Green, Blue!");
    expect(cubeDecidedText(ending({ winners: [2] }), say)).toBe("The most lines wins: 1 line.");
    expect(cubeWinnerText(ending({ winners: [] }), say)).toBe("Nobody made a line this time, so no team wins.");
    expect(cubeDecidedText(ending({ winners: [] }), say)).toBe("");
    expect(bestFirst([team(1, "A", { rank: 2 }), team(2, "B", { rank: 1 }), team(3, "C", { rank: 0 })].map((t) => ({ ...t, finish: [] }))).map((t) => t.team)).toEqual([2, 1, 3]);
    expect(parseCubeEnding(null)).toBeNull();
    expect(parseCubeEnding({ cubes: [] })).toBeNull();
    const html = show(CubeEnd, { ending: ending() });
    expect(html).toContain("Green wins the cube!");
    expect(html).toContain("Count again");
    // Every cube can be looked at again, not only the last one.
    expect(count(html, "aria-pressed=")).toBe(2);
  });

  it("tells a student about their team and their own part, never a place or a loss", () => {
    expect(myTeamText(ending(), 1, say)).toBe("Your team wins!");
    expect(myTeamText(ending({ winners: [1, 2] }), 2, say)).toBe("Your team shares the win!");
    expect(myTeamText(ending(), 2, say)).toBe("Your team made 1 line.");
    expect(myTeamText(ending({ winners: [2] }), 1, say)).toBe("Your team made 2 lines.");
    expect(myTeamText(ending(), 4, say)).toBe("Your team was part of this cube.");
    expect(myPartLines(parseCubeMine({ dropped: 3, linesFinished: 1, firstRight: 6 })!, say)).toEqual(["You dropped 3 beads.", "You finished 1 line.", "You got 6 questions right the first time."]);
    expect(myPartLines(parseCubeMine({ dropped: 1, linesFinished: 2 })!, say)).toEqual(["You dropped 1 bead.", "You finished 2 lines."]);
    expect(myPartLines(parseCubeMine({})!, say)).toEqual(["You were part of this cube."]);
    const props = { ending: ending(), mine: parseCubeMine({ dropped: 3 }), team: 2 };
    // The class screen counts first: the phone does not say who won before it.
    expect(show(CubeFinal, props)).toContain("Look up at the class screen for the count.");
    expect(show(CubeFinal, props)).not.toContain("Your team made");
    expect(show(CubeFinal, { ...props, counted: true })).toContain("Your team made 1 line.");
  });

  it("reports every cube, each team and each student, and that none of it is a mark", () => {
    const round = { cube: { ...ENDING, teams: [{ ...ENDING.teams[0], earned: 9, left: 1 }, { ...ENDING.teams[1], earned: 4, left: 0 }] },
      students: [{ name: "Omar", team: 1, beads: 5, beadsDropped: 4, beadsLeft: 1 }] };
    const report = parseCubeReport(round)!;
    expect(report.teams.map((t) => [t.team, t.earned, t.left])).toEqual([[1, 9, 1], [2, 4, 0]]);
    expect(report.students).toEqual([{ name: "Omar", team: 1, beads: 5, dropped: 4, left: 1 }]);
    expect(parseCubeReport({ students: [] })).toBeNull();
    expect(parseCubeReport(null)).toBeNull();
    const html = show(CubeReportView, { report });
    expect(count(html, "<figure")).toBe(8);
    expect(count(html, "<caption")).toBe(2);
    expect(html).toContain("they never reach the gradebook");
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note, demo and help, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "CUBE")).toBe(CUBE_LINES_HOW);
    expect(howToPlayGame("CLASSIC", false, "CUBE")).not.toBe(CUBE_LINES_HOW);
    expect(cubeLinesScenes().map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "CUBE")).toEqual(cubeLinesScenes());
  });

  it("never says how many right answers a bead takes: the server decides that", () => {
    const told = [CUBE_LINES_HELP.summary, ...CUBE_LINES_HELP.points, ...CUBE_LINES_HOW.teacher, CUBE_LINES_HOW.students, CUBE_LINES_HOW.tip, ...cubeLinesScenes().flatMap((s) => [s.teacher, s.student ?? ""])].join(" ");
    expect(told).not.toMatch(/\d+ (right )?answers|costs?|price/i);
    expect(readFileSync("src/lib/cubeLines.ts", "utf8")).not.toMatch(/FULL_PRICES|RIGHT_FIRST_TIME/);
  });

  it("is on the host form, the class screen, the phone, the report and Every way to play, behind its switch", () => {
    const has = (file: string, parts: string[]) => {
      const text = readFileSync(file, "utf8");
      for (const part of parts) expect(text, file).toContain(part);
    };
    has("src/components/HostGame.tsx", ["...cubeRequest(cube,", "cubeProblem(cube, shownNames, roundMinutes, say)", "{me.cubeLines && <CubeSetup", "payoffTeams > 0 ? false"]);
    has("src/components/live/HostScreen.tsx", ["hostCubeAfter(c, m", "<CubeHost", "<CubeEnd", "|| mapOn || cubeOn || towerOn;"]);
    has("src/components/PlayerGame.tsx", ["cubeAfter(c, m", 'type: "cubeDrop", peg, cube: n', "<CubeFinal"]);
    has("src/app/teacher/games/[gameId]/page.tsx", ["<CubeReportView report={cubeReport}"]);
    has("src/app/teacher/how-to-play/page.tsx", ["{me.cubeLines && (", "tryCube()", "CUBE_LINES_HELP.points", "how={CUBE_LINES_HOW} scenes={cubeLinesScenes()}"]);
  });
});

describe("the look", () => {
  it("is built from theme variables only, keeps controls at 44 px, and moves only for people who have not asked for stillness", () => {
    const css = readFileSync("src/theme/cube-lines.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    const still = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "");
    expect(still).not.toMatch(/transition|animation/);
    expect(css).toMatch(/\.cu-peg \{[^}]*min-height: var\(--cu-peg-h, 52px\); min-width: 44px/);
    const pegHeights = [...css.matchAll(/--cu-peg-h: (\d+)px/g)].map(match => Number(match[1]));
    expect(pegHeights).toHaveLength(2);
    expect(Math.min(...pegHeights)).toBeGreaterThanOrEqual(44);
    expect(css).toMatch(/\.cu-setup \.check \{ min-height: 44px/);
    expect(css).toMatch(/\.cu-chip \{[^}]*font-weight: 800; color: black/);
    expect(css).toMatch(/\.cu-pill \{[^}]*font-weight: 800[^}]*color: black/);
    expect(css).toContain("direction: ltr");
    expect(css).toContain("forced-colors: active");
  });
});
