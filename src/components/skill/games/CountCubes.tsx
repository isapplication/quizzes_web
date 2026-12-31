"use client";

import type { CountCubesFeedback, CountCubesLevel, CountCubesWork } from "@/lib/skill3d/levels";
import { type SkillKit, sentences } from "../kit";
import { Counter, SkButton } from "../parts";

/** 4 by 4 by 4. */
const MOST = 64;

/** The stack as it stands after quarter turns to the right: what was in front is then on the right, as in the 3D picture. */
export function turnedStack(heights: number[][], turns: number): number[][] {
  let now = heights;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) now = now[0].map((_, column) => now.map((row) => row[row.length - 1 - column] ?? 0));
  return now;
}

const WIDE = 20, DEEP = 11, TALL = 23;

export const countCubes: SkillKit<CountCubesLevel, CountCubesWork, CountCubesFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/countCubes")).openCountCubes,
  begin: (_, tries) => ({ count: tries.at(-1)?.work.count ?? 0, turns: 0, above: false }),
  checkLabel: (say) => say("Check my number"),
  missing: ({ count }, _, say) => (count === 0 ? say("Set your number with + first.") : null),
  toSend: ({ count }) => ({ count }),
  told(check, { count }, _, say) {
    const { more, hint, layers } = check.feedback;
    if (check.solved) return say("{n} cubes. Layer by layer from below: {layers}.", { n: count, layers: (layers ?? []).join(" + ") });
    return sentences(
      more ? say("{n} is not right: there are more. A high cube always stands on others.", { n: count }) : say("{n} is not right: there are fewer. Count each cube only once.", { n: count }),
      hint?.kind === "above" && say("Hint: look from above and count how high each column is."),
      hint?.kind === "lowest" && say("Hint: the lowest layer has this many cubes: {n}.", { n: hint.count }),
    );
  },
  Controls: ({ work, change, isLocked, say }) => (
    <>
      <div className="sk-row" role="group" aria-label={say("Turn the stack")}>
        <SkButton isLocked={isLocked} onPress={() => change({ ...work, turns: work.turns - 1, above: false })}>{say("Turn left")}</SkButton>
        <SkButton isLocked={isLocked} onPress={() => change({ ...work, turns: work.turns + 1, above: false })}>{say("Turn right")}</SkButton>
        <SkButton isLocked={isLocked} isPressed={work.above} onPress={() => change({ ...work, above: !work.above })}>{say("From above")}</SkButton>
      </div>
      <Counter name={say("Cubes")} value={work.count} least={0} most={MOST} isLocked={isLocked} say={say} onSet={(count) => change({ ...work, count })} />
    </>
  ),
  Picture({ level, work: { turns, above }, say }) {
    const stack = turnedStack(level.heights, turns);
    const across = stack[0].length, down = stack.length;
    // Said row by row, so that a reader who can't see the stack can count it too.
    const label = say("Rows from the back, how high each place is: {rows}.", { rows: stack.map((row) => row.join(" ")).join("; ") });
    if (above) {
      return (
        <svg viewBox={`-4 -4 ${across * 40 + 8} ${down * 40 + 8}`} className="sk-svg" role="img" aria-label={label}>
          {stack.flatMap((row, y) => row.map((height, x) => height > 0 && <rect key={x + "," + y} className="sk-top" x={x * 40} y={y * 40} width="40" height="40" />))}
        </svg>
      );
    }
    const at = (x: number, y: number, z: number): [number, number] => [(x - y) * WIDE, (x + y) * DEEP - z * TALL];
    const face = (...corners: [number, number][]) => corners.map((corner) => corner.join(",")).join(" ");
    return (
      <svg viewBox={`${-down * WIDE - 4} ${-4 * TALL - 4} ${(across + down) * WIDE + 8} ${(across + down) * DEEP + 4 * TALL + 8}`} className="sk-svg" role="img" aria-label={label}>
        {stack.flatMap((row, y) => row.flatMap((height, x) => Array.from({ length: height }, (_, z) => (
          <g key={[x, y, z].join()}>
            <polygon className="sk-top" points={face(at(x, y, z + 1), at(x + 1, y, z + 1), at(x + 1, y + 1, z + 1), at(x, y + 1, z + 1))} />
            <polygon className="sk-left" points={face(at(x, y + 1, z + 1), at(x + 1, y + 1, z + 1), at(x + 1, y + 1, z), at(x, y + 1, z))} />
            <polygon className="sk-right" points={face(at(x + 1, y, z + 1), at(x + 1, y + 1, z + 1), at(x + 1, y + 1, z), at(x + 1, y, z))} />
          </g>
        ))))}
      </svg>
    );
  },
};
