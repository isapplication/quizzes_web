import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HowSureCalls, HowSureMountain, HowSureProgress, HowSureReport, HowSureVote } from "../../components/live/HowSure";
import {
  calibrationText, heightPercent, levelName, moveText, movingText, parseClimb, parseClimbReport, parseHostVotes, parseVote, readLevel, stakesText,
  stepText, type Call, type Climb,
} from "../../lib/howSure";

/*
 * How sure are we? on the screens. The server decides every call and step; what is checked here is how its messages are
 * read, that every move is written in words, and that a team is named in words as well as by colour.
 */

const call = (over: Partial<Call> = {}): Call => ({
  team: 1, name: "Rockets", status: "ANSWERED", choice: 1, level: "YES", right: true, pass: false, split: false, delta: 2,
  from: 2, to: 4, counts: [0, 3], voters: 3, members: 3, ...over,
});
const climb = (over: Partial<Climb> = {}): Climb => ({
  summit: 15, start: 2, reached: false, scored: true,
  teams: [{ team: 1, name: "Rockets", pos: 4 }, { team: 2, name: "Comets", pos: 1 }], calls: [call()], ...over,
});

describe("reading the server's climb", () => {
  it("reads the mountain, the teams and each call", () => {
    const c = parseClimb({ summit: 10, start: 2, reached: false, scored: true, teams: [{ team: 1, name: "A", pos: 5 }],
      calls: [{ team: 1, name: "A", status: "ANSWERED", choice: 2, level: "TOTALLY", right: false, pass: false, split: true, delta: -3,
        from: 5, to: 2, counts: [1, 0, 2], voters: 3, members: 3 }] });
    expect(c?.summit).toBe(10);
    expect(c?.teams[0].pos).toBe(5);
    expect(c?.calls[0]).toMatchObject({ level: "TOTALLY", delta: -3, split: true, to: 2 });
  });
  it("reads the server's list of teams on the summit as whether anyone got there", () => {
    const at = (reached: unknown) => parseClimb({ summit: 10, start: 2, reached, scored: false, teams: [] })?.reached;
    expect(at([1])).toBe(true);
    expect(at([])).toBe(false);
  });
  it("is nothing for a game with no mountain", () => {
    expect(parseClimb(undefined)).toBeNull();
    expect(parseClimb({ teams: [] })).toBeNull();
  });
  it("knows only Maybe, Yes and Totally", () => {
    expect(readLevel("YES")).toBe("YES");
    expect(readLevel("SURE")).toBeNull();
    expect(readLevel(3)).toBeNull();
  });
  it("reads a team's vote and the classroom's progress, which never names an answer", () => {
    const v = parseVote({ counts: [1, 2], voted: 3, members: 4, ready: 2, extended: true, tied: false, closesAt: 9, mine: 1, level: "MAYBE" });
    expect(v).toMatchObject({ voted: 3, mine: 1, level: "MAYBE", extended: true });
    const h = parseHostVotes({ teams: [{ team: 1, name: "A", members: 4, voted: 3, ready: 2, tied: true }], extended: true, closesAt: 5 });
    expect(h?.teams[0]).toEqual({ team: 1, name: "A", members: 4, voted: 3, ready: 2, tied: true });
    expect(Object.keys(h!.teams[0])).not.toContain("counts");
  });
});

describe("the words", () => {
  it("writes each level's stakes, and a Maybe never loses", () => {
    expect(stakesText("MAYBE")).toBe("+1 step if right, nothing lost if wrong");
    expect(stakesText("YES")).toBe("+2 steps if right, −1 if wrong");
    expect(stakesText("TOTALLY")).toBe("+3 steps if right, −3 if wrong");
    expect(levelName("TOTALLY")).toBe("Totally");
  });
  it("writes every move in a sentence", () => {
    expect(moveText(call())).toBe("Rockets said Yes and was right: up 2 to step 4");
    expect(moveText(call({ level: "TOTALLY", right: false, delta: -3, to: 2 }))).toBe("Rockets said Totally and was wrong: down 3 to step 2");
    expect(moveText(call({ level: "MAYBE", right: false, delta: 0, to: 2 }))).toBe("Rockets said Maybe and was wrong: no step lost, still on step 2");
    expect(moveText(call({ pass: true, status: "TIED", level: null, right: false, delta: 0, to: 2 }))).toBe("Rockets could not agree, so it passed and stays on step 2");
    expect(moveText(call({ pass: true, status: "NONE", level: null, right: false, delta: 0, to: 2 }))).toBe("Rockets did not answer, so it stays on step 2");
  });
  it("says where a team stands, and when it is at the top", () => {
    expect(stepText(4, 15)).toBe("step 4 of 15");
    expect(stepText(15, 15)).toBe("at the summit");
    expect(heightPercent(4, 15)).toBe(27);
    expect(heightPercent(99, 15)).toBe(100);
    expect(heightPercent(-2, 15)).toBe(0);
  });
  it("says how many questions can move a team", () => {
    expect(movingText(0)).toContain("add one-answer questions");
    expect(movingText(1)).toBe("1 question can move a team");
    expect(movingText(8)).toBe("8 questions can move a team");
  });
});

