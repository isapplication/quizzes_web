import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OwnFirstList, OwnPaceHost, OwnResultCard } from "../../components/live/OwnPace";
import {
  clock, estimateText, firstText, firstTimePercent, parseOwnFirst, parseOwnHost, parseOwnProgress, parseOwnReport, parseOwnResult, reachedText,
  resultLine, showingsThatFit, stuckText, tooFewQuestions,
} from "../../lib/ownPace";
import { english as say } from "../../lib/say";

/*
 * The Own-pace round's web side: it only reads what the game server sends and words it. The server decides every question,
 * return and point (OwnPaceGameTest); these check that the messages are read safely and that the sentences say what is true.
 */

describe("setup's estimate", () => {
  it("fits about three showings a minute", () => {
    expect(showingsThatFit(5)).toBe(15);
    expect(showingsThatFit(2)).toBe(6);
  });

  it("warns when a quick student could run out of questions", () => {
    expect(tooFewQuestions(14, 5)).toBe(true);
    expect(tooFewQuestions(15, 5)).toBe(false);
  });

  it("says what it counted, and promises nothing", () => {
    expect(estimateText(12, 5, say)).toBe("12 questions count. At about 20 seconds a question, a student fits about 15 showings in 5 minutes. A quick student may finish early.");
  });
});

describe("the clock", () => {
  it("shows minutes and seconds, never below zero", () => {
    expect(clock(61000)).toBe("1:01");
    expect(clock(300000)).toBe("5:00");
    expect(clock(-5)).toBe("0:00");
  });
});

describe("what a phone is sent", () => {
  it("reads a student's progress, and refuses what is not an object", () => {
    expect(parseOwnProgress({ reached: 3, of: 10, firstRight: 2, right: 3, showings: 4, points: 1500 }))
      .toEqual({ reached: 3, of: 10, firstRight: 2, right: 3, showings: 4, points: 1500 });
    expect(parseOwnProgress("x")).toBeNull();
    expect(parseOwnProgress({ reached: "3" })?.reached).toBe(0);
  });

  it("reads a result, and keeps a pass apart from a miss", () => {
    const r = parseOwnResult({ index: 2, attempt: 1, correct: false, pass: true, points: 0, score: 900, pauseMs: 1000, finished: false, timeUp: false });
    expect(r.pass).toBe(true);
    expect(r.rightAnswer).toBeNull();
    expect(resultLine(r, say)).toBe("You passed. It comes back after a few others.");
  });

  it("words a result by how many looks it has had", () => {
    const base = parseOwnResult({ index: 0, attempt: 1, correct: true, points: 800 });
    expect(resultLine(base, say)).toBe("Right!");
    expect(resultLine({ ...base, attempt: 2 }, say)).toBe("Right this time!");
    expect(resultLine({ ...base, correct: false, attempt: 1 }, say)).toBe("Not quite. It comes back after a few others.");
    expect(resultLine({ ...base, correct: false, attempt: 3 }, say)).toBe("Not quite. That was the last look at this one.");
  });

  it("says how far a student has got", () => {
    const p = parseOwnProgress({ reached: 4, of: 12 })!;
    expect(reachedText(p, say)).toBe("Reached 4 of 12");
  });

  it("ranks the first-time podium line", () => {
    const first = parseOwnFirst([{ rank: 1, name: "Ada", firstRight: 9 }, { rank: 1, name: "Bo", firstRight: 9 }, { nope: true }]);
    expect(first).toHaveLength(2);
    expect(firstText(first[0], say)).toBe("Ada · 9 right the first time");
  });
});

describe("what the class screen is sent", () => {
  const host = {
    startsAt: 1000, endsAt: 301000, serverTime: 5000, questions: 12, right: 40, moving: 5, finished: 2, offline: 1, stuck: 1, finishing: 0,
    extraTime: false, closing: false, dots: [[50, 0], [100, 1], [20, 2], [200, 9]],
  };

  it("reads the counts and one anonymous box per student, clamping a fill to 100", () => {
    const o = parseOwnHost(host)!;
    expect(o.dots).toEqual([{ fill: 50, state: 0 }, { fill: 100, state: 1 }, { fill: 20, state: 2 }, { fill: 100, state: 0 }]);
    expect(o.moving).toBe(5);
  });

  it("refuses a message with no clock", () => {
    expect(parseOwnHost({ moving: 3 })).toBeNull();
    expect(parseOwnHost(null)).toBeNull();
  });

  it("says how many students are stuck, in the right number", () => {
    expect(stuckText(1, say)).toBe("1 student has been on one question for over a minute");
    expect(stuckText(3, say)).toBe("3 students have been on one question for over a minute");
  });

  it("draws a clock and boxes with no names, and ticks a finished box", () => {
    const o = parseOwnHost(host)!;
    const html = renderToStaticMarkup(createElement(OwnPaceHost, { own: o, serverNow: () => 61000, onEnd: () => {} }));
    expect(html).toContain("4:00");
    expect(html).toContain("is-done");
    expect(html).toContain("is-off");
    expect(html).toContain("End now");
    expect(html).toContain("1 student has been on one question for over a minute");
  });

  it("counts down before the clock starts", () => {
    const o = parseOwnHost(host)!;
    const html = renderToStaticMarkup(createElement(OwnPaceHost, { own: o, serverNow: () => -1500, onEnd: () => {} }));
    expect(html).toContain("op-count");
    expect(html).not.toContain("End now");
  });
});

describe("what a phone shows after an answer", () => {
  it("shows the right answer after a miss, and the wait after the last question", () => {
    const r = parseOwnResult({ index: 1, attempt: 1, correct: false, points: 0, rightAnswer: ["Paris"], finished: true, timeUp: false,
      progress: { reached: 12, of: 12, firstRight: 8, right: 9, showings: 14, points: 7000 } });
    const html = renderToStaticMarkup(createElement(OwnResultCard, { result: r }));
    expect(html).toContain("Paris");
    expect(html).toContain("is-miss");
    expect(html).toContain("You finished every question!");
  });

  it("lists nobody when no one got any right the first time", () => {
    expect(renderToStaticMarkup(createElement(OwnFirstList, { first: [] }))).toBe("");
  });
});

describe("the report", () => {
  it("reads each student and each question, and percent of first-time right", () => {
    const r = parseOwnReport({
      minutes: 5, sameOrder: false, questions: 8, showings: 40, finishedEarly: 2, slowestQuestion: 3,
      questionFigures: [{ index: 0, firstAnswered: 10, firstRight: 7, returns: 3, returnsRight: 2, passes: 1, medianMs: 9000 }],
      students: [{ name: "Ada", reached: 8, firstRight: 6, returnRight: 1, passes: 0, points: 5000, finished: true }],
    })!;
    expect(r.students[0].firstRight).toBe(6);
    expect(firstTimePercent(r.students[0].firstRight, r.students[0].reached)).toBe(75);
    expect(firstTimePercent(0, 0)).toBeNull();
    expect(parseOwnReport({ nothing: 1 })).toBeNull();
  });
});
