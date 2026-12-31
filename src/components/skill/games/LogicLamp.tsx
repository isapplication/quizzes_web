"use client";

import type { Gate, LogicLampFeedback, LogicLampLevel, LogicLampWork } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type PictureProps, type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

const GATES: Gate[] = ["AND", "OR", "XOR", "NAND"];
const NAMES = ["A", "B", "C"];

/** Switch settings counted up as in 000, 001, 010, with A first; the order of the level's wants. */
export const settingAt = (at: number, inputs: number): boolean[] => Array.from({ length: inputs }, (_, i) => ((at >> (inputs - 1 - i)) & 1) === 1);

const meaning = (gate: Gate, say: Say) => ({
  AND: say("AND is on only when both sides are on."),
  OR: say("OR is on when at least one side is on."),
  XOR: say("XOR is on when just one side is on."),
  NAND: say("NAND is off only when both sides are on."),
})[gate];
const lit = (isOn: boolean, say: Say) => (isOn ? say("switched on") : say("switched off"));

/** One column for each switch setting: the switches, what the lamp should do, and what it did in the last test. */
function WantedTable({ level: { inputs, wants }, tries, say }: PictureProps<LogicLampLevel, LogicLampWork, LogicLampFeedback>) {
  const last = tries.at(-1)?.feedback.cases;
  const dot = (isOn: boolean) => <span className={"sk-dot" + (isOn ? " is-lit" : "")} role="img" aria-label={lit(isOn, say)} />;
  return (
    <div className="sk-wanted">
      <table className="sk-table">
        <tbody>
          {NAMES.slice(0, inputs).map((name, i) => (
            <tr key={name}><th scope="row">{name}</th>{wants.map((_, at) => <td key={at}>{dot(settingAt(at, inputs)[i])}</td>)}</tr>
          ))}
          <tr className="is-wanted"><th scope="row">{say("Lamp should be")}</th>{wants.map((isOn, at) => <td key={at}>{dot(isOn)}</td>)}</tr>
          {last && <tr><th scope="row">{say("Your last test")}</th>{last.map((isRight, at) => <td key={at}><span role="img" aria-label={isRight ? say("right") : say("wrong")}>{isRight ? "✓" : "✕"}</span></td>)}</tr>}
        </tbody>
      </table>
      <p className="sk-key">{dot(true)} {lit(true, say)} {dot(false)} {lit(false, say)}</p>
    </div>
  );
}

export const logicLamp: SkillKit<LogicLampLevel, LogicLampWork, LogicLampFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/logicLamp")).openLogicLamp,
  begin: ({ inputs }, tries) => ({ gates: tries.at(-1)?.work.gates ?? Array<Gate | null>(inputs - 1).fill(null), switches: Array<boolean>(inputs).fill(false) }),
  checkLabel: (say) => say("Test the lamp"),
  missing: ({ gates }, _, say) => (gates.includes(null) ? say("Choose a gate for every place first.") : null),
  toSend: ({ gates }) => ({ gates }),
  told(check, { gates }, { wants, inputs }, say) {
    if (check.solved) return sentences(say("Every setting is right."), ...new Set(gates.map((gate) => gate && meaning(gate, say))));
    const { cases, hint } = check.feedback;
    return sentences(
      say("Wrong settings: {n} of {total}.", { n: cases.filter((isRight) => !isRight).length, total: wants.length }),
      hint && say("Hint: with {switches}, the lamp should be {lamp}.", { switches: settingAt(hint.at, inputs).map((isOn, i) => NAMES[i] + " " + lit(isOn, say)).join(", "), lamp: lit(hint.lit, say) }),
      hint?.gate && meaning(hint.gate, say),
    );
  },
  Controls: ({ work, change, isLocked, say }) => (
    <>
      <div className="sk-row" role="group" aria-label={say("Switches")}>
        {work.switches.map((isOn, i) => (
          <SkButton key={i} isLocked={isLocked} isPressed={isOn} onPress={() => change({ ...work, switches: work.switches.map((s, at) => (at === i ? !s : s)) })}>{NAMES[i]}: {lit(isOn, say)}</SkButton>
        ))}
      </div>
      {work.gates.map((chosen, place) => (
        <div key={place} className="sk-row" role="group" aria-label={work.gates.length > 1 ? say("Gate {n}", { n: place + 1 }) : say("Gate")}>
          <span className="sk-name">{work.gates.length > 1 ? say("Gate {n}", { n: place + 1 }) : say("Gate")}</span>
          {GATES.map((gate) => (
            <SkButton key={gate} isLocked={isLocked} isPressed={gate === chosen} onPress={() => change({ ...work, gates: work.gates.map((g, at) => (at === place ? gate : g)) })}><span dir="ltr">{gate}</span></SkButton>
          ))}
        </div>
      ))}
    </>
  ),
  Picture: WantedTable,
  Task: WantedTable,
};
