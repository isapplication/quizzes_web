import { readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FlatTowers, PlacePanel, TowerEnd, TowerFinal, TowerHost, TowerPhoneBar, TowerReportView, TowerSetup } from "../../components/live/TowerTeams";
import { demoScenesOfGame, howToPlayGame, TOWER_TEAMS_HELP, TOWER_TEAMS_HOW, towerTeamsScenes } from "../../lib/howToPlay";
import { parseOwnHost } from "../../lib/ownPace";
import { english as say, sayIn } from "../../lib/say";
import {
  acrossFold, blocksBroughtText, canStillMatch, floorsUpAt, foldText, type HostTowers, hostTowersAfter, lastBlockText, lobbyTowerText, matchingKind, matchText, myBlocksLines, myTowerText,
  NEW_TOWER, parseTowerEnding, parseTowerMine, parseTowerReport, parseTowers, placedText, placeLabel, riseMs, type TeamTower, towerAdvice, towerAfter, towerClosedText, towerDecidedText,
  type TowerEnding, towerHintsShown, towerMarks, towerMinutes, towerNowText, type TowerPhone, towerProblem, towerRequest, towersUpTo, towerWinnerText,
} from "../../lib/towerTeams";

/*
 * Tower teams' web side. The game server decides every block, floor and height (TowerTest, TowerTeamsGameTest); these check
 * that its messages are read safely in any order, that the fold and the hints on a phone are the server's own rule, that
 * every sentence is true of whoever reads it, and that nothing is told by colour or movement alone.
 */

type Msg = Record<string, unknown>;
const count = (html: string, part: string) => html.split(part).length - 1;
const show = <P extends object>(c: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(c, props));

const team = (n: number, name: string, more: Msg = {}) => ({ team: n, name, rank: n, height: 0, blocks: 0, members: 2, floors: [], open: "0000", ...more });
const board = (green: Msg = {}, blue: Msg = {}) => ({ size: 2, teams: [team(1, "Green", green), team(2, "Blue", blue)] });
const blocks = (more: Msg = {}) => ({ blocks: 1, percent: 0, earned: 1, placed: 0, ...more });
const start = (b: Msg = board()) => ({ type: "towerStart", flatOnly: false, hints: true, board: b, blocks: 0, percent: 0, earned: 0, placed: 0, serverTime: 1 });
const phone = (...ms: Msg[]): TowerPhone => ms.reduce<TowerPhone | null>(towerAfter, towerAfter(towerAfter(null, { type: "joined", payoff: "TOWER", team: 1 }), start()))!;
const placed = (more: Msg = {}) => ({ type: "towerPlaced", ok: true, floor: 1, place: 2, kind: 3, finishedFloor: false, matching: false, ...blocks({ blocks: 0, placed: 1 }), board: board({ open: "0300", blocks: 1 }), ...more });
const holding = phone({ type: "ownResult", tower: blocks({ gained: 1, closer: true }) });
const OWN = parseOwnHost({ startsAt: 1000, endsAt: 301_000, serverTime: 2000, right: 12, moving: 3, finished: 0, offline: 0, stuck: 0, dots: [] })!;
const host = (...ms: Msg[]): HostTowers => ms.reduce<HostTowers | null>(hostTowersAfter, hostTowersAfter(hostTowersAfter(null, { type: "state", phase: "LOBBY", payoff: "TOWER", tower: { size: 2, flatOnly: false } }), start()))!;
const tower = (open: string, floors: Msg[] = [], size = 2): TeamTower => parseTowers({ size, teams: [team(1, "Green", { open, floors })] })!.towers[0];

const MATCHING = { kinds: "1133", matching: true };
const PLAIN = { kinds: "1123", matching: false };
const ENDING = { ...board({ height: 3, blocks: 9, floors: [MATCHING, PLAIN], open: "0100" }, { height: 2, blocks: 8, floors: [PLAIN, PLAIN] }), flatOnly: false, winners: [1], placed: 17 };
const ending = (more: Msg = {}): TowerEnding => parseTowerEnding({ ...ENDING, ...more })!;