describe("the screens", () => {
  it("names every team on the mountain in words, with its step as a number", () => {
    const html = renderToStaticMarkup(createElement(HowSureMountain, { climb: climb() }));
    expect(html).toContain("Rockets");
    expect(html).toContain("Comets");
    expect(html).toContain("step 4 of 15");
    expect(html).toContain("step 1 of 15");
    expect(html).toContain("Climb to step 15 to reach the summit");
  });
  it("shows one team's lane on a phone, and says so when a team reaches the summit", () => {
    const only = renderToStaticMarkup(createElement(HowSureMountain, {
      climb: climb({ reached: true, teams: [{ team: 1, name: "Rockets", pos: 15 }, { team: 2, name: "Comets", pos: 3 }] }), only: 2,
    }));
    expect(only).toContain("Comets");
    expect(only).not.toContain("Rockets");
    expect(only).toContain("A team reached the summit!");
  });
  it("shows who has voted and who is tied, and never which answer", () => {
    const html = renderToStaticMarkup(createElement(HowSureProgress, {
      votes: { extended: true, closesAt: 0, teams: [{ team: 1, name: "Rockets", members: 4, voted: 3, ready: 2, tied: true }] },
    }));
    expect(html).toContain("3 of 4 have voted");
    expect(html).toContain("2 of 4 have said how sure");
    expect(html).toContain("tied");
  });
  it("writes what each team called, and says when a question moved nobody", () => {
    const html = renderToStaticMarkup(createElement(HowSureCalls, { climb: climb({ calls: [call({ split: true, counts: [1, 2], voters: 3 })] }), choices: ["Red", "Blue"] }));
    expect(html).toContain("Chose: Blue");
    expect(html).toContain("Rockets said Yes and was right");
    expect(html).toContain("1 of 3 voted for another answer");
    expect(renderToStaticMarkup(createElement(HowSureCalls, { climb: climb({ scored: false, calls: [] }) }))).toContain("moves no team");
  });
  it("offers each answer as a button with its teammate count, then the three levels once the player has voted", () => {
    const before = renderToStaticMarkup(createElement(HowSureVote, { choices: ["Red", "Blue"], vote: null, onVote: () => {}, onLevel: () => {} }));
    expect(before).toContain("Red");
    expect(before).not.toContain("Totally");
    const vote = parseVote({ counts: [1, 2], voted: 3, members: 3, ready: 1, extended: true, tied: true, closesAt: 0, mine: 1, level: "YES" })!;
    const after = renderToStaticMarkup(createElement(HowSureVote, { choices: ["Red", "Blue"], vote, onVote: () => {}, onLevel: () => {} }));
    expect(after).toContain("3 of 3 have voted");
    expect(after).toContain("Maybe");
    expect(after).toContain("+3 steps if right, −3 if wrong");
    expect(after).toContain("Your team is tied");
    expect(after).toContain('aria-pressed="true"');
  });
});

describe("the teacher's report", () => {
  const raw = {
    summit: 15, start: 2, reached: false, scored: false, teams: [{ team: 1, name: "Rockets", pos: 6 }],
    calibration: [{ team: 1, name: "Rockets", maybe: 1, yes: 2, totally: 2, right: 3, wrong: 2, passed: 0, sureRight: 2, sureWrong: 2 }],
    teach: [1], splits: 2,
  };
  it("reads each team's calibration and the questions to teach again", () => {
    const r = parseClimbReport(raw)!;
    expect(r.teach).toEqual([1]);
    expect(r.splits).toBe(2);
    expect(calibrationText(r.calibration[0])).toBe("Rockets was sure (Yes or Totally) on 4 of 5 calls, and wrong on 2 of them");
  });
  it("lists the questions to teach again by number, with no player named", () => {
    const html = renderToStaticMarkup(createElement(HowSureReport, { report: parseClimbReport(raw)!, questions: [{ number: 1, text: "First" }, { number: 2, text: "Second" }] }));
    expect(html).toContain("Question 2");
    expect(html).toContain("Second");
    expect(html).not.toContain("First");
    expect(html).toContain("split their votes on 2 team calls");
  });
});
