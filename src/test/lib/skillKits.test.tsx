import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { kitOf } from "@/components/skill/games";
import type { ControlsProps, PictureProps } from "@/components/skill/kit";
import { english, sayIn } from "@/lib/say";
import type { SkillGameName } from "@/lib/skillGames/round";
import { solutionText } from "@/lib/skillGames/solution";
import "../loadWords";
import rounds from "../skill-rounds.json";

/*
 * Every ready level, with the server's own answers to a right and some wrong works (skill-rounds.json is written by the
 * server's rules). The page must know what each answer means, and may never say the solution of an unsolved level.
 */

interface Wrong { work: Record<string, unknown>; mistakes: number; feedback: unknown }
interface Round { game: SkillGameName; level: unknown; solution: Record<string, unknown>; solved: unknown; wrong: Wrong[] }
const ALL = rounds as unknown as Round[];
const LANGUAGES = ["fr", "zh", "pt", "es", "ar"] as const;
/** The learner's work on the page: the kit's own fields with what the server was sent. */
const workOf = (kit: ReturnType<typeof kitOf>, level: unknown, sent: Record<string, unknown>) => ({ ...(kit.begin(level, []) as object), ...sent });
const BROKEN = /undefined|NaN|null|\[object|\{\w+\}/;

describe.each([...new Set(ALL.map((r) => r.game))])("%s", (game) => {
  const levels = ALL.filter((r) => r.game === game);
  const kit = kitOf(game);

  it("starts, sends and draws every ready level", () => {
    expect(levels).toHaveLength(9);
    for (const { level, solution, solved } of levels) {
      const first = kit.begin(level, []);
      const done = workOf(kit, level, solution);
      expect(kit.missing?.(done, level, english) ?? null).toBeNull();
      // Nothing but the learner's work goes to the server.
      expect(Object.keys(kit.toSend(done)).filter((key) => !(key in solution) && key !== "numbers")).toEqual([]);
      for (const [work, isSolved] of [[first, false], [done, true]] as const) {
        const picture = renderToStaticMarkup(createElement(kit.Picture as (p: PictureProps<unknown, unknown, unknown>) => React.ReactNode, { level, work, tries: [], isSolved, say: english }));
        const controls = renderToStaticMarkup(createElement(kit.Controls as (p: ControlsProps<unknown, unknown>) => React.ReactNode, { level, work, change: () => undefined, isLocked: false, say: english }));
        expect(picture + controls).not.toMatch(BROKEN);
        expect(controls).toContain("<button");
        if (kit.Task) expect(renderToStaticMarkup(createElement(kit.Task as (p: PictureProps<unknown, unknown, unknown>) => React.ReactNode, { level, work, tries: [], isSolved, say: english }))).not.toMatch(BROKEN);
      }
    }
  });

  it("says what each answer of the server means, in every language", () => {
    for (const { level, solution, solved, wrong } of levels) {
      for (const say of [english, ...LANGUAGES.map(sayIn)]) {
        const right = kit.told({ solved: true, free: false, mistakes: 0, feedback: solved }, workOf(kit, level, solution), level, say);
        expect(right).not.toMatch(BROKEN);
        for (const { work, mistakes, feedback } of wrong) {
          const told = kit.told({ solved: false, free: false, mistakes, feedback }, workOf(kit, level, work), level, say);
          expect(told.length).toBeGreaterThan(8);
          expect(told).not.toMatch(BROKEN);
          expect(told).not.toBe(right);
        }
        expect(solutionText(solution, say)).not.toMatch(BROKEN);
      }
    }
  });
});
