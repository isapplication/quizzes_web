import { describe, expect, it } from "vitest";
import { attributes, DEFAULT_PREFS, isDefault, parsePrefs, rulerHeight, rulerY } from "../../lib/readerPrefs";

describe("immersive reader preferences", () => {
  it("falls back to the default for nothing, rubbish or wrong values", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{"size":"HUGE","spacing":"yes","plainFont":1}')).toEqual(DEFAULT_PREFS);
  });
  it("reads what was kept", () => {
    expect(parsePrefs('{"size":"LARGE","spacing":true,"plainFont":true}')).toEqual({ size: "LARGE", spacing: true, plainFont: true, ruler: false });
  });
  it("knows when nothing is changed", () => {
    expect(isDefault(DEFAULT_PREFS)).toBe(true);
    expect(isDefault({ ...DEFAULT_PREFS, spacing: true })).toBe(false);
  });
  it("sets an attribute only for what is on", () => {
    expect(attributes(DEFAULT_PREFS)).toEqual({ "data-reader-size": null, "data-reader-space": null, "data-reader-font": null,
      "data-reader-ruler": null });
    expect(attributes({ size: "XLARGE", spacing: true, plainFont: true, ruler: false })).toEqual({
      "data-reader-size": "xlarge", "data-reader-space": "on", "data-reader-font": "plain", "data-reader-ruler": null,
    });
  });

  it("keeps the line focus ruler and places its band inside the window (Part run P6)", () => {
    expect(parsePrefs(JSON.stringify({ ruler: true })).ruler).toBe(true);
    expect(parsePrefs(JSON.stringify({ ruler: "yes" })).ruler).toBe(false);
    expect(attributes({ ...DEFAULT_PREFS, ruler: true })["data-reader-ruler"]).toBe("on");
    expect(isDefault({ ...DEFAULT_PREFS, ruler: true })).toBe(false);
    expect(rulerHeight("NORMAL")).toBe(64);
    expect(rulerHeight("XLARGE")).toBe(96);
    expect(rulerY(10, 800, 64)).toBe(32);
    expect(rulerY(790, 800, 64)).toBe(768);
    expect(rulerY(400, 800, 64)).toBe(400);
    expect(rulerY(5, 50, 64)).toBe(25);
  });
});
