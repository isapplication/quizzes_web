import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { itemPieces, ITEM_ART } from "@/lib/avatarItems";
import { CHARACTERS } from "@/lib/characters";
import { EXTRA_ART, extraArt } from "@/lib/classExtraArt";
import { type ClassExtra, extraLine, extraNews, extraOf, extraOfBuilding, freshExtras } from "@/lib/classExtras";
import { howItWorks, PLOTS, type Town } from "@/lib/classTown";
import { PRIZE_ITEMS } from "@/lib/prizeItems";
import { sayIn } from "@/lib/say";
import { words as STUDENT } from "@/lib/words/fr";

// AvatarItems.CLASS_EXTRAS in the platform: key, name and subject area. A change to either side fails here; change both.
const API_LIST = [
  ["STAR_SCARF", "Star-map scarf", "Science"], ["POCKET_WATCH", "Pocket watch", "Math"], ["QUILL", "Quill", "ELA"],
  ["LITTLE_ANTENNA", "Little antenna", "Computer Science & AI"], ["CURTAIN_CAPE", "Curtain cape", "Arts"],
  ["SHOP_APRON", "Shop apron", "Business & Finance"], ["LANTERN", "Lantern", "Social Studies"], ["WHISTLE", "Whistle", "Health & PE"],
  ["WOVEN_SASH", "Woven sash", "World Languages"], ["TOOL_BELT", "Tool belt", "Career & Technical"], ["TOWN_KEY", "Town key", "Other"],
];
const NOW = new Date("2026-12-30T10:00:00Z");
const extra = (key: string, earnedAt: string | null = "2026-12-29T10:00:00Z"): ClassExtra => {
  const [, name, area] = API_LIST.find(([k]) => k === key)!;
  return { key, name, area, earnedAt };
};
const avatar = (character: number, item: string | null) => renderToStaticMarkup(createElement(CharacterAvatar, { character, item }));

describe("the drawings of the extras", () => {
  it("has one for each of the API's extras, and shares no key with the other items", () => {
    expect(PLOTS.map(({ area }) => [extraOf(area).key, extraOf(area).name, area]).sort()).toEqual([...API_LIST].sort());
    expect(Object.keys(EXTRA_ART).sort()).toEqual(API_LIST.map(([key]) => key).sort());
    for (const key of Object.keys(EXTRA_ART)) {
      expect(ITEM_ART).not.toHaveProperty(key);
      expect(PRIZE_ITEMS.map((i) => i.code)).not.toContain(key);
      expect(itemPieces(key)).toEqual([]);
    }
    expect(extraArt("NOPE", "Cat")).toEqual({ behind: [], front: [], mirrored: false });
    expect(extraArt("constructor", "Cat").front).toEqual([]);
  });

  it("draws every extra on every character, each one different, in theme colours only", () => {
    for (const character of CHARACTERS.keys()) {
      const pictures = [null, ...Object.keys(EXTRA_ART)].map((key) => avatar(character, key));
      expect(new Set(pictures).size, CHARACTERS[character].name).toBe(12);
      for (const picture of pictures) expect(picture).not.toMatch(/NaN|undefined|#[0-9a-f]{3}|rgb/i);
    }
  });

  it("puts an extra on the side away from a face seen from the side", () => {
    expect(CHARACTERS.map((c) => c.name)).toEqual(expect.arrayContaining(["Whale", "Turtle", "Hedgehog"]));
    expect(["Whale", "Hedgehog", "Cat"].map((name) => extraArt("TOWN_KEY", name).mirrored)).toEqual([true, false, false]);
    expect(["Whale", "Hedgehog", "Cat"].map((name) => extraArt("QUILL", name).mirrored)).toEqual([false, true, false]);
  });
});

describe("the words about the extras", () => {
  it("says what earned an extra and what will, by grade", () => {
    const locked = extra("STAR_SCARF", null);
    expect([1, 5, 11].map((grade) => extraLine(locked, grade))).toEqual([
      "Build the observatory together.", "Your class earns this by building the observatory.", "Your class earns this in Science."]);
    expect([1, 5, 11].map((grade) => extraLine(extra("STAR_SCARF"), grade))).toEqual([
      "Your class built the observatory!", "Your class built the observatory.", "Earned by your class in Science."]);
  });

  it("tells of one new extra by name, and of several in one line", () => {
    expect(extraNews([extra("QUILL")], 5)).toBe("Your class finished the town library. You can all wear the quill.");
    expect(extraNews([extra("QUILL")], 1)).toBe("Your class built the town library! You can all wear the quill.");
    expect(extraNews([extra("QUILL"), extra("LANTERN")], 5)).toBe("Your class has new things to wear: quill and lantern.");
  });

  it("tells of an extra once, and not of one earned long ago", () => {
    const extras = [extra("QUILL"), extra("LANTERN", "2026-10-01T10:00:00Z"), extra("WHISTLE", null)];
    expect(freshExtras(extras, [], NOW).map((e) => e.key)).toEqual(["QUILL"]);
    expect(freshExtras(extras, ["QUILL"], NOW)).toEqual([]);
  });

  it("says what a building gives, and when a student who joined later gets it", () => {
    expect((["locked", "waiting", "earned"] as const).map((status) => extraOfBuilding("ELA", status))).toEqual([
      "When it is built, everyone in the class gets the quill.", "You get the quill after your class's next game or homework.", "Your class earned the quill."]);
  });

  it("is in how it works only while extras are switched on", () => {
    const town = (grade: number, extras?: boolean) => ({ grade, extras, buildings: [], stageFrom: [], placed: [], vote: null } as unknown as Town);
    for (const grade of [1, 5, 11]) {
      const added = howItWorks(town(grade, true)).filter((line) => !howItWorks(town(grade)).includes(line));
      expect(added.length).toBe(grade === 1 ? 1 : 2);
      for (const line of added) expect(Object.hasOwn(STUDENT, line), line).toBe(true);
    }
  });

  it.each(["fr", "zh", "pt", "es", "ar"] as const)("is said whole in %s", (code) => {
    const say = sayIn(code);
    for (const [key, name, area] of API_LIST) {
      expect(say.known(name), name).not.toBe(name);
      for (const grade of [1, 5, 11]) {
        for (const e of [extra(key), extra(key, null)]) expect(extraLine(e, grade, say)).not.toBe(extraLine(e, grade));
        const news = extraNews([extra(key)], grade, say);
        expect(news).toContain(say.known(name));
        expect(news).not.toMatch(/\{|Your class/);
      }
      expect(extraOfBuilding(area as (typeof PLOTS)[number]["area"], "earned", say)).toContain(say.known(name));
    }
  });
});
