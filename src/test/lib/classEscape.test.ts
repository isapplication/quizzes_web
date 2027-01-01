import { readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  EscapeBeatBar, EscapeEnd, EscapeFinal, EscapeHost, EscapePush, EscapeReportView, EscapeRoute, EscapeSetup, EscapeStep, EscapeStop, EscapeThrough,
} from "../../components/live/ClassEscape";
import {
  answeredText, answerWords, awardFigure, awardTitle, beatOutcome, decksText, ESCAPE_AWARDS, escapeAfter, escapeMinutes, type EscapePhone, escapeProblem, escapeRequest,
  estimateEscape, type HostEscape, hostEscapeAfter, journeyText, keptBack, leftNow, likelyToFinish, mineText, myAwardText, myPartLines, NEW_ESCAPE, newsText, outcomeText,
  parseAwards, parseEnding, parseEscapeReport, parseMine, parsePlace, questionsNeeded, quizToTest, rightCountText, routeSteps, SELF_TEST_QUESTIONS, selfTestLegs, stageOf, stepText,
  stormAt, winnersText,
} from "../../lib/classEscape";
import { CLASS_ESCAPE_HELP, CLASS_ESCAPE_HOW, classEscapeScenes, demoScenesOfGame, howToPlayGame } from "../../lib/howToPlay";
import { parseOwnHost } from "../../lib/ownPace";
import { english as say, sayIn } from "../../lib/say";

/*
 * Class escape's web side. The game server decides every push, every oasis and every award (EscapeTest, ClassEscapeGameTest);
 * these check that its messages are read safely in any order a phone can meet them, that the setup sums match its own, that
 * every sentence is true of whoever reads it, and that nothing is told by colour, movement or a name on the class screen.
 */

type Msg = Record<string, unknown>;
const PLACE = { route: 70, legs: 3, shelters: [23, 47, 70], step: 44, opened: 1, escaped: false };
const place = (more: Msg = {}) => ({ ...PLACE, ...more });
const count = (html: string, part: string) => html.split(part).length - 1;
const show = <P extends object>(c: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(c, props));
const QUESTION = { qtype: "MCQ_SINGLE", text: "Which planet is the largest?", choices: ["Mars", "Jupiter", "Venus"], scoring: "SPEED", readingMs: 3000 };

const held = (more: Msg = {}) => ({ type: "escapeHeld", shelter: 2, attempt: 1, legs: 3, opensAt: 13_000, serverTime: 10_000, ...more });
const beat = (more: Msg = {}) => ({ type: "escapeBeat", shelter: 2, attempt: 1, legs: 3, index: 7, opensAt: 13_000, closesAt: 43_000, question: QUESTION, serverTime: 13_000, ...more });
const result = (more: Msg = {}) => ({
  type: "escapeBeatResult", shelter: 2, attempt: 1, legs: 3, index: 7, answered: 20, right: 14, opens: true, escaped: false, tryAgain: false, resumeAt: 48_000,
  serverTime: 43_000, ...more,
});
const journey = (more: Msg = {}) => place({
  leg: 2, right: 133, pushes: 44, stormStep: 35, stepsAhead: 9, paused: false, leftMs: 150_000, totalMs: 300_000, adds: 0, addsLeft: 2, tryAgain: false, ...more,
});
const own = { endsAt: 150_000, startsAt: 0, dots: [{ fill: 40, state: 0 }, { fill: 100, state: 1 }], right: 133, moving: 18, finished: 1, offline: 0, stuck: 0 };

const phone = (...ms: Msg[]): EscapePhone => ms.reduce<EscapePhone | null>(escapeAfter, escapeAfter(null, { type: "escapeStart", ...place({ step: 0, opened: 0 }) }))!;
const screen = (...ms: Msg[]): HostEscape => ms.reduce<HostEscape | null>(hostEscapeAfter, hostEscapeAfter(null, { type: "ownHost", ...own, escape: journey() }))!;

