import { describe, expect, it } from "vitest";
import { SHAPE_NAMES } from "@/components/AnswerShape";
import { ackText } from "@/lib/hunt";
import { builtText, plantedText, waterLabel, worldLabel } from "@/lib/arcade";
import { handInText, tryText } from "@/lib/assignments";
import { STEP_THEMES } from "@/lib/build";
import { CHARACTERS } from "@/lib/characters";
import { CREW_HEADING, HINTS_HEADING, SHARE_HINT, SKIP, YOU_ARE } from "@/lib/crew";
import { keyText } from "@/lib/questionTypes";
import { BACK_ONLINE, offlineText } from "@/lib/online";
import { words as PHRASES } from "@/lib/words/fr";
import { SIZES } from "@/lib/readerPrefs";
import { sayIn } from "@/lib/say";
import { lastMoveText, PICK_PROMPT } from "@/lib/strike";

/** Words the screens look up by their English while the game runs: a missing one would quietly show English. */
describe("the words chosen while a game runs", () => {
  const words = [
    ...CHARACTERS.map((c) => c.name), ...SHAPE_NAMES, ...SIZES.map((s) => s.label),
    ...Object.values(STEP_THEMES).flatMap((t) => [...t.step, ...t.unit, t.done, t.picture]),
    CREW_HEADING, HINTS_HEADING, SHARE_HINT, SKIP, YOU_ARE, PICK_PROMPT,
    offlineText("game"), offlineText("assignment"), BACK_ONLINE,
  ];
  it.each(words)("has %s in every language", (word) => {
    expect(PHRASES).toHaveProperty([word]);
  });
});

describe("whole sentences in another language", () => {
  const fr = sayIn("fr");
  const zh = sayIn("zh");
  it("puts the numbers where the language wants them", () => {
    expect(handInText(8, [0, 1, 2, 3, 4, 5, 6], fr)).toBe("1 question sautée sur 8 : elle compte comme fausse si tu rends maintenant.");
    expect(tryText(2, zh)).toBe("第二次尝试");
    expect(lastMoveText({ kind: "STRIKE", reached: 3, fell: 2 } as never, fr)).toBe("Ton attaque a touché 3 murs, et 2 sont tombés.");
    expect(ackText({ accepted: true, kind: "DIG", gained: 12, auto: false } as never, fr)).toBe("Tu as trouvé 12 fossiles.");
  });
  it("names what was built, in each building game", () => {
    const items = [{ name: "Palm tree", built: true }] as never;
    expect(worldLabel({ built: 1, total: 8, items }, fr)).toBe("Ton oasis : 1 sur 8. Palmier");
    expect(plantedText("Palm tree", "OASIS", fr)).toBe("Nouveau dans ton oasis : Palmier !");
    expect(waterLabel(3, "OASIS", fr)).toBe("3 d'eau");
    expect(builtText({ built: 2, total: 8, auto: false }, zh)).toBe("你已建造 2/8");
  });
  it("leaves English as it was", () => {
    expect(plantedText("Palm tree", "OASIS")).toBe("A palm tree grew in your oasis!");
    expect(keyText).toBeTypeOf("function");
  });
});
