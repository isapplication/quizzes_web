import { describe, expect, it } from "vitest";
import { dueSoonText, fromLocalInput, goalText, handInText, nextPlace, opensText, reviewRows, rightText, scheduleText, toLocalInput, whenText } from "../../lib/assignments";

describe("rightText: how an attempt went, in words", () => {
  it("counts only scored questions as right", () => {
    expect(rightText({ correct: 5, scored: 5, cards: 0, cardsKnown: 0 })).toBe("5 of 5 right");
  });

  it("counts flashcards as known, never as right", () => {
    expect(rightText({ correct: 0, scored: 0, cards: 8, cardsKnown: 6 })).toBe("knew 6 of 8 cards");
    expect(rightText({ correct: 1, scored: 1, cards: 2, cardsKnown: 1 })).toBe("1 of 1 right · knew 1 of 2 cards");
  });

  it("says nothing rather than 0 of 0 when only polls or slides were asked", () => {
    expect(rightText({ correct: 0, scored: 0, cards: 0, cardsKnown: 0 })).toBeNull();
  });

  it("reads an older server's answer, which has no scored count", () => {
    expect(rightText({ correct: 3, questions: 4 })).toBe("3 of 4 right");
  });
});

describe("goalText: an assignment's goals in words", () => {
  it("says nothing for a plain assignment, one attempt and no goals", () => {
    expect(goalText({})).toBeNull();
    expect(goalText({ targetCorrect: null, targetAccuracy: null, maxAttempts: 1 })).toBeNull();
  });

  it("names each goal that is set", () => {
    expect(goalText({ targetCorrect: 5 })).toBe("Done after 5 right");
    expect(goalText({ targetAccuracy: 80 })).toBe("80% accuracy goal");
    expect(goalText({ maxAttempts: 2 })).toBe("2 attempts each");
  });

  it("joins them in the order a teacher set them", () => {
    expect(goalText({ targetCorrect: 5, targetAccuracy: 80, maxAttempts: 3 }))
      .toBe("Done after 5 right · 80% accuracy goal · 3 attempts each");
  });
});

describe("dueSoonText: the notice on a student's home page", () => {
  const now = new Date(2026, 10, 9, 10, 0, 0);
  const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();

  it("says nothing unless the server says it is due soon", () => {
    expect(dueSoonText({ dueAt: at(30), dueSoon: false, status: "NOT_STARTED" }, now)).toBeNull();
    expect(dueSoonText({ dueAt: at(2), status: "NOT_STARTED" }, now)).toBeNull();
    expect(dueSoonText({ dueAt: null, dueSoon: true, status: "NOT_STARTED" }, now)).toBeNull();
  });

  it("says Due today when the due time falls on today, else Due tomorrow", () => {
    expect(dueSoonText({ dueAt: at(2), dueSoon: true, status: "NOT_STARTED" }, now)).toBe("Due today");
    expect(dueSoonText({ dueAt: at(23), dueSoon: true, status: "IN_PROGRESS" }, now)).toBe("Due tomorrow");
  });

  it("says nothing once the assignment is done", () => {
    expect(dueSoonText({ dueAt: at(2), dueSoon: true, status: "DONE" }, now)).toBeNull();
  });
});

describe("the schedule in words (gap 2)", () => {
  const now = new Date("2026-12-09T10:00:00Z");
  const later = "2026-12-10T10:00:00Z";
  const earlier = "2026-12-08T10:00:00Z";

  it("says when it opens only while that is ahead", () => {
    expect(opensText(later, now)).toBe("Opens " + whenText(later));
    expect(opensText(earlier, now)).toBeNull();
    expect(opensText(undefined, now)).toBeNull();
  });

  it("gives the teacher the open time, the due time and late work", () => {
    expect(scheduleText({ dueAt: null, closedAt: null, opensAt: earlier }, now)).toBe("No due date");
    expect(scheduleText({ dueAt: later, closedAt: null, opensAt: earlier, allowLate: true }, now))
      .toBe("Due " + whenText(later) + " · late work accepted");
    expect(scheduleText({ dueAt: "2026-12-12T10:00:00Z", closedAt: null, opensAt: later }, now))
      .toBe("Opens " + whenText(later) + " · Due " + whenText("2026-12-12T10:00:00Z"));
    expect(scheduleText({ dueAt: earlier, closedAt: null, opensAt: earlier, allowLate: true, late: true }, now))
      .toBe("Past due, taking late work");
    expect(scheduleText({ dueAt: later, closedAt: earlier, opensAt: earlier }, now)).toBe("Closed");
  });

  it("turns an instant into a picker value and back in the viewer's own time", () => {
    expect(toLocalInput(null)).toBe("");
    const value = toLocalInput("2026-12-09T15:30:00Z");
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(fromLocalInput(value)).toBe("2026-12-09T15:30:00.000Z");
    expect(fromLocalInput("")).toBeNull();
  });
});

describe("hand in at the end (gap 4)", () => {
  it("lists every question, saved or skipped", () => {
    expect(reviewRows(4, [2, 0])).toEqual([
      { index: 0, saved: true }, { index: 1, saved: false }, { index: 2, saved: true }, { index: 3, saved: false },
    ]);
    expect(reviewRows(2, undefined)).toEqual([{ index: 0, saved: false }, { index: 1, saved: false }]);
  });

  it("says how many are skipped before handing in", () => {
    expect(handInText(8, [0, 1, 2, 3, 4, 5, 6, 7])).toBe("All 8 answered. You can still change any of them before you hand in.");
    expect(handInText(8, [0, 1, 2, 3, 4, 5, 6])).toBe("1 of 8 skipped: it counts as wrong if you hand in now.");
    expect(handInText(8, [0, 3])).toBe("6 of 8 skipped: they count as wrong if you hand in now.");
    expect(handInText(3, [])).toBe("3 of 3 skipped: they count as wrong if you hand in now.");
  });

  it("goes on to the next question, then to the review screen after the last", () => {
    expect(nextPlace(0, 3)).toBe(1);
    expect(nextPlace(2, 3)).toBeNull();
  });
});