describe("the setup sums (Escape.java)", () => {
  it("needs one question for each oasis and four for the students' own decks", () => {
    expect([questionsNeeded(2), questionsNeeded(3)]).toEqual([6, 7]);
  });

  it("keeps spares for second tries only from a quiz long enough to leave comfortable decks", () => {
    expect(keptBack(7, 3)).toBe(3);
    expect(keptBack(14, 3)).toBe(3);
    expect(keptBack(15, 3)).toBe(4);
    expect(keptBack(17, 3)).toBe(6);
    expect(keptBack(40, 3)).toBe(6);
    expect(keptBack(40, 2)).toBe(4);
  });

  it("lays a route by the clock, and by the decks when the clock asks for more than they hold", () => {
    // 25 students, 5 minutes: 375 answers, 70% right, a third of that in pushes, four fifths of those.
    expect(routeSteps(25, 300, 30, 3)).toBe(70);
    expect(routeSteps(1, 600, 9, 3)).toBe(3);
    expect(routeSteps(1, 600, 6, 2)).toBe(2);
    expect(routeSteps(500, 600, 100, 3)).toBe(240);
  });

  it("keeps the storm on the clock alone, so a longer clock puts it further back", () => {
    expect(stormAt(300_000, 300_000, 70)).toBe(0);
    expect(stormAt(150_000, 300_000, 70)).toBe(35);
    expect(stormAt(0, 300_000, 70)).toBe(70);
    expect(stormAt(210_000, 360_000, 70)).toBeLessThan(stormAt(150_000, 300_000, 70));
  });

  it("gives a self-test only the legs one student can finish: 12 questions for 3, 8 for 2, and none below that", () => {
    expect([7, 8, 11, 12, 30].map(selfTestLegs)).toEqual([null, 2, 2, 3, 3]);
    expect(SELF_TEST_QUESTIONS).toBe(8);
    for (let n = 8; n <= 60; n++) {
      const legs = selfTestLegs(n)!;
      const deck = n - keptBack(n, legs);
      // Every question of the student's own right, three to a push, reaches the end of a route laid for one student.
      expect(Math.floor(deck / 3), String(n)).toBeGreaterThanOrEqual(routeSteps(1, 600, deck, legs));
    }
  });
});

describe("the setup card", () => {
  const on = { ...NEW_ESCAPE, on: true };

  it("asks for nothing while it is off, and sends the payoff the way the Quiz API reads it", () => {
    expect(escapeRequest(NEW_ESCAPE, true)).toEqual({});
    expect(escapeRequest(on, false)).toEqual({});
    expect(escapeRequest(on, true)).toEqual({ payoff: "ESCAPE", picture: null, escapeLegs: 3 });
    expect(escapeProblem(NEW_ESCAPE, 1, 2, say)).toBeNull();
  });

  it("catches each refusal before the request and says what to do", () => {
    expect(escapeProblem(on, 7, 5, say)).toBeNull();
    expect(escapeProblem({ ...on, legs: 4 }, 20, 5, say)?.code).toBe("invalid_escape_legs");
    expect(escapeProblem(on, 20, 2, say)?.code).toBe("invalid_escape_length");
    expect(escapeProblem(on, 6, 5, say)?.message).toMatch(/needs 7 questions with a right answer.*This quiz has 6\. Choose 2 legs, or add a question\.$/);
    expect(escapeProblem({ ...on, legs: 2 }, 5, 5, say)?.message).toMatch(/needs 6 .*This quiz has 5\. Add more questions, or play a plain Own-pace round\.$/);
    expect([2, 3, 5, 10].map(escapeMinutes)).toEqual([3, 3, 5, 10]);
  });

  it("says what is kept for the oases, and is honest about a class too small for the time", () => {
    expect(decksText(20, 3, say)).toBe("Your quiz: 20 questions that count. 6 are kept for the oases, 14 are in the students' own decks.");
    expect(estimateEscape(25, 5, 30, 3, say)).toBe("For 25 students in 5 minutes the route has about 70 steps. Your class should reach the last oasis.");
    expect(likelyToFinish(2, 3, 30, 3)).toBe(false);
    expect(estimateEscape(2, 3, 30, 3, say)).toMatch(/may not reach the last oasis in this time\. Choose more minutes/);
  });

  it("is one switch until it is on, then real radios in a named group, the live line and the places switch", () => {
    const off = show(EscapeSetup, { value: NEW_ESCAPE, onChange: () => {}, minutes: 5, questions: 20, note: null });
    expect(count(off, "<input")).toBe(1);
    const html = show(EscapeSetup, { value: on, onChange: () => {}, minutes: 5, questions: 20, note: "Picture reveal is off now, because a round has one payoff." });
    expect(html).toMatch(/<fieldset[^>]*><legend>How long the journey is<\/legend>/);
    expect(count(html, 'type="radio"')).toBe(2);
    expect(html).toContain("6 are kept for the oases");
    expect(html).toContain("Show places and the points podium at the end");
    expect(html).toMatch(/role="status"[^>]*>Picture reveal is off now/);
    expect(show(EscapeSetup, { value: on, onChange: () => {}, minutes: 5, questions: 4, note: null })).toMatch(/This quiz has 4\. Add more questions/);
  });
});

