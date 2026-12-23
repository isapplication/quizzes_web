import { describe, expect, it } from "vitest";
import { SEASON_VARS, THEME_CHOICES, THEMES, themeOf, TURN_CHOICES } from "../../theme/themes";

describe("the seasonal theme registry", () => {
  it("has nine themes that can take turns and two seasons, each with a label, a line about it and a decoration", () => {
    // The same names, in the same order, as the API's SiteTheme.LOOKS.
    expect(TURN_CHOICES.map((t) => t.id)).toEqual(["product", "paper", "blocks", "glass", "bold", "arcade", "clay", "space", "sketch"]);
    expect(Object.keys(THEMES)).toHaveLength(11);
    for (const t of Object.values(THEMES)) {
      expect(t.label.length).toBeGreaterThan(0);
      expect(t.about.length).toBeGreaterThan(0);
      expect(["none", "snow", "spooky"]).toContain(t.decoration);
    }
  });

  it("gives Product no CSS variables and no decoration, so it looks unchanged", () => {
    expect(THEMES.product.vars).toEqual({});
    expect(THEMES.product.decoration).toBe("none");
  });

  it("gives Christmas and Halloween their own, non-overlapping accent colours", () => {
    expect(THEMES.christmas.decoration).toBe("snow");
    expect(THEMES.halloween.decoration).toBe("spooky");
    expect(THEMES.christmas.vars["--season-1"]).not.toBe(THEMES.halloween.vars["--season-1"]);
  });

  it("reads a known id back as that theme", () => {
    expect(themeOf("christmas")).toBe(THEMES.christmas);
    expect(themeOf("halloween")).toBe(THEMES.halloween);
    expect(themeOf("product")).toBe(THEMES.product);
  });

  it("reads anything unknown, missing or not yet loaded as Product", () => {
    expect(themeOf(null)).toBe(THEMES.product);
    expect(themeOf(undefined)).toBe(THEMES.product);
    expect(themeOf("")).toBe(THEMES.product);
    expect(themeOf("CHRISTMAS")).toBe(THEMES.product); // the API already lowercases; an unlowercased value is unknown
    expect(themeOf("festive")).toBe(THEMES.product);
  });

  it("lists every variable name any theme sets, so switching themes always clears the last one's", () => {
    expect(SEASON_VARS).toEqual(expect.arrayContaining(["--season-1", "--season-2", "--season-glow", "--season-soft"]));
    expect(SEASON_VARS.length).toBe(new Set(SEASON_VARS).size); // no duplicates
  });

  it("offers the console's picker with Product first", () => {
    expect(THEME_CHOICES[0]).toBe(THEMES.product);
    expect(THEME_CHOICES.slice(-2)).toEqual([THEMES.christmas, THEMES.halloween]);
  });
});