describe("the setup card", () => {
  const on = { ...NEW_TOWER, on: true };
  const names = ["Green", "Blue"];

  it("sends nothing when it is off or the game has no own-pace round, and only its own fields when it is on", () => {
    expect(towerRequest(NEW_TOWER, names, true)).toEqual({});
    expect(towerRequest(on, names, false)).toEqual({});
    expect(towerRequest(on, names, true)).toEqual({ payoff: "TOWER", picture: null, teamCount: 2, teamNames: names, teamDevices: "EACH", towerHints: null });
    expect(towerRequest({ ...on, hints: false }, ["Green"], true)).toMatchObject({ teamNames: null, towerHints: false });
  });

  it("names what stops it with the API's own codes", () => {
    expect(towerProblem(on, names, 5, say)).toBeNull();
    expect(towerProblem(NEW_TOWER, [], 2, say)).toBeNull();
    expect(towerProblem({ ...on, teams: 5 }, names, 5, say)?.code).toBe("invalid_tower_teams");
    expect(towerProblem(on, names, 3, say)?.code).toBe("invalid_tower_length");
    expect(towerProblem(on, ["Green", "green "], 5, say)?.code).toBe("invalid_team_names");
    expect(towerProblem(on, ["Green", "B"], 5, say)?.message).toBe("Each team needs a name of 2 to 20 letters. Fix the team names on this card.");
    expect([towerMinutes(3), towerMinutes(5), towerMinutes(10)]).toEqual([5, 5, 10]);
  });

  it("says how large the floors will be, advises small teams, and lets the look decide the hints until the teacher does", () => {
    expect(towerAdvice({ ...on, students: 8 }, 10, say)).toBe("With 8 students in 2 teams, each floor has 4 places.");
    expect(towerAdvice({ ...on, students: 9 }, 5, say)).toBe("With 9 students in 2 teams, each floor has 9 places. Small teams build few floors: 10 minutes give a better game.");
    expect(towerAdvice({ ...on, students: 25 }, 5, say)).toBe("With 25 students in 2 teams, each floor has 9 places.");
    expect([towerHintsShown(on, 5), towerHintsShown(on, 6), towerHintsShown({ ...on, hints: true }, 11), towerHintsShown({ ...on, hints: false }, 2)]).toEqual([true, false, true, false]);
    const html = show(TowerSetup, { value: on, onChange: () => undefined, minutes: 5, look: 4, teamNames: names, names: null, note: "Map teams is off now, because a round has one payoff." });
    expect(html).toContain("Make it Tower teams");
    expect(html).toContain("The tallest tower wins.");
    expect(html).toContain("Map teams is off now");
    expect(show(TowerSetup, { value: NEW_TOWER, onChange: () => undefined, minutes: 5, look: 4, teamNames: [], names: null, note: null })).not.toContain("<select");
  });
});