describe("a phone's part, message by message", () => {
  it("stays out of a game with no class escape", () => {
    expect(escapeAfter(null, { type: "ownResult", correct: true })).toBeNull();
    expect(escapeAfter(null, held())).toBeNull();
    expect(escapeAfter(null, { type: "joined", payoff: "PICTURE" })).toBeNull();
    expect(parsePlace({ route: 0 })).toBeNull();
  });

  it("moves the caravan with an own result, and says a push landed only for the answer that landed it", () => {
    const pushed = phone({ type: "ownResult", escape: place({ step: 1, landed: true, landedTotal: 1 }) });
    expect(pushed.landed).toBe(true);
    expect(stepText(pushed.place, say)).toBe("Caravan: step 1 of 70");
    const next = escapeAfter(pushed, { type: "ownResult", escape: place({ step: 1, landed: false, landedTotal: 1 }) })!;
    expect([next.landed, next.landedTotal]).toEqual([false, 1]);
  });

  it("goes from Look up, to the shared question, to how it went, and back", () => {
    let p = phone(held());
    expect(stageOf(p)).toBe("LOOK");
    p = escapeAfter(p, beat())!;
    expect(stageOf(p)).toBe("OPEN");
    // It is worth no speed points and has no reading time: a phone must not show either.
    expect(p.beat!.question).toMatchObject({ index: 7, openedAt: 13_000, closesAt: 43_000, timed: true });
    expect(p.beat!.question).not.toHaveProperty("scoring");
    expect(p.beat!.question).not.toHaveProperty("readingMs");
    p = escapeAfter(p, result({ youAnswered: true, correct: true, fraction: 1, points: 1000, score: 5000, qtype: "MCQ_SINGLE", correctIndexes: [1], key: { correct: [1] } }))!;
    expect(stageOf(p)).toBe("RESULT");
    expect(p.result).toMatchObject({ opens: true, rightAnswer: "Jupiter", mine: { answered: true, correct: true, points: 1000 } });
    p = escapeAfter(p, { type: "escapeResume", escaped: false, escape: place({ opened: 2 }) })!;
    expect(stageOf(p)).toBeNull();
    expect(p.place.opened).toBe(2);
  });

  it("holds an answer only when the game server says so, lets it change, and keeps a refusal's own words", () => {
    let p = escapeAfter(phone(beat()), { type: "beatSent" })!;
    expect([p.sending, p.yours]).toEqual([true, null]);
    p = escapeAfter(p, { type: "escapeAnswered", index: 7, answer: { choice: 1 } })!;
    expect([p.sending, p.yours]).toEqual([false, { choice: 1 }]);
    // An answer to another question is not this one's.
    expect(escapeAfter(p, { type: "escapeAnswered", index: 3, answer: { choice: 0 } })).toBe(p);
    p = escapeAfter(escapeAfter(p, { type: "beatSent" }), { type: "escapeRefused", message: "The shared question has closed. Go on with your own questions." })!;
    expect(p.refused).toMatch(/has closed/);
    expect(p.yours).toEqual({ choice: 1 });
    expect(escapeAfter(p, beat({ attempt: 2, shelter: 2, index: 8 }))).toMatchObject({ refused: null, yours: null });
  });

  it("rejoins into every stage, with the answer it had given", () => {
    const back = (beatMessage?: Msg) => escapeAfter(null, { type: "joined", payoff: "ESCAPE", escape: { ...place(), landedTotal: 3, ...(beatMessage ? { beatMessage } : {}) } })!;
    expect(stageOf(back())).toBeNull();
    expect(back().landedTotal).toBe(3);
    expect(stageOf(back(held()))).toBe("LOOK");
    const open = back(beat({ yourAnswer: { choice: 1 } }));
    expect(stageOf(open)).toBe("OPEN");
    expect(answerWords(open.yours, open.beat!.question, say)).toBe("Jupiter");
    expect(stageOf(back(result({ youAnswered: false })))).toBe("RESULT");
  });

  it("says a held answer in words for every kind of question", () => {
    expect(answerWords(null, QUESTION, say)).toBeNull();
    expect(answerWords({ choices: [0, 2] }, QUESTION, say)).toBe("Mars, Venus");
    expect(answerWords({ order: [2, 0, 1] }, QUESTION, say)).toMatch(/^Venus → Mars → Jupiter$/);
    expect(answerWords({ text: "Jupiter" }, null, say)).toBe("Jupiter");
    expect(answerWords({ value: 12 }, { slider: { step: 1, unit: "km" } }, say)).toMatch(/12.*km/);
    expect(answerWords({ blanks: ["a", ""] }, null, say)).toBe("a · —");
    expect(answerWords({ point: { x: 0.25, y: 0.5 } }, null, say)).toBe("Pin at 25% across, 50% down");
  });
});

