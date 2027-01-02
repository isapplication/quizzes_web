import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type FirstSteps, nextStep, stepsOf } from "../../lib/firstSteps";

const NEW: FirstSteps = { hidden: false, hasQuiz: false, triedGame: false, usedWithClass: false, readReport: false, latestGameId: null };
const next = (done: Partial<FirstSteps>) => nextStep(stepsOf({ ...NEW, ...done }));

describe("a new teacher's first steps", () => {
  it("start with a quiz, and the others wait for it", () => {
    expect(stepsOf(NEW).map((s) => s.href)).toEqual(["/library", null, null, null]);
    expect(next({})?.title).toBe("Get your first quiz");
  });

  it("go on in order, and the report opens the newest finished game", () => {
    expect(next({ hasQuiz: true })?.title).toBe("Try it yourself first");
    expect(next({ hasQuiz: true, triedGame: true, latestGameId: "g1" })?.title).toBe("Use it with your class");
    expect(next({ hasQuiz: true, triedGame: true, usedWithClass: true, latestGameId: "g1" })?.href).toBe("/teacher/games/g1");
  });

  it("can be done in any order: homework first leaves the game still to try", () => {
    expect(next({ hasQuiz: true, usedWithClass: true })?.title).toBe("Try it yourself first");
  });

  it("have no next step once all are done", () => {
    expect(next({ hasQuiz: true, triedGame: true, usedWithClass: true, readReport: true, latestGameId: "g1" })).toBeUndefined();
  });

  it("are shown by the home page, ticked by the report page and brought back from Every way to play", () => {
    const has = (page: string, text: string) => expect(readFileSync("src/app/" + page + "/page.tsx", "utf8")).toContain(text);
    has("home", 'me.firstSteps === "SHOWN" && !hasSchoolList && <FirstStepsCard />');
    has("teacher/games/[gameId]", "/api/v1/home/first-steps/report-opened");
    has("teacher/how-to-play", 'me.firstSteps === "HIDDEN"');
  });
});
