import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GamePrize, PrizeReward, PrizeShelf, WheelArt } from "@/components/Prizes";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { ITEM_ART } from "@/lib/avatarItems";
import { CHARACTERS } from "@/lib/characters";
import { FEATURE_HELP } from "@/lib/howToPlay";
import { type Key, LOCALES, translate } from "@/lib/i18n";
import { studentEn } from "@/lib/i18nStudent";
import { cannotWear, colourCodes, PRIZE_ITEMS, prizeLayers, prizeName } from "@/lib/prizeItems";
import { doneForToday, type Odds, type Prizes, segments, stopAngle, type WaitingPrize } from "@/lib/prizes";

const t = (key: Key, vars?: Record<string, string>) => translate("en", key, vars);
const START: Odds[] = [{ rarity: "COMMON", percent: 70 }, { rarity: "UNCOMMON", percent: 25 }, { rarity: "RARE", percent: 5 }];
const waiting = (id: string, wheel: boolean): WaitingPrize => ({ id, gameId: "g" + id, quizTitle: "Planets", wheel, earnedAt: "2026-01-01T00:00:00Z" });
const prizes = (over: Partial<Prizes> = {}): Prizes =>
  ({ odds: START, waiting: [waiting("1", true)], openedToday: 0, dailyLimit: 3, owned: [], total: 60, complete: false, ...over });
const shelf = (p: Prizes) => renderToStaticMarkup(createElement(PrizeShelf,
  { id: "x", prizes: p, current: p.waiting[0] ?? null, t, onOpened: () => undefined, onNext: () => undefined }));
const avatar = (character: number, item: string | null) =>
  renderToStaticMarkup(createElement(CharacterAvatar, { character, item, size: 36, className: "x" }));