describe("the class screen, message by message", () => {
  it("follows the clock while it runs and stands still during a shared question", () => {
    const s = screen();
    expect(leftNow(s, 50_000)).toBe(100_000);
    const stopped = hostEscapeAfter(s, held({ serverTime: 60_000 }))!;
    expect([stopped.paused, leftNow(stopped, 80_000)]).toEqual([true, 90_000]);
    // "Look up!" can arrive before the step that reached the oasis: the caravan is never drawn short of it.
    expect(stopped.place.step).toBe(47);
    // The answered count comes with the journey, never with the question.
    const open = hostEscapeAfter(hostEscapeAfter(stopped, beat()), { type: "ownHost", ...own, escape: journey({ paused: true, leftMs: 90_000, beat: { answered: 14, expected: 19 } }) })!;
    expect(answeredText(open.answered, open.expected, say)).toBe("14 of 19 answered");
    expect(stageOf(open)).toBe("OPEN");
    const on = hostEscapeAfter(open, { type: "escapeResume", endsAt: 200_000, journey: journey({ opened: 2 }) })!;
    expect([stageOf(on), leftNow(on, 150_000), on.place.opened]).toEqual([null, 50_000, 2]);
  });

  it("adds a minute to the clock, which puts the storm back, and says exactly that", () => {
    const s = screen();
    const more = hostEscapeAfter(s, { type: "escapeAdded", addedMs: 60_000, adds: 1, addsLeft: 1, serverTime: 50_000, endsAt: 210_000 })!;
    expect([more.totalMs, more.addsLeft, leftNow(more, 50_000)]).toEqual([360_000, 1, 160_000]);
    expect(stormAt(leftNow(more, 50_000), more.totalMs, 70)).toBeLessThan(stormAt(leftNow(s, 50_000), s.totalMs, 70));
    expect(newsText(more, 51_000, 18, say)).toBe("The teacher gave us another minute, and the storm fell back a little.");
    // Pressed during a shared question the clock has no end yet: the minute is kept on the stopped clock.
    const during = hostEscapeAfter(hostEscapeAfter(s, held({ serverTime: 60_000 })), { type: "escapeAdded", addedMs: 60_000, adds: 1, addsLeft: 1, serverTime: 61_000, endsAt: null })!;
    expect(leftNow(during, 70_000)).toBe(150_000);
  });

  it("restores any stage from the state message, and nothing from another game's", () => {
    const state = (escape: Msg) => hostEscapeAfter(null, { type: "state", phase: "ROUND", payoff: "ESCAPE", own, escape });
    expect(stageOf(state(journey()))).toBeNull();
    expect(stageOf(state(journey({ paused: true, beatMessage: held() })))).toBe("LOOK");
    expect(stageOf(state(journey({ paused: true, beatMessage: beat() })))).toBe("OPEN");
    expect(stageOf(state(journey({ paused: true, beatMessage: result() })))).toBe("RESULT");
    expect(hostEscapeAfter(screen(), { type: "state", phase: "ROUND", payoff: "PICTURE" })).toBeNull();
  });

  it("changes its spoken line a few times in a round, never with a step", () => {
    const s = screen();
    expect(newsText(s, 20_000, 18, say)).toBe("");
    expect(newsText({ ...s, place: { ...s.place, step: 45 } }, 20_000, 18, say)).toBe("");
    expect(newsText(s, 91_000, 18, say)).toBe("1 minute left");
    expect(newsText(s, 121_000, 18, say)).toBe("30 seconds left");
    expect(newsText(s, 150_000, 18, say)).toMatch(/clock has stopped.*still count/);
    expect(newsText({ ...s, tryAgain: true }, 20_000, 18, say)).toMatch(/One more try/);
    expect(newsText({ ...s, place: { ...s.place, step: 2 } }, 20_000, 18, say)).toBe("The storm is ahead of us. Keep going!");
    expect(newsText({ ...s, place: { ...s.place, escaped: true } }, 20_000, 0, say)).toBe("We got through!");
  });
});

