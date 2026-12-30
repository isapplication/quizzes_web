import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gameBackground, parseGameSkin, parseSkin, SKINS } from "../../lib/gameSkin";

describe("game skins", () => {
  it("knows four skins", () => {
    expect(SKINS.map((s) => s.value)).toEqual(["SUNRISE", "OCEAN", "FOREST", "TWILIGHT"]);
  });
  it("keeps a known skin and drops anything else", () => {
    expect(parseSkin("OCEAN")).toBe("OCEAN");
    expect(parseSkin("ocean")).toBeNull();
    expect(parseSkin(null)).toBeNull();
    expect(parseSkin("<script>")).toBeNull();
    expect(parseSkin(3)).toBeNull();
  });
});

describe("a quiz's own theme as a game's skin", () => {
  const theme = { wall: "#1a237e", glow: "#6a1b9a" };

  it("needs two whole colours, and lets nothing else reach a style", () => {
    expect(parseGameSkin({ skin: "QUIZ", ...theme })).toEqual(theme);
    expect(parseGameSkin({ skin: "OCEAN", wall: null, glow: null })).toBe("OCEAN");
    expect(parseGameSkin({ skin: null })).toBeNull();
    for (const wrong of [null, undefined, "", "red", "#1a237", "#1a237e;x:url(y)"]) {
      expect(parseGameSkin({ skin: "QUIZ", wall: wrong, glow: theme.glow })).toBeNull();
    }
  });

  // Who wins (quiz-looks-plan.md, section 4), picture by picture.
  it("puts the quiz's picture, and never the school's, behind the class screen", () => {
    expect(gameBackground(theme, "/school.jpg", "/quiz.jpg")).toBe("/quiz.jpg");
    expect(gameBackground(theme, "/school.jpg", null)).toBeNull();
    expect(gameBackground("OCEAN", "/school.jpg", null)).toBe("/school.jpg");
    expect(gameBackground(null, "/school.jpg", null)).toBe("/school.jpg");
  });

  it("gives a phone no picture in a quiz's theme, and none before the skin is known", () => {
    expect(gameBackground(theme, "/school.jpg")).toBeNull();
    expect(gameBackground(undefined, "/school.jpg")).toBeNull();
    expect(gameBackground(null, undefined)).toBeNull();
  });
});

describe("the live game's screens", () => {
  const source = (file: string) => readFileSync(`src/components/${file}.tsx`, "utf8");
  it("ask gameBackground for the picture, and only the class screen offers it the quiz's", () => {
    expect(source("live/HostScreen")).toContain("background={gameBackground(skin, shown.backgroundUrl, game?.quizBackgroundUrl)}");
    expect(source("PlayerGame")).toContain("background={gameBackground(skin, brand?.backgroundUrl)}");
    expect(source("PlayerGame")).not.toContain("quizBackgroundUrl");
  });
  it("never show a theme in the story reader", () => {
    expect(source("StoryReader")).not.toMatch(/GameLook|theme\/quiz-theme|gameSkin/);
  });
});
