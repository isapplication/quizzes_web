import { describe, expect, it } from "vitest";
import { dueDays, endOfDay, lastAnsweredText, lineKey, revisionAddress, type RevisionTopic, sendProblem, whoText, withSent } from "@/lib/revision";

describe("ready for revision", () => {
  it("names the one student of one-to-one teaching, and counts the others", () => {
    expect(whoText({ students: 1, studentName: "Amelia Stone" })).toBe("Amelia Stone");
    expect(whoText({ students: 1, studentName: null })).toBe("1 student");
    expect(whoText({ students: 6, studentName: null })).toBe("6 students");
  });

  it("offers tomorrow and the next Monday, once when they are the same day", () => {
    expect(dueDays(new Date(2027, 0, 1))).toEqual({ tomorrow: "2027-01-02", monday: "2027-01-04" });   // a Friday
    expect(dueDays(new Date(2027, 0, 3))).toEqual({ tomorrow: "2027-01-04", monday: null });           // a Sunday
    expect(dueDays(new Date(2027, 0, 4))).toEqual({ tomorrow: "2027-01-05", monday: "2027-01-11" });   // a Monday
    expect(dueDays(new Date(2026, 11, 31)).tomorrow).toBe("2027-01-01");
  });

  it("says what stops the teacher from sending", () => {
    const now = new Date(2027, 0, 1, 18, 0);
    expect(sendProblem(0, "2027-01-02", now)).toBe("Tick at least one question to send.");
    expect(sendProblem(3, "", now)).toBe("Choose the day it is due.");
    expect(sendProblem(3, "2026-12-31", now)).toBe("That day has passed. Choose today or later.");
    expect(sendProblem(3, "2027-01-01", now)).toBeNull();
    expect(endOfDay("2027-01-01").getHours()).toBe(23);
  });

  it("says where the questions were last answered", () => {
    const lastAnsweredAt = new Date(2026, 11, 29, 10).toISOString();
    expect(lastAnsweredText({ lastSource: "GAME", lastAnsweredAt })).toMatch(/^Live game, .*29/);
    expect(lastAnsweredText({ lastSource: "ASSIGNMENT", lastAnsweredAt })).toMatch(/^Homework, .*29/);
    expect(lastAnsweredText({ lastSource: null, lastAnsweredAt: null })).toBeNull();
  });

  it("keeps a sent revision and the students who still need the topic on lines of their own", () => {
    const ready: RevisionTopic = { classCode: "T45", className: "Maria's students", topic: "q1", title: "Fractions", students: 2, studentName: null,
      percentRight: 20, lastSource: "GAME", lastAnsweredAt: new Date(2026, 11, 29).toISOString(), sent: null };
    const now = { assignmentId: "a1", students: 1, dueAt: null, already: false };
    const [sent, ...others] = withSent([ready], ready, now);
    expect(others).toEqual([]);
    expect(sent).toMatchObject({ students: 1, sent: { assignmentId: "a1", students: 1, done: 0 } });
    expect(lineKey(sent)).not.toBe(lineKey(ready));
    // The same revision given back by a second press is still one line.
    expect(withSent([sent, ready], ready, { ...now, already: true })).toHaveLength(1);
  });

  it("keeps a class code with a slash or a space in its place", () => {
    expect(revisionAddress({ classCode: "B 12/3", topic: "q1" })).toBe("/api/v1/reports/classes/B%2012%2F3/revision/q1");
  });
});