describe("the journey in words", () => {
  it("says everything the drawing shows", () => {
    const p = parsePlace(place({ opened: 2 }))!;
    expect(journeyText(p, 35, say)).toBe("Caravan: step 44 of 70 · 2 of 3 oases open · the storm is 9 steps behind");
    expect(journeyText(p, 43, say)).toMatch(/1 step behind$/);
    expect(journeyText(p, 44, say)).toMatch(/level with us$/);
    expect(journeyText(p, 45, say)).toMatch(/1 step ahead$/);
    expect(journeyText(p, 50, say)).toMatch(/6 steps ahead$/);
    expect(journeyText({ ...p, escaped: true }, 60, say)).not.toMatch(/storm/);
  });

  it("draws the same route for the eye only, with a tick on an open oasis as well as its colour", () => {
    const html = show(EscapeRoute, { place: parsePlace(place())!, storm: 35 });
    expect(html).toMatch(/^<div class="ce-route" aria-hidden="true">/);
    expect(count(html, "is-open")).toBe(1);
    expect(html).toContain("1 ✓");
    expect(html).toContain('style="--at:0.5"');
  });
});

describe("the class screen's look", () => {
  const props = (escape: HostEscape) => ({ escape, own: parseOwnHost({ ...own }), band: "middle" as never, serverNow: () => 20_000, onAddMinute: () => {}, onEnd: () => {} });

  it("shows the journey, the totals and the dots, with no name and no question", () => {
    const html = show(EscapeHost, props(screen()));
    expect(html).toContain("Caravan: step 44 of 70 · 1 of 3 oases open");
    expect(html).toContain("Right answers <b>133</b>");
    expect(html).toContain("Pushes <b>44</b>");
    expect(html).toContain("+1 minute");
    expect(html).toContain("(2 times)");
    expect(html).not.toContain("largest");
    expect(count(html, 'role="status"')).toBe(1);
  });

  it("asks everyone to look up, then shows the question with how many have answered", () => {
    const look = show(EscapeHost, props(screen(held())));
    expect(look).toContain("<h1>Look up!</h1>");
    expect(look).toContain("Oasis 2 of 3");
    expect(look).toContain("Caravan: step 47 of 70");
    const open = show(EscapeHost, props(screen(held(), beat(), { type: "ownHost", ...own, escape: journey({ paused: true, beat: { answered: 14, expected: 19 } }) })));
    expect(open).toContain("Which planet is the largest?");
    expect(open).toContain("14 of 19 answered");
    expect(open).not.toContain("Class progress");
    expect(open).not.toContain("extra time");
    // Past its time and still open: the class is told why it waits, and never who for.
    expect(show(EscapeHost, { ...props(screen(held(), beat())), serverNow: () => 45_000 })).toContain("Some students have extra time and are still answering.");
  });

  it("marks the right answer and says how the class did, never who was wrong", () => {
    const shut = show(EscapeHost, props(screen(beat(), result({ opens: false, right: 5, tryAgain: true, qtype: "MCQ_SINGLE", correctIndexes: [1], key: { correct: [1] }, explanation: "It is the biggest." }))));
    expect(shut).toContain("Not enough of us this time. One more try after a short run.");
    expect(shut).toContain("5 of 20 answers were right");
    expect(count(shut, "gl-mark")).toBe(1);
    // An oasis that has just opened reads as open at once, before the journey moves on.
    expect(shut).toContain("1 of 3 oases open");
    expect(show(EscapeHost, props(screen(beat(), result())))).toContain("2 of 3 oases open");
    expect(shut).toContain("It is the biggest.");
  });

  it("takes +1 minute away when there is none left or the class is through, and always keeps End now", () => {
    const none = show(EscapeHost, props({ ...screen(), addsLeft: 0 }));
    expect(none).not.toContain("+1 minute");
    expect(none).toContain("End now");
    expect(show(EscapeHost, props({ ...screen(), addsLeft: 1 }))).toContain("(once more)");
    const through = show(EscapeHost, props({ ...screen(), place: { ...screen().place, escaped: true } }));
    expect(through).not.toContain("+1 minute");
    expect(through).toContain("Time to spare");
  });
});

describe("a shared question's words", () => {
  const r = (more: Partial<{ opens: boolean; escaped: boolean; attempt: number; answered: number; right: number }>) =>
    beatOutcome({ opens: true, escaped: false, attempt: 1, answered: 20, right: 14, ...more }, say);

  it("never blames anyone, and explains a second try that opened without half", () => {
    expect(r({})).toBe("The oasis opens!");
    expect(r({ attempt: 2 })).toBe("The oasis opens!");
    expect(r({ attempt: 2, right: 3 })).toBe("The oasis opens. A second try always does.");
    expect(r({ attempt: 2, answered: 0, right: 0 })).toBe("The oasis opens. A second try always does.");
    expect(r({ opens: false })).toMatch(/One more try/);
    expect(r({ escaped: true })).toBe("The last oasis opens. We got through!");
    expect(rightCountText({ answered: 0, right: 0 }, say)).toBe("Nobody answered this one.");
  });

  it("tells a student about their own answer only, and that a wrong one costs nothing", () => {
    const m = { answered: true, correct: false, partly: false, points: 0 };
    expect(mineText({ ...m, correct: true }, say)).toBe("Your answer was right!");
    expect(mineText({ ...m, partly: true }, say)).toBe("Your answer was partly right.");
    expect(mineText(m, say)).toMatch(/costs the class nothing/);
    expect(mineText({ ...m, answered: false }, say)).toMatch(/costs nothing/);
  });
});

