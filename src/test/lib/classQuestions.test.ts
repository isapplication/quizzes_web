import { describe, expect, it } from "vitest";
import { hostQaOf, playerQaOf, qaVisible, votesText } from "../../lib/classQuestions";

describe("class questions", () => {
  it("reads a player's lists, dropping anything malformed", () => {
    const qa = playerQaOf({ type: "qa", open: true, left: 4,
      questions: [{ id: "q2", text: "Do roots sleep?", votes: 2, answered: false, voted: true, mine: false }, null, "x"],
      waiting: [{ id: "q3", text: "Mine" }] });
    expect(qa).toEqual({ open: true, left: 4, waiting: [{ id: "q3", text: "Mine" }],
      questions: [{ id: "q2", text: "Do roots sleep?", votes: 2, answered: false, voted: true, mine: false }] });
  });

  it("reads the host's lists without names", () => {
    const qa = hostQaOf({ open: false, waiting: [{ id: "q1", text: "Why?" }], shown: [] });
    expect(qa).toEqual({ open: false, waiting: [{ id: "q1", text: "Why?" }], shown: [] });
  });

  it("shows the Questions button while open or once there is something to see", () => {
    expect(qaVisible(null)).toBe(false);
    expect(qaVisible({ open: false, questions: [], waiting: [], left: 5 })).toBe(false);
    expect(qaVisible({ open: true, questions: [], waiting: [], left: 5 })).toBe(true);
    expect(qaVisible({ open: false, questions: [{ id: "q1", text: "a", votes: 0, answered: true, voted: false, mine: false }], waiting: [], left: 5 })).toBe(true);
  });

  it("counts votes in words", () => {
    expect(votesText(1)).toBe("1 vote");
    expect(votesText(0)).toBe("0 votes");
  });
});
