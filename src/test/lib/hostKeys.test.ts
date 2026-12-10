import { describe, expect, it } from "vitest";
import { isNextKey } from "../../lib/hostKeys";

const press = (key: string, extra: Record<string, unknown> = {}, target: unknown = { tagName: "BODY" }) =>
  isNextKey({ key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, defaultPrevented: false,
    target: target as EventTarget, ...extra });

describe("host next key (gap 57)", () => {
  it("takes N and the right arrow", () => {
    expect(press("n")).toBe(true);
    expect(press("N", { shiftKey: true })).toBe(true);
    expect(press("ArrowRight")).toBe(true);
  });
  it("leaves every other key alone", () => {
    expect(press("a")).toBe(false);
    expect(press("Enter")).toBe(false);
    expect(press("ArrowLeft")).toBe(false);
  });
  it("never takes a key meant for a field, a modifier shortcut, a repeat, or a control that uses arrows", () => {
    expect(press("n", {}, { tagName: "INPUT" })).toBe(false);
    expect(press("n", {}, { tagName: "TEXTAREA" })).toBe(false);
    expect(press("n", {}, { isContentEditable: true })).toBe(false);
    expect(press("n", { ctrlKey: true })).toBe(false);
    expect(press("n", { metaKey: true })).toBe(false);
    expect(press("n", { repeat: true })).toBe(false);
    expect(press("n", { defaultPrevented: true })).toBe(false);
    expect(press("ArrowRight", {}, { tagName: "DIV", getAttribute: () => "slider" })).toBe(false);
    expect(press("ArrowRight", {}, { tagName: "DIV", getAttribute: () => null })).toBe(true);
  });
});