describe("the fold and the hints", () => {
  it("folds odd floors left to right and even ones front to back, as the server does", () => {
    expect([1, 2, 3, 4].map((p) => acrossFold(p, 1, 2))).toEqual([2, 1, 4, 3]);
    expect([1, 2, 3, 4].map((p) => acrossFold(p, 2, 2))).toEqual([3, 4, 1, 2]);
    expect([1, 2, 3, 5, 9].map((p) => acrossFold(p, 1, 3))).toEqual([3, 2, 1, 5, 7]);
    expect([1, 4, 7, 5].map((p) => acrossFold(p, 2, 3))).toEqual([7, 4, 1, 5]);
  });

  it("hints at the kind across the fold, for a free place only", () => {
    expect([1, 2, 3, 4].map((p) => matchingKind(tower("0300"), p, 2))).toEqual([3, 0, 0, 0]);
    expect([1, 2, 3, 4].map((p) => matchingKind(tower("0300", [PLAIN]), p, 2))).toEqual([0, 0, 0, 3]);
    expect(placeLabel(1, tower("0300"), 2, true, say)).toBe("Place A1, free. To match: Garden.");
    expect(placeLabel(1, tower("0300"), 2, false, say)).toBe("Place A1, free.");
    expect(placeLabel(2, tower("0300"), 2, true, say)).toBe("Place B1, taken: Garden.");
  });

  it("says honestly when a floor can't match any more", () => {
    expect(canStillMatch(tower("0000"), 2)).toBe(true);
    expect(canStillMatch(tower("1200"), 2)).toBe(false);
    expect(canStillMatch(tower("1100"), 2)).toBe(true);
    // One kind everywhere is not a pattern: the last pair must bring another.
    expect(canStillMatch(tower("1110"), 2)).toBe(false);
    // On a large floor all three kinds are needed, and the places on the line are free choices too.
    expect(canStillMatch(tower("111101000", [], 3), 3)).toBe(true);
    expect(canStillMatch(tower("111111000", [], 3), 3)).toBe(true);
    expect(canStillMatch(tower("111111101", [], 3), 3)).toBe(false);
    expect(matchText(tower("0000"), 2, say)).toBe("The same on both sides, with at least 2 kinds, stands 2 high.");
    expect(matchText(tower("1200"), 2, say)).toBe("This floor can't match any more. Fill it anyway: it still makes your tower 1 higher.");
    expect(foldText(1, 3, say)).toBe("This floor folds left to right: column A goes with column C.");
    expect(foldText(2, 2, say)).toBe("This floor folds front to back: row 1 goes with row 2.");
  });

  it("refuses towers it cannot read", () => {
    expect(parseTowers(null)).toBeNull();
    expect(parseTowers({ size: 4, teams: [team(1, "Green")] })).toBeNull();
    expect(parseTowers({ size: 2, teams: [team(1, "Green", { open: "00" })] })).toBeNull();
    expect(parseTowers({ size: 2, teams: [team(1, "Green", { floors: [{ kinds: "19xx" }, MATCHING] })] })!.towers[0].floors).toHaveLength(1);
  });
});

