import { describe, expect, it } from "vitest";
import { clockAlert, clockText, secondsLeft, timeLimitMinutes, timeLimitProblem, timeLimitText } from "../../lib/timeLimit";

describe("a test's time limit (Part run P2)", () => {
  it("counts the seconds left from the end time, never below zero", () => {
    const now = Date.parse("2026-12-11T10:00:00Z");
    expect(secondsLeft("2026-12-11T10:30:00Z", now)).toBe(1800);
    expect(secondsLeft("2026-12-11T10:00:00.400Z", now)).toBe(1);
    expect(secondsLeft("2026-12-11T09:59:00Z", now)).toBe(0);
    expect(secondsLeft(null, now)).toBeNull();
    expect(secondsLeft("not a time", now)).toBeNull();
  });

  it("shows minutes and seconds, and hours when there are any", () => {
    expect(clockText(245)).toBe("4:05");
    expect(clockText(0)).toBe("0:00");
    expect(clockText(3729)).toBe("1:02:09");
    expect(clockAlert(300)).toBe("Five minutes left.");
    expect(clockAlert(60)).toContain("One minute left");
    expect(clockAlert(299)).toBeNull();
  });

  it("takes 5 to 180 whole minutes, or none", () => {
    expect(timeLimitProblem("")).toBeNull();
    expect(timeLimitProblem("30")).toBeNull();
    expect(timeLimitProblem("4")).toContain("5 to 180");
    expect(timeLimitProblem("181")).toContain("5 to 180");
    expect(timeLimitProblem("12.5")).toContain("5 to 180");
    expect(timeLimitMinutes(" ")).toBeNull();
    expect(timeLimitMinutes("45")).toBe(45);
    expect(timeLimitText(45)).toBe("45 minutes");
    expect(timeLimitText(null)).toBe("No time limit");
  });
});
