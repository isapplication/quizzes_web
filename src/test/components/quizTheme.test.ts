import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// The fonts are bundled by Next, not by the tests.
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return { Andika: font, Fredoka: font, Inter: font, Lexend: font, Space_Grotesk: font };
});

import { GameLook } from "@/components/live/GameLook";
import { ThemePreview } from "@/components/QuizThemeForm";
import type { GameSkin } from "@/lib/gameSkin";

const THEME = { wall: "#1a237e", glow: "#6a1b9a" };
const look = (skin: GameSkin | null, more: { background?: string; quiet?: boolean; kind?: "host" | "player" } = {}) =>
  renderToStaticMarkup(createElement(GameLook, { grade: 7, kind: more.kind ?? "host", skin, background: more.background, quiet: more.quiet, scene: false, children: null }));

describe("a live game screen in a quiz's own theme", () => {
  it("takes its wall and glow from the theme, whatever the grade or the season says", () => {
    const screen = look(THEME);
    expect(screen).toContain('data-skin="QUIZ"');
    expect(screen).toContain("--g1:#6a1b9a;--g2:#1a237e");
    expect(screen).toContain('data-grade="7"');
  });

  it("draws the picture under the dark layer, and none in Quiet mode", () => {
    expect(look(THEME, { background: "/p.jpg" })).toMatch(/has-background.*--gl-background:url\(&quot;\/p\.jpg&quot;\).*gl-school-background/);
    const quiet = look(THEME, { background: "/p.jpg", quiet: true });
    expect(quiet).not.toContain("p.jpg");
    expect(quiet).toContain("--g2:#1a237e");
  });

  it("leaves a ready skin and no skin as they were", () => {
    expect(look("OCEAN")).toContain('data-skin="OCEAN"');
    expect(look("OCEAN")).not.toContain("--g1");
    expect(look(null)).not.toMatch(/data-skin|style=/);
  });
});

describe("the preview in the quiz editor", () => {
  it("draws the picture on the class screen only", () => {
    const preview = renderToStaticMarkup(createElement(ThemePreview, { title: "Space", grade: 7, colours: THEME, background: "/p.jpg" }));
    const [classScreen, phone] = preview.split("<figure>").slice(1);
    expect(classScreen).toContain("p.jpg");
    expect(phone).toContain("gl-player");
    expect(phone).toContain("--g2:#1a237e");
    expect(phone).not.toContain("p.jpg");
  });
});
