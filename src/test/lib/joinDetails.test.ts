import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  asksAnything, courseInput, detailsBody, EMPTY_DETAILS, filterQuery, gradeLabel, loadDetails, needsTyping,
  NO_FILTER, NOT_PROVIDED, showsGrade, storeDetails, type JoinPrompt,
} from "@/lib/joinDetails";

const prompt = (over: Partial<JoinPrompt> = {}, ask: Partial<JoinPrompt["ask"]> = {}): JoinPrompt => ({
  ask: { grade: true, course: true, keyLabel: "Roll number", ...ask },
  knownGrade: null,
  knownCourses: [],
  ...over,
});

describe("join details: what the page asks", () => {
  it("asks nothing when the teacher asked for nothing", () => {
    const none = prompt({}, { grade: false, course: false, keyLabel: null });
    expect(asksAnything(none)).toBe(false);
    expect(needsTyping(none)).toBe(false);
    expect(detailsBody(none, { grade: "7", course: "Maths", key: "1" })).toBeNull();
    expect(asksAnything(null)).toBe(false);
  });

  it("a guest is asked for everything the teacher asked for", () => {
    const p = prompt();
    expect(showsGrade(p)).toBe(true);
    expect(courseInput(p)).toBe("type");
    expect(needsTyping(p)).toBe(true);
  });

  it("never asks what the school already knows", () => {
    const known = prompt({ knownGrade: 7, knownCourses: ["Maths"] }, { keyLabel: null });
    expect(showsGrade(known)).toBe(false);
    expect(courseInput(known)).toBe("none");
    expect(needsTyping(known)).toBe(false);
  });

  it("a student with several courses picks one of their own", () => {
    expect(courseInput(prompt({ knownCourses: ["Maths", "Science"] }))).toBe("pick");
  });

  it("an extra key is always the student's to type", () => {
    const p = prompt({ knownGrade: 7, knownCourses: ["Maths"] });
    expect(needsTyping(p)).toBe(true);
  });
});

describe("join details: what is sent", () => {
  it("sends only what was filled in and was asked", () => {
    const p = prompt({ knownGrade: 7 });
    expect(detailsBody(p, { grade: "3", course: " Maths ", key: " R-7 " })).toEqual({ course: "Maths", key: "R-7" });
  });

  it("sends nothing when every box was left empty, and that never blocks a join", () => {
    expect(detailsBody(prompt(), EMPTY_DETAILS)).toBeNull();
    expect(detailsBody(prompt(), { grade: " ", course: "", key: "  " })).toBeNull();
  });

  it("does not send a course the student has no choice about", () => {
    const one = prompt({ knownCourses: ["Maths"] }, { grade: false, keyLabel: null });
    expect(detailsBody(one, { grade: "", course: "Physics", key: "" })).toBeNull();
  });
});

describe("join details: the report filters", () => {
  it("builds an encoded query only for the chosen filters", () => {
    expect(filterQuery(NO_FILTER)).toBe("");
    expect(filterQuery({ grade: "7", course: "", key: "" })).toBe("?grade=7");
    expect(filterQuery({ grade: "", course: "Maths & Art", key: NOT_PROVIDED })).toBe("?course=Maths%20%26%20Art&key=none");
    expect(filterQuery({ grade: "7", course: "الرياضيات", key: "A/1" })).toContain("course=%D8%A7");
  });

  it("names grades the way the report shows them", () => {
    expect(gradeLabel(0)).toBe("Kindergarten");
    expect(gradeLabel(7)).toBe("Grade 7");
    expect(gradeLabel(null)).toBe("–");
    expect(gradeLabel(undefined)).toBe("–");
  });
});

describe("join details: remembered on this device", () => {
  // These tests run in Node, which has no browser storage: a small in-memory one stands in.
  const memory = new Map<string, string>();
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stores and reloads what was typed, and starts empty when nothing is stored", () => {
    expect(loadDetails()).toEqual(EMPTY_DETAILS);
    storeDetails({ grade: "7", course: "Maths", key: "R-7" });
    expect(loadDetails()).toEqual({ grade: "7", course: "Maths", key: "R-7" });
  });

  it("ignores damaged storage", () => {
    localStorage.setItem("isquiz.joinDetails", "{not json");
    expect(loadDetails()).toEqual(EMPTY_DETAILS);
    localStorage.setItem("isquiz.joinDetails", JSON.stringify({ grade: 7, course: null }));
    expect(loadDetails()).toEqual(EMPTY_DETAILS);
  });

  it("starts empty when storage is blocked", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(loadDetails()).toEqual(EMPTY_DETAILS);
    expect(() => storeDetails({ grade: "7", course: "", key: "" })).not.toThrow();
  });
});
