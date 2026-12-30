import { readdirSync, readFileSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/teacher/studio", useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));

import { OnPublicPage, StageHead } from "@/components/ui/PublicStage";
import { PageHeader, StatusCard } from "@/components/ui/States";
import { pageCharacter, pageIcon } from "@/lib/pageArt";

const html = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);
const css = (file: string) => readFileSync(`src/theme/${file}.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every address under a folder of src/app that has a page, with "x" for a changing part. */
function addresses(dir: string): string[] {
  return readdirSync(`src/app/${dir}`).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(`src/app/${path}`).isDirectory()) return addresses(path);
    return name === "page.tsx" ? [`/${dir}`.replace(/\[[^\]]+\]/g, "x")] : [];
  });
}

describe("buttons that pick one of a few", () => {
  it("mark the chosen one with a tick and an edge, not by shade alone", () => {
    expect(css("solid")).toMatch(/\.btn\[role="radio"\]\[aria-checked="true"\] \{[^}]*border: 2px solid/);
    expect(css("solid")).toMatch(/\.btn\[role="radio"\]\[aria-checked="true"\]::before \{[^}]*content: "✓"/);
  });
});

describe("the live game's top bar", () => {
  it("keeps every button at least 44px, for touch boards and phones", () => {
    expect(css("game-looks")).toMatch(/\.gl-bar \.gl-quiet \{[^}]*min-height: 44px;[^}]*min-width: 44px;/);
  });
});

describe("page headings", () => {
  it("has an object for every teacher, school admin and platform page that shows a heading", () => {
    const own = /^\/teacher\/host\/|^\/platform\/sign-in$/; // the live game's classroom screen, and a public page
    const moved = "/admin/combat-games"; // only sends people on to /admin/consent-games
    const missing = ["teacher", "admin", "platform"].flatMap(addresses).filter((a) => !own.test(a) && a !== moved && !pageIcon(a));
    expect(missing).toEqual([]);
  });

  it("gives a student page a character, the fox when the page has none of its own", () => {
    expect([pageCharacter("/choices"), pageCharacter("/somewhere")]).toEqual([4, 2]);
  });

  it("keeps the picture away from screen readers and the title in the one h1", () => {
    const page = html(createElement(PageHeader, { title: "AI Studio", description: "Write a quiz." }));
    expect(page.split("<h1>").length - 1).toBe(1);
    expect(page).toContain('<div class="page-art" aria-hidden="true">');
  });

  it("stands a public page's form under a stage, and a message under one only on a public page", () => {
    expect(html(createElement(StageHead, { title: "Sign in", titleId: "t" }))).toContain('<h1 id="t">Sign in</h1>');
    const message = createElement(StatusCard, { tone: "success", title: "Done" });
    expect(html(message)).not.toContain("pub-stage");
    expect(html(createElement(OnPublicPage.Provider, { value: true }, message))).toContain('class="pub-stage is-status" aria-hidden="true"');
  });
});

describe("the solid look's styles", () => {
  it.each(["toys", "solid", "live-solid", "looks", "scene"])("%s mixes every colour from the school's own", (file) => {
    const raw = css(file).split("\n").filter((l) => /#[0-9a-f]{3,8}\b|\brgb\(|\bhsl\(/i.test(l) && !/--j-(light|dark):|flood-color|lighting-color|mask-image|url\(#/.test(l));
    expect(raw).toEqual([]);
  });

  it.each(["solid", "live-solid"])("%s keeps edges in forced colours, where shadows are gone", (file) => {
    expect(css(file)).toMatch(/@media \(forced-colors: active\) \{[\s\S]*border: 1px solid CanvasText/);
  });

  it("keeps the dark wall behind a season's tint on the top bars, whose words are light", () => {
    const tint = css("seasonal").match(/\.plain-bar \{[^}]*\}/)?.[0] ?? "";
    expect(tint).toMatch(/background-image: linear-gradient\([\s\S]*\), var\(--wall\);/);
    expect(css("solid")).toContain("--wall: linear-gradient(");
  });

  it("writes a grade 6 to 8 game's big lines in the wall's ink, and light on a school's own dark-layered picture", () => {
    // Six light themes write these lines dark, since gold cannot be read on a light wall. The school's picture is always dark.
    const lines = css("looks").match(/\.gl\[data-band="m68"\] :is\(\.gl-title, \.sky-outcome, \.brawl-outcome\) \{ color: var\((--[\w-]+)\); \}/);
    const ink = lines?.[1];
    expect(ink).toBeTruthy();
    const onPicture = css("looks").match(/html\[data-dressed\] \.gl\.has-background\[data-band\] \{([^}]*)\}/)?.[1] ?? "";
    expect(onPicture).toContain(`${ink}: var(--j-light);`);
    const onWall = css("live-solid").match(/\.gl\[data-band\] \{([^}]*)\}/)?.[1] ?? "";
    expect(onWall).toContain(`${ink}: var(--wall-ink);`);
  });

  it("turns the stage's light words dark again on the live game's paper", () => {
    const live = css("live-solid");
    expect(live).toMatch(/\.gl\[data-band\] \{\s*--stage-ink: var\(--wall-ink\)/);
    expect(live).toMatch(/\.gl-card, \.gl-chip[\s\S]*?\{\s*--stage-ink: var\(--card-ink\)/);
  });
});
