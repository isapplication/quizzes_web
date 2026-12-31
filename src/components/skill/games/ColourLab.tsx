"use client";

import { type ColourLabFeedback, type ColourLabLevel, type ColourLabWork, type Light, LIGHTS } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { SkButton, SkSlider } from "../parts";

const BRIGHTEST = 10;
const lightName = (light: Light, say: Say) => ({ red: say("Red light"), green: say("Green light"), blue: say("Blue light") })[light];
/** The colour a screen shows for amounts from 0 to 10: the same sum as in the 3D picture. */
export const cssColour = (mix: number[]) => `rgb(${mix.map((amount) => Math.round((amount / BRIGHTEST) * 255)).join(" ")})`;

function hintText(hint: ColourLabFeedback["hint"], say: Say) {
  if (!hint) return null;
  const light = lightName(hint.light, say);
  if (hint.kind === "look") return say("Look at both pools of light. The largest difference is here: {light}.", { light });
  const way = hint.more ? say("Hint: it needs more of this: {light}.", { light }) : say("Hint: it needs less of this: {light}.", { light });
  return hint.kind === "way" ? way : sentences(way, say("Between {from} and {to}.", { from: hint.from, to: hint.to }));
}

const amounts = (mix: number[], say: Say) => LIGHTS.map((light, i) => lightName(light, say) + " " + mix[i]).join(", ");

export const colourLab: SkillKit<ColourLabLevel, ColourLabWork, ColourLabFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/colourLab")).openColourLab,
  begin: (_, tries) => ({ mix: tries.at(-1)?.work.mix ?? [0, 0, 0], numbers: tries.at(-1)?.work.numbers ?? false }),
  checkLabel: (say) => say("Check the colour"),
  toSend: ({ mix, numbers }) => ({ mix, numbers }),
  told: (check, _, level, say) => (check.solved
    ? say("A good match. The exact mix is: {mix}.", { mix: amounts(check.feedback.mix ?? level.mix, say) })
    : sentences(say("Not the same yet."), hintText(check.feedback.hint, say))),
  Controls: ({ work, change, isLocked, say }) => (
    <>
      {LIGHTS.map((light, i) => (
        <SkSlider key={light} name={lightName(light, say)} value={work.mix[i]} least={0} most={BRIGHTEST} isLocked={isLocked} say={say} shown={String(work.mix[i])}
                  onSet={(amount) => change({ ...work, mix: work.mix.map((old, at) => (at === i ? amount : old)) })} />
      ))}
      <SkButton isLocked={isLocked} isPressed={work.numbers} onPress={() => change({ ...work, numbers: !work.numbers })}>{say("Show numbers")}</SkButton>
    </>
  ),
  Picture: ({ level, work, say }) => (
    <div className="sk-pools">
      <figure><i style={{ background: cssColour(level.mix) }} /><figcaption>{say("Match this")}{work.numbers && <small>{amounts(level.mix, say)}</small>}</figcaption></figure>
      <figure><i style={{ background: cssColour(work.mix) }} /><figcaption>{say("Yours")}{work.numbers && <small>{amounts(work.mix, say)}</small>}</figcaption></figure>
    </div>
  ),
};