describe("the phone", () => {
  it("is null in any other game and empty until the round starts", () => {
    expect(towerAfter(null, { type: "joined", payoff: "CUBE", team: 1 })).toBeNull();
    expect(towerAfter(null, { type: "towerBoard", board: board() })).toBeNull();
    expect(towerAfter(phone(), { type: "joined", payoff: "MAP" })).toBeNull();
    expect(towerAfter(null, { type: "joined", payoff: "TOWER", team: 2 })).toMatchObject({ board: null, team: 2, blocks: 0 });
  });

  it("comes back to its blocks and the towers after a reload", () => {
    const back = towerAfter(null, { type: "joined", payoff: "TOWER", team: 2, tower: { board: board({ height: 2 }), flatOnly: true, hints: false, ...blocks({ blocks: 3, percent: 50 }) } })!;
    expect(back).toMatchObject({ team: 2, blocks: 3, percent: 50, flatOnly: true, hints: false, note: null });
    expect(back.board!.towers[0].height).toBe(2);
  });

  it("keeps what an answer brought and what came of a block, and leaves other messages alone", () => {
    expect(holding).toMatchObject({ blocks: 1, gained: { blocks: 1, closer: true } });
    const after = towerAfter(holding, placed())!;
    expect(after).toMatchObject({ blocks: 0, note: { ok: true, place: 2 } });
    expect(after.board!.towers[0].open).toEqual([0, 3, 0, 0]);
    expect(towerAfter(after, { type: "question" })).toBe(after);
    expect(towerAfter(after, { type: "ownResult" })).toBe(after);
    expect(towerAfter(after, { type: "team", team: 2 })!.team).toBe(2);
  });

  it("says what to do now, in every state", () => {
    expect(towerNowText(phone(), 0, 0, true, say)).toBe("You need a block to build. A right answer brings the next one closer.");
    expect(towerNowText(phone(), 0, 0, false, say)).toBe("You have placed all your blocks. Watch the towers on the class screen.");
    expect(towerNowText(holding, 0, 1, true, say)).toBe("Choose a free place on the floor.");
    expect(towerNowText(holding, 2, 0, true, say)).toBe("Place B1. Now choose what your block is.");
    expect(towerNowText(holding, 2, 3, true, say)).toBe("Garden on place B1. Press the button to build.");
    expect(towerNowText({ ...holding, board: parseTowers(board({ open: "0300" })) }, 2, 3, true, say)).toBe("Place B1 is taken. Choose another one.");
  });

  it("says where the block went and what it finished", () => {
    expect(placedText(towerAfter(holding, placed())!, say)).toBe("Your block is on floor 1, place B1.");
    expect(placedText(towerAfter(holding, placed({ finishedFloor: true }))!, say)).toBe("Your block is on floor 1, place B1. The floor is full: your tower is 1 higher!");
    expect(placedText(towerAfter(holding, placed({ finishedFloor: true, matching: true }))!, say)).toBe("Your block is on floor 1, place B1. The floor is full and it matches: your tower is 2 higher!");
    expect(blocksBroughtText(holding, say)).toBe("+1 block");
    expect(blocksBroughtText({ ...holding, gained: { blocks: 2, closer: true } }, say)).toBe("+2 blocks");
    expect(blocksBroughtText({ ...holding, gained: { blocks: 0, closer: true } }, say)).toBe("Your next block is closer");
    expect(blocksBroughtText({ ...holding, gained: { blocks: 0, closer: false } }, say)).toBe("");
  });

  it("says every refusal in the student's language, and keeps the block", () => {
    for (const message of ["Building starts with the round. Wait for the countdown.", "Time is up, so building has stopped. Look up at the class screen for the towers.",
      "That floor is full and a new one has started. You still have your block: choose a place on the new floor.", "You have placed all your blocks, and there are no more questions to earn one with.",
      "You have no block to place. A right answer brings the next one closer.", "There is no such place on this floor. Choose one of the places you see.",
      "Choose what your block is: stone, window or garden.", "A teammate has just built there. You still have your block: choose another place."]) {
      const refused = towerAfter(holding, { type: "towerPlaced", ok: false, reason: "taken", message, ...blocks(), board: board() })!;
      expect(refused.blocks).toBe(1);
      expect(placedText(refused, say)).toBe(message);
      expect(readFileSync("src/lib/words/zh.ts", "utf8"), message).toContain(JSON.stringify(message));
    }
    expect(placedText(towerAfter(holding, { type: "towerPlaced", ok: false })!, say)).toBe("The block was not placed, and you still have it. Choose a place again.");
  });

  it("shows how far the next block is in words and as a value, and only the way to the tower while a question is open", () => {
    const bar = show(TowerPhoneBar, { phone: { ...holding, percent: 40 }, stage: "question", onPlace: () => undefined });
    expect(bar).toContain("Blocks: 1");
    expect(bar).toContain('aria-valuenow="40"');
    expect(bar).toContain("Place a block");
    expect(bar).not.toContain('role="grid"');
    expect(show(TowerPhoneBar, { phone: phone(), stage: "question", onPlace: () => undefined })).toContain("See the tower");
    expect(show(TowerPhoneBar, { phone: holding, stage: "done", onPlace: () => undefined })).toContain('role="grid"');
    expect(show(TowerPhoneBar, { phone: holding, stage: "closed", onPlace: () => undefined })).toContain("it costs your team nothing");
    expect(towerClosedText(phone(), say)).toBe("Building has stopped. Look up at the class screen for the towers.");
  });

  it("is played with real buttons: one tab stop, every place named, three kinds to choose, and nothing built by a slip", () => {
    const html = show(PlacePanel, { phone: { ...holding, board: parseTowers(board({ open: "0300" })) }, more: true, onPlace: () => undefined });
    expect(count(html, "data-place=")).toBe(4);
    expect(count(html, 'tabindex="0" aria-pressed')).toBe(1);
    expect(html).toContain('aria-label="Place A1, free. To match: Garden."');
    expect(html).toContain('aria-label="Place B1, taken: Garden."');
    expect(count(html, 'type="radio"')).toBe(3);
    for (const kind of ["Stone", "Window", "Garden"]) expect(html).toContain("<span>" + kind + "</span>");
    // Nothing is chosen yet: the button is there, says so, and does nothing.
    expect(html).toMatch(/aria-disabled="true">Place the block</);
    expect(html).toContain("folds-down");
    expect(show(PlacePanel, { phone: { ...holding, board: parseTowers(board({ floors: [PLAIN] })) }, more: true, onPlace: () => undefined })).toContain("folds-over");
  });
});