describe("the phone's screens", () => {
  it("shows one journey line, the push, Look up, and the way back", () => {
    expect(show(EscapeStep, { place: parsePlace(place())! })).toContain("Caravan: step 44 of 70");
    expect(show(EscapePush, {})).toMatch(/role="status">That landed a push!/);
    const look = show(EscapeStop, { phone: phone(held()) });
    expect(look).toContain("Look up!");
    expect(look).toContain("Your own question is kept for you.");
    // A student with nothing left of their own is not told that a question is waiting.
    expect(show(EscapeStop, { phone: phone(held()), finished: true })).not.toContain("Your own question");
    const back = show(EscapeStop, { phone: phone(beat(), result({ youAnswered: true, correct: false, fraction: 0, points: 0, rightAnswer: ["Jupiter"] })) });
    expect(back).toContain("Not quite this time.");
    expect(back).toContain("Jupiter");
    expect(back).toContain("Back to your questions in a moment.");
    expect(show(EscapeThrough, { place: parsePlace(place({ step: 70, escaped: true }))! })).not.toMatch(/Time is up/);
  });

  it("says what has become of an answer to the shared question", () => {
    let now = 20_000;
    const bar = (p: EscapePhone, answer: string | null = null) => show(EscapeBeatBar, { phone: p, answer, serverNow: () => now });
    expect(bar(phone(beat()))).toContain("The whole class is answering this one.");
    expect(bar(phone(beat(), { type: "beatSent" }))).toContain("Sending your answer…");
    const got = bar(phone(beat(), { type: "escapeAnswered", index: 7, answer: { choice: 1 } }), "Jupiter");
    expect(got).toMatch(/Your answer is in: .*Jupiter/);
    expect(got).toContain("You can change it until the question closes.");
    expect(bar(phone(beat(), { type: "escapeRefused", message: "Choose one of the answers on your phone." }))).toContain("Choose one of the answers on your phone.");
    // Someone with extra time is still answering: this student is told their own time is up, and nothing about anyone else.
    now = 45_000;
    const late = bar(phone(beat(), { type: "escapeAnswered", index: 7, answer: { choice: 1 } }), "Jupiter");
    expect(late).toContain("Your time for this question is up.");
    expect(late).not.toMatch(/extra time|You can change it/);
    expect(bar(phone(beat({ closesAt: 58_000 })))).toContain("The whole class is answering this one.");
  });
});

