import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChosenCharacter, JoinStage, PinBoxes, PinBoxesPicture } from "@/components/live/JoinStage";
import { Podium } from "@/components/ui/Toys";
import type { JoinLook } from "@/lib/me";

const stage = (props: Partial<Parameters<typeof JoinStage>[0]>) =>
  renderToStaticMarkup(createElement(JoinStage, { look: undefined, title: "Join a game", children: "form", ...props }));
const count = (html: string, part: string) => html.split(part).length - 1;

describe("the join page's two looks", () => {
  it.each<[JoinLook | null | undefined, string]>([
    ["SIDE_PANEL", "side"], ["CENTRE_STAGE", "centre"], [undefined, "side"], [null, "side"],
  ])("draws %s as %s", (look, shown) => {
    expect(stage({ look })).toContain(`data-look="${shown}"`);
  });

  it("is a page of its own, but the small picture in Brand settings adds no heading or landmark", () => {
    expect(stage({})).toMatch(/<h1[^>]*>Join a game<\/h1>/);
    expect(stage({})).toContain("<main");
    expect(stage({ thumb: true })).not.toMatch(/<h1|<main/);
  });

  it("keeps the school's own name on a page with no logo", () => {
    const brand = { owner: "school" as const, name: "Hill School", logoUrl: null, iconUrl: null, theme: {} };
    expect(stage({ brand })).toContain("Hill School");
  });
});

describe("the PIN keys", () => {
  const pin = (value: string) => renderToStaticMarkup(createElement(PinBoxes, { value, onChange: () => undefined, label: "Game PIN" }));

  it("is one labelled text box whatever is drawn", () => {
    const html = pin("48");
    expect(count(html, "<input")).toBe(1);
    expect(html).toContain('for="pin"');
    expect(html).toContain('inputMode="numeric"');
    expect([count(html, "j-key "), count(html, "is-full"), count(html, "is-next")]).toEqual([3, 2, 1]);
  });

  it("takes a PIN written with a space, and shows no next key once it is full", () => {
    const html = pin("482 915");
    expect(html).toContain('value="482915"');
    expect([count(html, "is-full"), count(html, "is-next")]).toEqual([6, 0]);
  });

  it("puts no text box in the picture", () => {
    expect(renderToStaticMarkup(createElement(PinBoxesPicture))).not.toContain("<input");
  });
});

describe("the characters", () => {
  it("hops one for each digit, and all cheer when the PIN is complete", () => {
    const html = (digits: number) => renderToStaticMarkup(createElement(Podium, { digits }));
    expect([0, 3, 6].map((n) => count(html(n), "is-up"))).toEqual([0, 3, 5]);
    expect([5, 6].map((n) => html(n).includes("data-ready"))).toEqual([false, true]);
  });

  it("shows who was picked, or a question mark, and leaves the words to the picker", () => {
    const me = (character: number | null) => renderToStaticMarkup(createElement(ChosenCharacter, { character, name: "Sam" }));
    expect(me(2)).toContain("<svg");
    expect(me(null)).toContain("?");
    expect(me(null)).toContain("No character picked.");
    expect(me(99)).toContain("?");
    expect(me(2)).toMatch(/^<div class="j-me" aria-hidden="true">/);
  });
});

it("mixes every colour from the school's own, and stops moving for reduced motion", () => {
  const css = readFileSync("src/theme/join-page.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const raw = css.split("\n").filter((l) => /#[0-9a-f]{3,8}\b/i.test(l) && !/^\s*--j-(light|dark):|flood-color|lighting-color|mask-image/.test(l));
  expect(raw).toEqual([]);
  expect(css.indexOf("animation:")).toBeGreaterThan(css.indexOf("prefers-reduced-motion: no-preference"));
});