describe("the flat picture", () => {
  it("draws each kind differently, marks a matching floor with a band and a diamond, and says it all in words", () => {
    const { size, towers } = parseTowers(board({ height: 2, blocks: 5, floors: [MATCHING], open: "0100" }, { open: "2300" }))!;
    const html = show(FlatTowers, { size, towers, label: "Green: 2 high." });
    expect(html).toContain('role="img" aria-label="Green: 2 high."');
    expect(count(html, "tw-band")).toBe(1);
    expect(count(html, "tw-diamond")).toBe(1);
    // The near row of the full floor is two gardens; each open floor is drawn from above too.
    expect(count(html, "tw-plan ")).toBe(2);
    for (const kind of ["tw-stone", "tw-window", "tw-garden"]) expect(html).toContain(kind);
    expect(count(html, "tw-fold")).toBe(2);
    expect(html).not.toContain("tw-roof");
    expect(show(FlatTowers, { size, towers, roofed: [1], label: "" })).toContain("tw-roof");
  });

  it("cuts a phone's tower to its top floors, and keeps the letter the team has among all of them", () => {
    const floors = Array.from({ length: 9 }, () => PLAIN);
    const all = parseTowers({ size: 2, teams: [team(1, "Green"), team(2, "Gold", { floors, height: 9 })] })!;
    expect(towerMarks(all.towers)).toEqual({ 1: "1", 2: "2" });
    const html = show(FlatTowers, { size: 2, towers: [all.towers[1]], marks: towerMarks(all.towers), close: true, label: "" });
    expect(count(html, "tw-floor")).toBe(3);
    expect(html).toContain(">2</text>");
  });
});

describe("the class screen", () => {
  const last = { id: "s1", name: "Aisha", team: 1, finishedFloor: true, matching: true, placed: 4 };

  it("is fed by its own messages only, and shows who placed the last block under the name this screen may show", () => {
    expect(hostTowersAfter(null, { type: "ownHost", tower: {} })).toBeNull();
    expect(hostTowersAfter(host(), { type: "state", phase: "ROUND", payoff: "CUBE" })).toBeNull();
    const lobby = hostTowersAfter(null, { type: "state", phase: "LOBBY", payoff: "TOWER", tower: { size: 3, flatOnly: false } })!;
    expect(lobbyTowerText(lobby, say)).toBe("Each floor has 9 places for the students here now. It is set when you press Start.");
    const s = host({ type: "ownHost", tower: { board: board({ height: 2, blocks: 4, floors: [MATCHING] }), canPlace: 5, last } });
    expect(s).toMatchObject({ canPlace: 5, last: { placed: 4 } });
    expect(lastBlockText(s, "Player 3", say)).toBe("Player 3 finished a matching floor for Green!");
    expect(lastBlockText({ ...s, last: { ...last, matching: false } }, "Aisha", say)).toBe("Aisha finished a floor for Green!");
    expect(lastBlockText({ ...s, last: { ...last, finishedFloor: false } }, "Aisha", say)).toBe("Last block: Aisha, Green");
    expect(lastBlockText(host(), "", say)).toBe("Right answers earn blocks. The first one is on its way.");
    const html = show(TowerHost, { tower: s, own: OWN, serverNow: () => 100_000, nameOf: () => "Player 3", onEnd: () => undefined });
    expect(html).toContain("Player 3 finished a matching floor");
    expect(html).not.toContain("Aisha");
    expect(html).toContain("Floors: 1. Matching: 1.");
    expect(html).toContain("Holding a block");
  });

  it("counts down first", () => {
    const html = show(TowerHost, { tower: host(), own: OWN, serverNow: () => 0, nameOf: (_, n) => n, onEnd: () => undefined });
    expect(html).toContain('aria-label="Starting in 1"');
    expect(html).not.toContain("tw-front");
  });
});