describe("the ending", () => {
  const end = (more: Msg = {}) => parseEnding({ ...place({ step: 70, opened: 3, escaped: true }), right: 210, pushes: 70, stormStep: 60, aheadMs: 42_000, beatStorm: true, usedMs: 258_000, totalMs: 300_000, adds: 0, ...more })!;

  it("has one true and kind line for every way a journey can end", () => {
    expect(outcomeText(end(), say)).toBe("We got through, 42 seconds ahead of the storm!");
    expect(outcomeText(end({ aheadMs: 900 }), say)).toBe("We got through, 1 second ahead of the storm!");
    expect(outcomeText(end({ aheadMs: 95_000 }), say)).toBe("We got through, 1:35 ahead of the storm!");
    expect(outcomeText(end({ beatStorm: false }), say)).toBe("We got through! The storm caught up, and we kept going.");
    expect(outcomeText(end({ escaped: false, step: 50, opened: 2 }), say)).toBe("We reached oasis 2 of 3.");
    expect(outcomeText(end({ escaped: false, step: 9, opened: 0 }), say)).toBe("We crossed 9 steps of the desert together.");
    expect(outcomeText(end({ escaped: false, step: 1, opened: 0 }), say)).toBe("We crossed 1 step of the desert together.");
    expect(outcomeText(end({ escaped: false, step: 0, opened: 0 }), say)).toMatch(/^We set out together/);
    for (const step of [0, 1, 9, 50]) expect(outcomeText(end({ escaped: false, step }), say)).not.toMatch(/lost|fail|lose/i);
  });

  it("names a winner, shares a tie, cuts a long one short, and hides names when the teacher hides them", () => {
    const [a] = parseAwards([{ key: "KNEW_MOST", value: 9, names: ["Asha", "Ben"] }]);
    expect(winnersText(a, false, say)).toBe("Asha, Ben");
    expect(winnersText(a, true, say)).toBe("2 students");
    expect(winnersText({ ...a, names: ["Asha"] }, true, say)).toBe("1 student");
    expect(winnersText({ ...a, names: "ABCDEFGH".split("") }, false, say)).toBe("A, B, C, D, E, F and 2 more");
    expect(parseAwards([{ key: "OTHER", value: 1, names: ["x"] }, { key: "KEPT_GOING", value: 0, names: ["x"] }])).toEqual([]);
    expect(ESCAPE_AWARDS.map((k) => awardTitle(k, say))).toEqual(["Knew the most", "Pushed the hardest", "Kept going"]);
    expect(awardFigure("PUSHED_HARDEST", 1, say)).toBe("landed 1 push");
  });

  it("shows the journey and three awards, and points only when the teacher asks", () => {
    const awards = parseAwards([{ key: "KNEW_MOST", value: 9, names: ["Asha"] }, { key: "PUSHED_HARDEST", value: 4, names: ["Ben"] }]);
    const html = show(EscapeEnd, { ending: end(), awards, hideNames: false, onShowPoints: () => {} });
    expect(html).toContain("We got through, 42 seconds ahead of the storm!");
    expect(html).toContain("9 right the first time");
    expect(html).toContain("Show points");
    const hidden = show(EscapeEnd, { ending: end(), awards, hideNames: true, onShowPoints: null });
    expect(hidden).not.toMatch(/Asha|Ben|Show points/);
  });

  it("tells a student their own part, true in a tie, and never counts a zero", () => {
    for (const key of ESCAPE_AWARDS) expect(myAwardText(key, say)).toMatch(/nobody .* than you\.$/);
    const mine = parseMine({ reached: 11, firstRight: 8, pushes: 1, beatsAnswered: 2, beatsRight: 0, awards: ["KEPT_GOING", "NONSENSE"] })!;
    expect(mine.awards).toEqual(["KEPT_GOING"]);
    expect(myPartLines(mine, say).join(" ")).toBe("You reached 11 questions. You got 8 of them right the first time. You landed 1 push. At the oases you answered 2 with the class.");
    expect(myPartLines(parseMine({})!, say)).toEqual(["You were part of this journey."]);
    const html = show(EscapeFinal, { ending: end(), mine, stars: 3 });
    expect(html).toContain("Kept going: nobody reached more questions than you.");
    expect(html).toContain('aria-label="You earned 3 stars"');
    expect(html).not.toMatch(/points|\b0\b/);
  });

  it("speaks the student's own language on a phone", () => {
    const fr = sayIn("fr");
    expect(outcomeText(end({ escaped: false, step: 50 }), fr)).toBe("On a atteint l'oasis 2 sur 3.");
    expect(stepText(parsePlace(place())!, fr)).toBe("Caravane : pas 44 sur 70");
  });
});

