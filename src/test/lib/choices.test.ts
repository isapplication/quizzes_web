import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChoiceList } from "../../components/ChoiceList";
import { type Choice, CHOICE_WORDS, type ChoiceState, STATE_WORDS } from "../../lib/choices";
import { CONSENT_CATEGORIES } from "../../lib/consentGames";
import { CHOICE_HELP } from "../../lib/howToPlay";
import { type Key, LOCALES, MESSAGES, translate } from "../../lib/i18n";

const list = (state: ChoiceState, busy = false) => renderToStaticMarkup(createElement(ChoiceList, {
  choices: [{ category: "COMBAT", state }] as Choice[], busy, t: (k: Key) => translate("en", k), onAnswer: () => undefined,
}));

describe("a student's own yes or no", () => {
  it("has words for every kind and every answer, in every language", () => {
    expect(Object.keys(CHOICE_WORDS).sort()).toEqual(CONSENT_CATEGORIES.map((c) => c.value).sort());
    const keys = [...Object.values(CHOICE_WORDS).flatMap((w) => [w.name, w.about]), ...Object.values(STATE_WORDS),
      "choicesIntro", "choiceTakeBackAsk", "choiceTakeBackNote"] as Key[];
    for (const l of LOCALES) {
      for (const k of keys) {
        expect(MESSAGES[l.code][k], l.code + " " + k).toBeTruthy();
        if (l.code !== "en") expect(MESSAGES[l.code][k], l.code + " " + k).not.toBe(MESSAGES.en[k]);
      }
      expect(MESSAGES[l.code].choiceTakeBackAsk).toContain("{name}");
    }
  });

  it("offers one button only to a student who may change the answer", () => {
    expect(list("CAN_SAY_YES")).toContain("Yes, I want this");
    expect(list("YES")).toContain("Take my yes back");
    for (const s of ["NEEDS_PARENT", "ASK_STAFF"] as const) expect(list(s), s).not.toContain("<button");
    expect(list("NEEDS_PARENT")).toContain("a parent says yes for your grade");
    expect(list("ASK_STAFF")).toContain("Ask your teacher");
  });

  it("says no by default, and that nobody is left out or told", () => {
    const intro = translate("en", "choicesIntro");
    expect(intro).toContain("If you do nothing, the answer is no");
    expect(intro).toContain("You still play every question, and your class is not told");
  });

  it("names the games each kind covers as the staff pages do", () => {
    for (const c of CONSENT_CATEGORIES.filter((x) => ["COMBAT", "TAKE", "DEDUCTION"].includes(x.value))) {
      for (const g of c.games) expect(translate("en", CHOICE_WORDS[c.value].about), g).toContain(g);
    }
  });

  it("asks before a yes is taken back, never before one is given", () => {
    expect(readFileSync("src/app/choices/page.tsx", "utf8")).toContain("if (!yes && !await confirm(");
  });

  it("is on the student's home page and in the teacher's help", () => {
    expect(readFileSync("src/app/home/page.tsx", "utf8")).toContain("<ChoicesCard t={t} />");
    expect(readFileSync("src/app/teacher/how-to-play/page.tsx", "utf8")).toContain("CHOICE_HELP");
    expect(CHOICE_HELP.points.join(" ")).toContain("only staff can put it back");
  });
});
