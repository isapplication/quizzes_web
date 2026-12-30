import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { digitOf } from "../../lib/numberKeys";

const press = (key: string, extra: Record<string, unknown> = {}) =>
  ({ key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, defaultPrevented: false, target: { tagName: "BODY" }, ...extra }) as unknown as Parameters<typeof digitOf>[0];

describe("digitOf: which key presses belong to the game (Part item A1)", () => {
  let openDialog: object | null = null;
  beforeEach(() => {
    openDialog = null;
    vi.stubGlobal("document", { querySelector: (selector: string) => (selector === "dialog[open]" ? openDialog : null) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("leaves the question alone while a dialog covers it", () => {
    openDialog = {};
    expect(digitOf(press("1"))).toBeNull();
    openDialog = null;
    expect(digitOf(press("1"))).toBe(1);
  });
  it("reads a plain digit", () => {
    expect(digitOf(press("1"))).toBe(1);
    expect(digitOf(press("0"))).toBe(0);
  });
  it("ignores everything that is not a digit", () => {
    expect(digitOf(press("a"))).toBeNull();
    expect(digitOf(press("Enter"))).toBeNull();
    expect(digitOf(press("12"))).toBeNull();
  });
  it("leaves shortcuts, repeats and handled keys alone", () => {
    expect(digitOf(press("2", { ctrlKey: true }))).toBeNull();
    expect(digitOf(press("2", { metaKey: true }))).toBeNull();
    expect(digitOf(press("2", { altKey: true }))).toBeNull();
    expect(digitOf(press("2", { repeat: true }))).toBeNull();
    expect(digitOf(press("2", { defaultPrevented: true }))).toBeNull();
  });
  it("never takes over typing in a field", () => {
    expect(digitOf(press("3", { target: { tagName: "INPUT" } }))).toBeNull();
    expect(digitOf(press("3", { target: { tagName: "TEXTAREA" } }))).toBeNull();
    expect(digitOf(press("3", { target: { tagName: "SELECT" } }))).toBeNull();
    expect(digitOf(press("3", { target: { tagName: "DIV", isContentEditable: true } }))).toBeNull();
    expect(digitOf(press("3", { target: { tagName: "BUTTON" } }))).toBe(3);
  });
});