describe("the ending", () => {
  it("raises all the towers together, floor by floor, and ends on the towers as they were", () => {
    const e = ending();
    expect(riseMs(e)).toBe(3_000);
    expect(riseMs(ending({ teams: [team(1, "Green")] }))).toBe(0);
    expect([0, 1_400, 1_600, 9_999].map((ms) => floorsUpAt(e, ms))).toEqual([1, 1, 2, 2]);
    const first = towersUpTo(e, 1);
    expect(first.map((t) => [t.height, t.floors.length])).toEqual([[2, 1], [1, 1]]);
    expect(first[0].open).toEqual([0, 0, 0, 0]);
    expect(towersUpTo(e, 2)).toEqual(e.towers);
  });

  it("names the winner, a tie, or nobody, and what decided it", () => {
    expect(towerWinnerText(ending(), say)).toBe("Green built the tallest tower!");
    expect(towerDecidedText(ending(), say)).toBe("The tallest tower wins: 3 high.");
    const level = ending({ ...board({ height: 2, open: "1100" }, { height: 2 }), winners: [1] });
    expect(towerDecidedText(level, say)).toBe("More than one tower is 2 high. This one has more blocks on its open floor.");
    const tie = ending({ ...board({ height: 2 }, { height: 2 }), winners: [1, 2] });
    expect(towerWinnerText(tie, say)).toBe("A tie: Green, Blue!");
    expect(towerDecidedText(tie, say)).toBe("The tallest tower wins: 2 high.");
    const nobody = ending({ ...board(), winners: [] });
    expect(towerWinnerText(nobody, say)).toBe("Nobody finished a floor this time, so no team wins.");
    expect(towerDecidedText(nobody, say)).toBe("");
    const html = show(TowerEnd, { ending: ending(), quiet: true });
    expect(html).toContain("Green built the tallest tower!");
    expect(html).toContain("Watch again");
    expect(html).toContain("tw-roof");
  });

  it("tells a student about their team and their own part, never a place or a loss", () => {
    expect(myTowerText(ending(), 1, say)).toBe("Your team wins!");
    expect(myTowerText(ending(), 2, say)).toBe("Your team's tower is 2 high.");
    expect(myTowerText(ending({ winners: [1, 2] }), 2, say)).toBe("Your team shares the win!");
    expect(myTowerText(ending({ ...board({ height: 1 }), winners: [1] }), 2, say)).toBe("Your team was part of this game.");
    expect(myBlocksLines(parseTowerMine({ placed: 3, matchingFinished: 1, firstRight: 4 })!, say)).toEqual(["You placed 3 blocks.", "You finished 1 matching floor.", "You got 4 questions right the first time."]);
    expect(myBlocksLines(parseTowerMine({ placed: 0, matchingFinished: 0, firstRight: 0 })!, say)).toEqual(["You were part of this game."]);
    const html = show(TowerFinal, { ending: ending(), mine: parseTowerMine({ placed: 1 }), team: 2 });
    // The class screen tells it first.
    expect(html).toContain("Look up at the class screen for the towers.");
    expect(show(TowerFinal, { ending: ending(), mine: null, team: 2, shown: true })).toContain("Your team&#x27;s tower is 2 high.");
  });

  it("reports every tower, each team and each student, and that none of it is a mark", () => {
    const teams = ENDING.teams.map((t, i) => ({ ...t, earned: 10, left: i }));
    const report = parseTowerReport({ tower: { ...ENDING, teams }, students: [{ name: "Omar", team: 2, blocks: 5, blocksPlaced: 3, blocksLeft: 2 }] })!;
    expect(report.teams.map((t) => [t.name, t.earned, t.left])).toEqual([["Green", 10, 0], ["Blue", 10, 1]]);
    const html = show(TowerReportView, { report });
    expect(count(html, "<caption")).toBe(2);
    expect(html).toContain("Omar");
    expect(html).toContain("they never reach the gradebook");
    expect(parseTowerReport({ students: [] })).toBeNull();
    expect(parseTowerReport({ cube: {} })).toBeNull();
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note, demo and help, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "TOWER")).toBe(TOWER_TEAMS_HOW);
    expect(howToPlayGame("CLASSIC", false, "TOWER")).not.toBe(TOWER_TEAMS_HOW);
    expect(towerTeamsScenes().map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "TOWER")).toEqual(towerTeamsScenes());
  });

  it("never says how many right answers a block takes: the server decides that", () => {
    const told = [TOWER_TEAMS_HELP.summary, ...TOWER_TEAMS_HELP.points, ...TOWER_TEAMS_HOW.teacher, TOWER_TEAMS_HOW.students, TOWER_TEAMS_HOW.tip, ...towerTeamsScenes().flatMap((s) => [s.teacher, s.student ?? ""])].join(" ");
    expect(told).not.toMatch(/\d+ (right )?answers|costs?|price/i);
    expect(readFileSync("src/lib/towerTeams.ts", "utf8")).not.toMatch(/FULL_PRICES|RIGHT_FIRST_TIME/);
  });

  it("is on the host form, the class screen, the phone, the report and Every way to play, behind its switch", () => {
    const has = (file: string, parts: string[]) => {
      const text = readFileSync(file, "utf8");
      for (const part of parts) expect(text, file).toContain(part);
    };
    has("src/components/HostGame.tsx", ["...towerRequest(tower,", "towerProblem(tower, shownNames, roundMinutes, say)", "{me.towerTeams && <TowerSetup", "payoffTeams > 0 ? false"]);
    has("src/components/live/HostScreen.tsx", ["hostTowersAfter(t, m", "<TowerHost", "<TowerEnd", "|| cubeOn || towerOn;"]);
    has("src/components/PlayerGame.tsx", ["towerAfter(t, m", 'type: "towerPlace", floor, place, kind', "<TowerFinal"]);
    has("src/app/teacher/games/[gameId]/page.tsx", ["<TowerReportView report={towerReport}"]);
    has("src/app/teacher/how-to-play/page.tsx", ["{me.towerTeams && (", "tryTower()", "TOWER_TEAMS_HELP.points", "how={TOWER_TEAMS_HOW} scenes={towerTeamsScenes()}"]);
  });
});

describe("the look", () => {
  it("is built from theme variables only, keeps controls at 44 px, and moves only for people who have not asked for stillness", () => {
    const css = readFileSync("src/theme/tower-teams.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    expect(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "")).not.toMatch(/transition|animation/);
    expect(css).toMatch(/\.tw-place \{[^}]*min-height: 72px; min-width: 44px/);
    expect(css).toMatch(/\.tw-kind \{[^}]*min-height: 76px/);
    expect(css).toContain("direction: ltr");
    expect(css).toContain("forced-colors: active");
  });

  it("speaks every language", () => {
    expect(sayIn("en")("Tower teams")).toBe("Tower teams");
    for (const locale of ["ar", "es", "fr", "pt", "zh"]) expect(readFileSync("src/lib/words/" + locale + ".ts", "utf8")).toContain('"Tower teams":');
  });
});
