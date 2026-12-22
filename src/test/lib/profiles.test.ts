import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { metadata } from "../../app/profile/layout";
import { ProfileCard } from "../../components/ProfileCard";
import { consentCategory } from "../../lib/consentGames";
import { FEATURE_HELP } from "../../lib/howToPlay";
import { LOCALES, translate } from "../../lib/i18n";
import { type Profile, STATE_TEXT, taglineKey, TAGLINES } from "../../lib/profiles";
import { middleware } from "../../middleware";

// Student profiles (consent-gated-games-items-6-8-plan.md, item 8).
const layla: Profile = {
  name: "Layla A.", character: 7, item: "STAR_BADGE", earnedItems: [{ key: "STAR_BADGE", name: "Star badge" }], streak: 3, tagline: "PUZZLES",
};
const card = (p: Profile, locale: "en" | "ar" = "en") =>
  renderToStaticMarkup(createElement(ProfileCard, { profile: p, t: (k, v) => translate(locale, k, v) }));

describe("a student's profile", () => {
  it("has words for every tagline in every language, and draws nothing for a code it does not know", () => {
    expect(TAGLINES.length).toBeGreaterThan(5);
    for (const code of TAGLINES) {
      const words = LOCALES.map((l) => translate(l.code, taglineKey(code)!));
      expect(new Set(words).size, code).toBe(LOCALES.length);
    }
    expect(taglineKey("call me on 555")).toBeNull();
    expect(taglineKey(null)).toBeNull();
    expect(card({ ...layla, tagline: "call me on 555" })).not.toContain("555");
  });

  it("shows the name, the worn item, the earned items, the streak and the tagline, and nothing else it is handed", () => {
    const html = card({ ...layla, email: "x@example.test", score: 987, photo: "APPROVED" } as Profile);
    for (const words of ["Layla A.", "Star badge", "Day streak: 3", "I love a good puzzle"]) expect(html).toContain(words);
    for (const never of ["x@example.test", "987", "APPROVED", "<img"]) expect(html).not.toContain(never);
    expect(card({ ...layla, streak: 0 })).not.toContain("streak");
    expect(card(layla, "ar")).toContain("أحب الألغاز");
  });

  it("draws and names a worn prize pack item, without calling it earned", () => {
    const html = card({ ...layla, item: "TELESCOPE:2" });
    expect(html).toContain("Wearing: Telescope, Sunset orange");
    expect(html.match(/class="chip"/g)).toHaveLength(1);
    expect(card({ ...layla, item: "NOPE:9" })).not.toContain("Wearing");
  });

  it("tells staff why classmates cannot see it, for every state", () => {
    expect(Object.keys(STATE_TEXT).sort()).toEqual(["GRADE", "HIDDEN", "NOT_SHARED", "NO_CONSENT", "SCHOOL_OFF", "VISIBLE"]);
  });

  it("is opened from the lists people already have", () => {
    expect(readFileSync("src/app/teacher/reports/roster/[classCode]/page.tsx", "utf8")).toContain('"/profile/" + s.userId');
    expect(readFileSync("src/app/teacher/reports/students/[userId]/page.tsx", "utf8")).toContain('"/profile/" + userId');
    expect(readFileSync("src/app/home/page.tsx", "utf8")).toContain("<ProfileShelf");
  });

  it("has help that says what is shown, who sees it and that staff can hide it", () => {
    const help = FEATURE_HELP.find((f) => f.category === "PROFILE")!;
    const all = [help.summary, ...help.points].join(" ");
    for (const words of ["streak", "earned", "anyone signed in at the school", "can hide a profile"]) expect(all).toContain(words);
    expect(consentCategory("PROFILE").about).toContain("streak");
  });
});

describe("a profile page is never public", () => {
  it("asks search engines not to index it", async () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    const rules = await nextConfig.headers!();
    for (const source of ["/profile", "/profile/:path*"]) {
      const headers = rules.filter((r) => r.source === source).flatMap((r) => r.headers);
      expect(headers, source).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
      expect(headers, source).toContainEqual({ key: "Cache-Control", value: "no-store" });
    }
  });

  it("is never kept by a browser or a proxy", () => {
    const at = (path: string) => middleware(new NextRequest("https://quiz.test" + path)).headers.get("Cache-Control");
    expect(at("/profile")).toBe("no-store");
    expect(at("/profile/7d3f6c2a-1b8e-4c55-9a51-2f0d4b8e6a01")).toBe("no-store");
    expect(at("/profiles-of-something-else")).toBeNull();
  });

  it("is in no sitemap", () => {
    // There is no sitemap today; if one is added, it must not name a profile.
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const at = join(dir, f);
        if (statSync(at).isDirectory()) walk(at);
        else if (/^sitemap/i.test(f)) files.push(at);
      }
    };
    for (const dir of ["src", "public"]) if (existsSync(dir)) walk(dir);
    for (const f of files.filter((x) => !x.includes("test"))) expect(readFileSync(f, "utf8"), f).not.toContain("/profile");
  });
});
