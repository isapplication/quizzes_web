import { describe, expect, it } from "vitest";
import { earnedLine, markRequest } from "../../lib/answerMarks";

describe("per-answer marks (Part run P13)", () => {
  it("shapes a mark, and empty points take it away", () => {
    expect(markRequest(" 250 ", "  Good method ")).toEqual({ ok: true, body: { points: 250, note: "Good method" } });
    expect(markRequest("0", "")).toEqual({ ok: true, body: { points: 0, note: null } });
    expect(markRequest("", "ignored")).toEqual({ ok: true, body: { points: null, note: null } });
    expect(markRequest("-3", "")).toMatchObject({ ok: false });
    expect(markRequest("2.5", "")).toMatchObject({ ok: false });
    expect(markRequest("100001", "")).toMatchObject({ ok: false });
    expect(markRequest("5", "x".repeat(301))).toMatchObject({ ok: false });
  });

  it("says what an answer earned", () => {
    expect(earnedLine({ correct: true, earned: 600 })).toBe("Right, 600 points");
    expect(earnedLine({ correct: false, earned: 0 })).toBe("Not right, 0 points");
    expect(earnedLine({ correct: null, earned: 0 })).toBe("Not answered");
  });
});