describe("the report", () => {
  const round = (more: Msg = {}) => ({
    escape: {
      ...place({ step: 50, opened: 2 }), right: 150, pushes: 50, stormStep: 70, aheadMs: 0, beatStorm: false, usedMs: 360_000, totalMs: 360_000, adds: 1,
      beats: [{ shelter: 1, attempt: 1, index: 0, answered: 20, right: 6, opened: false, topWrong: "Mars", topWrongCount: 9 }, { shelter: 1, attempt: 2, index: 1, answered: 20, right: 15, opened: true }],
      teach: [0], addList: [{ atMs: 1, usedMs: 200_000 }], awards: [{ key: "KNEW_MOST", value: 9, playerIds: ["p1"] }],
    },
    students: [{ id: "p1", name: "Asha", pushes: 4, beatsAnswered: 2, beatsRight: 1, awards: ["KNEW_MOST"] }, { id: "p2", name: "Ben", pushes: 0, beatsAnswered: 0, beatsRight: 0 }],
    ...more,
  });
  const questions = [{ number: 1, text: "Which planet is the largest?" }, { number: 2, text: "Which is the smallest?" }];

  it("shows each shared question, what to teach again, the added minute, the awards and each student's part", () => {
    const report = parseEscapeReport(round())!;
    expect(report.awards[0].names).toEqual(["Asha"]);
    const html = show(EscapeReportView, { report, questions });
    expect(html).toContain("We reached oasis 2 of 3.");
    expect(html).toContain("second try");
    expect(html).toContain("Mars (9)");
    expect(html).toContain("You added a minute 3:20 into the round.");
    expect(html).toMatch(/Teach again[\s\S]*Which planet is the largest\?/);
    expect(html).toContain('<th scope="row" dir="auto">Asha</th><td class="num">4</td><td class="num">1 / 2</td><td>Knew the most</td>');
    expect(html).toContain("not a mark");
    // Questions finished after the clock stopped never make it read as more than all of the time.
    expect(parseEnding({ ...place(), usedMs: 226_000, totalMs: 180_000 })!.usedMs).toBe(180_000);
  });

  it("is not there for a round without a journey", () => {
    expect(parseEscapeReport({ students: [] })).toBeNull();
    expect(parseEscapeReport(null)).toBeNull();
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note and demo, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "ESCAPE")).toBe(CLASS_ESCAPE_HOW);
    expect(howToPlayGame("CLASSIC", false, "ESCAPE")).not.toBe(CLASS_ESCAPE_HOW);
    expect(CLASS_ESCAPE_HOW.teacher).toHaveLength(4);
    expect(CLASS_ESCAPE_HOW.teacher.join(" ")).toMatch(/look up/);
    expect(CLASS_ESCAPE_HOW.students).toMatch(/second try always opens/);
    expect(CLASS_ESCAPE_HELP.points.length).toBeGreaterThanOrEqual(4);
    expect(classEscapeScenes().map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "ESCAPE")).toEqual(classEscapeScenes());
  });

  it("is on the host form, the class screen, the phone, the report and Every way to play", () => {
    const has = (file: string, parts: string[]) => {
      const text = readFileSync(file, "utf8");
      for (const part of parts) expect(text, file).toContain(part);
    };
    has("src/components/HostGame.tsx", ["...escapeRequest(escape, ownPace)", "escapeProblem(escape, playable, roundMinutes, say)", "setReveal({ ...reveal, on: false })", "setEscape({ ...escape, on: false })"]);
    has("src/components/live/HostScreen.tsx", ["hostEscapeAfter(e, m", 'send("addMinute")', 'send("showPoints")', 'case "escapePoints":', "<EscapeEnd"]);
    has("src/components/PlayerGame.tsx", ["escapeAfter(escapeNow.current, m", 'type: "beatAnswer", index: escape.beat.index', 'case "escapeResume":', "<JourneyFinal",
      // The teacher may press End now between two questions: the one waiting must not open over the ending.
      "setOwn((o) => (o?.pending ? { ...o, pending: null } : o));"]);
    has("src/components/live/JourneyPhone.tsx", ["<EscapeStep", "<EscapePush", "<EscapeStop", "<EscapeBeatBar", "<EscapeThrough", "<EscapeFinal"]);
    has("src/app/teacher/games/[gameId]/page.tsx", ["<EscapeReportView report={escapeReport}"]);
    has("src/app/teacher/how-to-play/page.tsx", ["tryEscape(escapeLegs)", "CLASS_ESCAPE_HELP.points", "how={CLASS_ESCAPE_HOW} scenes={classEscapeScenes()}"]);
  });
});

describe("the look", () => {
  it("is built from theme variables only, keeps controls at 44 px, and moves only for people who have not asked for stillness", () => {
    const css = readFileSync("src/theme/class-escape.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    const still = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "");
    expect(css).not.toBe(still);
    expect(still).not.toMatch(/transition|animation/);
    expect(css).toMatch(/\.ce :is\(\.gl-btn, \.gl-quiet\) \{ min-height: 44px/);
    expect(css).toMatch(/\.ce-setup \.check \{ min-height: 44px/);
    expect(css).toMatch(/\.ce-chip \{[^}]*font-weight: 800; color: black/);
    expect(css).toContain("@media (forced-colors: active)");
  });
});

describe("the quiz a self-test starts with", () => {
  const quiz = (name: string, playableCount: number, kind = "QUIZ") => ({ name, playableCount, kind });

  it("is the newest one with enough questions, never a story while there is a quiz", () => {
    expect(quizToTest([quiz("story", 12, "STORY"), quiz("short", 1), quiz("newest", 8), quiz("older", 20)])?.name).toBe("newest");
  });

  it("is the longest when none has enough, and nothing when there is none", () => {
    expect(quizToTest([quiz("a", 1), quiz("b", 5), quiz("c", 3)])?.name).toBe("b");
    expect(quizToTest([])).toBeUndefined();
  });
});
