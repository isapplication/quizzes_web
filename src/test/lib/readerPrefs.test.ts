import { describe, expect, it } from "vitest";
import { attributes, DEFAULT_PREFS, isDefault, parsePrefs } from "../../lib/readerPrefs";

describe("immersive reader preferences", () => {
  it("falls back to the default for nothing, rubbish or wrong values", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{"size":"HUGE","spacing":"yes","plainFont":1}')).toEqual(DEFAULT_PREFS);
  });
  it("reads what was kept", () => {
    expect(parsePrefs('{"size":"LARGE","spacing":true,"plainFont":true}')).toEqual({ size: "LARGE", spacing: true, plainFont: true });
  });
  it("knows when nothing is changed", () => {
    expect(isDefault(DEFAULT_PREFS)).toBe(true);
    expect(isDefault({ ...DEFAULT_PREFS, spacing: true })).toBe(false);
  });
  it("sets an attribute only for what is on", () => {
    expect(attributes(DEFAULT_PREFS)).toEqual({ "data-reader-size": null, "data-reader-space": null, "data-reader-font": null });
    expect(attributes({ size: "XLARGE", spacing: true, plainFont: true })).toEqual({
      "data-reader-size": "xlarge", "data-reader-space": "on", "data-reader-font": "plain",
    });
  });
});
