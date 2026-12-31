"use client";

import type { AngleLaunchFeedback, AngleLaunchLevel, AngleLaunchWork } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { SkSlider } from "../parts";

const LEAST_POWER = 10, MOST_POWER = 30, GRAVITY = 10;

function hintText(hint: AngleLaunchFeedback["hint"], say: Say) {
  switch (hint?.kind) {
    case "change-speed": return say("Hint: no angle can reach the mat at this speed. Change the speed.");
    case "close": return say("Hint: you are very close now.");
    case "steeper": return say("Hint: try a steeper angle.");
    case "flatter": return say("Hint: try a flatter angle.");
    case "between": return say("Hint: look between {from}° and {to}°.", { from: hint.from, to: hint.to });
    default: return null;
  }
}

function missText({ end, metresPast }: AngleLaunchFeedback, say: Say) {
  if (end === "rock") return say("It hit the rock. A steeper angle goes higher.");
  if (end === "cliff") return say("So close. It hit the side of the island, just before the mat.");
  if (metresPast === null || metresPast === undefined) return say("It never got as high as the mat. Try more speed or a steeper angle.");
  const metres = Math.abs(metresPast).toFixed(1);
  return metresPast > 0 ? say("{metres} metres too far. Bring it closer.", { metres }) : say("{metres} metres too short. Send it further.", { metres });
}

export const angleLaunch: SkillKit<AngleLaunchLevel, AngleLaunchWork, AngleLaunchFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/angleLaunch")).openAngleLaunch,
  begin: (level, tries) => ({ angle: tries.at(-1)?.work.angle ?? 30, power: level.power ?? tries.at(-1)?.work.power ?? 20 }),
  checkLabel: (say) => say("Launch"),
  toSend: ({ angle, power }) => ({ angle, power }),
  told: (check, { angle, power }, _, say) => (check.solved
    ? say("On the mat! The angle was {angle}° and the speed {power} metres a second.", { angle, power })
    : sentences(missText(check.feedback, say), hintText(check.feedback.hint, say))),
  Controls: ({ level, work, change, isLocked, say }) => (
    <>
      <SkSlider name={say("Angle")} value={work.angle} least={5} most={85} isLocked={isLocked} say={say} shown={work.angle + "°"} onSet={(angle) => change({ ...work, angle })} />
      {level.power
        ? <p className="sk-sum">{say("Speed: {n} metres a second", { n: level.power })}</p>
        : <SkSlider name={say("Speed")} value={work.power} least={LEAST_POWER} most={MOST_POWER} isLocked={isLocked} say={say} shown={work.power + " m/s"} onSet={(power) => change({ ...work, power })} />}
    </>
  ),
  Picture({ level: { x, y, rock }, work: { angle, power }, say }) {
    const far = x + 14, scale = 300 / far;
    const at = (metres: number, up: number): [number, number] => [12 + metres * scale, 150 - up * scale];
    const turn = (angle * Math.PI) / 180;
    // Only the first part of the way: seeing all of it would be the answer.
    const dots = Array.from({ length: 6 }, (_, i) => { const t = (i + 1) * 0.12; return at(power * Math.cos(turn) * t, power * Math.sin(turn) * t - (GRAVITY / 2) * t * t); });
    const [matX, matY] = at(x, y);
    return (
      <svg viewBox="0 0 330 175" className="sk-svg" role="img" aria-label={say("The mat is {x} metres away and {y} metres higher.", { x, y })}>
        <rect className="sk-sea" x="0" y="158" width="330" height="17" />
        <rect className="sk-land" x="0" y="150" width={12 + 4 * scale} height="25" />
        <rect className="sk-land" x={matX - 4 * scale} y={matY} width={8 * scale} height={175 - matY} />
        {rock && <rect className="sk-rock" x={at(rock.x, 0)[0] - 3} y={at(0, rock.height)[1]} width="6" height={175 - at(0, rock.height)[1]} />}
        <rect className="sk-mat" x={matX - 1.5 * scale} y={matY - 3} width={3 * scale} height="4" />
        <line className="sk-barrel" x1="12" y1="150" x2={12 + 18 * Math.cos(turn)} y2={150 - 18 * Math.sin(turn)} />
        {dots.map(([cx, cy], i) => <circle key={i} className="sk-dot" cx={cx} cy={cy} r="2" />)}
        <text className="is-small" x={matX} y={matY - 8} textAnchor="middle">{x} m</text>
      </svg>
    );
  },
};