describe("the prize wheel", () => {
  it("has a slice as big as each chance, and none for no chance", () => {
    expect(segments(START).map((s) => Math.round(s.to - s.from))).toEqual([252, 90, 18]);
    const two = segments([{ rarity: "COMMON", percent: 0 }, { rarity: "UNCOMMON", percent: 83 }, { rarity: "RARE", percent: 17 }]);
    expect(two.map((s) => s.rarity)).toEqual(["UNCOMMON", "RARE"]);
    expect(two[1].to).toBeCloseTo(360);
  });
  it("always stops in the middle of the slice the server drew: no near miss", () => {
    for (const odds of [START, [{ rarity: "UNCOMMON", percent: 83 }, { rarity: "RARE", percent: 17 }] as Odds[]]) {
      for (const s of segments(odds)) {
        const top = ((-stopAngle(odds, s.rarity) % 360) + 360) % 360;
        expect(top).toBeCloseTo((s.from + s.to) / 2);
      }
    }
  });
  it("draws a full wheel when only one rarity is left", () => {
    const html = renderToStaticMarkup(createElement(WheelArt, { odds: [{ rarity: "RARE", percent: 100 }], angle: 0, stopped: false }));
    expect(html).toContain("<circle");
    expect(html).toContain("★");
  });
  it("stands still on its slice once the prize is named", () => {
    const face = (stopped: boolean) => renderToStaticMarkup(createElement(WheelArt, { odds: START, angle: 90, stopped }));
    expect(face(true)).toContain("rotate:90deg;transition:none");
    expect(face(false)).not.toContain("transition");
    expect(readFileSync("src/components/Prizes.tsx", "utf8")).toContain('stopped={state === "shown"}');
  });
  it("turns only for people who have not asked for less motion", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/no-preference\) \{ \.prize-wheel-face \{ transition: rotate/);
    expect(css.match(/\.prize-wheel-face \{[^}]*transition/g)).toHaveLength(1);
    expect(readFileSync("src/components/Prizes.tsx", "utf8")).toContain("prefers-reduced-motion: reduce");
  });
  it("uses theme colours only", () => {
    const css = readFileSync("src/app/globals.css", "utf8").split("\n").filter((l) => l.startsWith(".prize"));
    expect(css.length).toBeGreaterThan(10);
    for (const l of css) expect(l).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl|oklch\(/i);
    expect(readFileSync("src/components/Prizes.tsx", "utf8")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("a waiting prize", () => {
  it("shows its chances in words before it is opened, as a wheel or a pack", () => {
    for (const wheel of [true, false]) {
      const html = renderToStaticMarkup(createElement(PrizeReward,
        { waiting: waiting("1", wheel), prizes: prizes(), t, onOpened: () => undefined }));
      for (const text of ["Common <strong>70%", "Uncommon <strong>25%", "Rare <strong>5%"]) expect(html).toContain(text);
      expect(html).toContain(wheel ? "Spin the wheel" : "Open the pack");
      expect(html.includes("prize-wheel")).toBe(wheel);
      expect(html).toContain("For finishing Planets");
      expect(html).not.toContain("You got");
    }
  });
  it("waits for tomorrow after three in a day, with no button to press", () => {
    const p = prizes({ openedToday: 3 });
    expect(doneForToday(p)).toBe(true);
    const html = shelf(p);
    expect(html).toContain("come back tomorrow");
    expect(html).not.toContain("<button");
  });
  it("says the whole set is owned in the agreed words, with nothing to open", () => {
    const html = shelf(prizes({ waiting: [], complete: true }));
    expect(html).toContain("You have every item in the prize set. Nothing more to open right now. New items will be added over time.");
    expect(html).not.toContain("<button");
  });
  it("says the same instead of an empty wheel if a prize still waits when the set is complete", () => {
    const none: Odds[] = START.map((o) => ({ ...o, percent: 0 }));
    for (const wheel of [true, false]) {
      const html = shelf(prizes({ waiting: [waiting("1", wheel)], odds: none, complete: true }));
      expect(html).toContain("You have every item in the prize set.");
      expect(html).not.toMatch(/<button|0%|prize-wheel|prize-pack|always holds/);
    }
  });
  it("shows nothing until the server says there is something: no hint for a student without a yes", () => {
    expect(renderToStaticMarkup(createElement(GamePrize, { gameId: "g", t }))).toBe("");
  });
});

describe("the prize items", () => {
  it("are the approved set: the same codes, rarities and colours as the Quiz API's", () => {
    const approved = JSON.parse(readFileSync("src/test/prize-catalogue.json", "utf8"));
    expect(PRIZE_ITEMS.map((i) => ({ code: i.code, rarity: i.rarity, colours: colourCodes(i) }))).toEqual(approved);
    expect(PRIZE_ITEMS).toHaveLength(20);
    for (const i of PRIZE_ITEMS) expect(ITEM_ART).not.toHaveProperty(i.code);
  });
  it("are 60 different drawings, plain, dotted and striped, and nothing for an unknown key", () => {
    const all = PRIZE_ITEMS.flatMap((i) => [1, 2, 3].map((n) => prizeLayers(i.code + ":" + n, "u", null)!));
    expect(new Set(all.map((l) => JSON.stringify(l))).size).toBe(60);
    all.forEach((l, i) => {
      expect(l.defs.includes("<circle"), String(i)).toBe(i % 3 === 1);
      expect(l.defs.includes("rotate(45)"), String(i)).toBe(i % 3 === 2);
      expect(l.behind + l.front).toContain("url(#ptu)");
    });
    for (const bad of [null, "", "NOPE:1", "BEANIE", "BEANIE:4", "BEANIE:0", "BEANIE:1:1", "constructor:1", "\"><script>:1"]) {
      expect(prizeLayers(bad, "u", null)).toBeNull();
      expect(avatar(0, bad)).toBe(avatar(0, null));
    }
  });
  it("leave every character and every earned item drawn exactly as before", () => {
    const all = CHARACTERS.flatMap((_, c) => [null, ...Object.keys(ITEM_ART)].map((item) => avatar(c, item)));
    expect(all).toHaveLength(168);
    // Taken from the renderer before pack items existed.
    expect(createHash("sha256").update(all.join("\n")).digest("hex")).toBe("57d29a4245c3547a2e861231572ae226362d453892ae21ac52109a5a4d542b5b");
  });
  it("put little wings behind the character and everything else in front", () => {
    const face = avatar(0, null).match(/<path[^>]*>/)![0];
    for (const i of PRIZE_ITEMS) {
      const html = avatar(0, i.code + ":2");
      const art = html.indexOf("url(#");
      expect(art, i.code).toBeGreaterThan(-1);
      expect(art < html.indexOf(face), i.code).toBe(i.code === "LITTLE_WINGS");
    }
  });
  it("sit glasses on each character's eyes, and leave them off the three drawn from the side", () => {
    const off = ["Whale", "Turtle", "Hedgehog"];
    CHARACTERS.forEach((c, n) => {
      for (const key of ["ROUND_GLASSES:1", "STAR_GLASSES:3"]) {
        expect(cannotWear(key, c.name), c.name).toBe(off.includes(c.name));
        if (off.includes(c.name)) expect(avatar(n, key)).toBe(avatar(n, null));
        else expect(avatar(n, key)).toContain("translate(-32 -34)");
      }
      expect(cannotWear("BEANIE:1", c.name)).toBe(false);
    });
    expect(avatar(0, "ROUND_GLASSES:1")).toContain("translate(32 33) scale(0.944)");
    expect(t("prizeNoGlasses", { character: "Whale" })).toContain("They are still yours");
    expect(readFileSync("src/components/MyAvatar.tsx", "utf8")).toContain("cannotWear(item, CHARACTERS[character].name) && t(\"prizeNoGlasses\"");
  });
  it("have a pattern id of their own in every picture on a page", () => {
    const page = renderToStaticMarkup(createElement("ol", null,
      ...Array.from({ length: 30 }, (_, i) => createElement(CharacterAvatar, { key: i, character: i % 24, item: "BEANIE:" + (1 + (i % 3)) }))));
    const ids = [...page.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(30);
    expect(new Set(ids).size).toBe(30);
    for (const id of ids) expect(page).toContain(`url(#${id})`);
  });
});

describe("the words", () => {
  it("never speak of money, trading or gifts, in the texts or the types", () => {
    for (const [key, text] of Object.entries(studentEn)) {
      if (key.startsWith("prize")) expect(text, key).not.toMatch(/\b(buy|price|cost|coin|pay|sell|trade|gift|win|lose|lucky|jackpot)\b/i);
    }
    expect(readFileSync("src/lib/prizes.ts", "utf8")).not.toMatch(/price|cost|coin|currency|payment|trade|gift/i);
  });
  it("name every item and colour in every language", () => {
    for (const l of LOCALES) {
      const tl = (key: Key, vars?: Record<string, string>) => translate(l.code, key, vars);
      const names = PRIZE_ITEMS.flatMap((i) => [1, 2, 3].map((colour) => prizeName({ code: i.code, colour }, tl)));
      expect(new Set(names).size, l.name).toBe(60);
      for (const n of names) expect(n).not.toMatch(/_|undefined/);
      if (l.code !== "en") expect(names).not.toContain("Telescope, Sky blue");
    }
    expect(prizeName({ code: "TELESCOPE", colour: 1 }, t)).toBe("Telescope, Sky blue");
  });
  it("explain the rules in the help", () => {
    const all = FEATURE_HELP[0].points.join(" ");
    for (const s of ["three a day", "chances are shown", "does not have yet", "wheel or a pack", "never told who got what"]) expect(all).toContain(s);
  });
});
