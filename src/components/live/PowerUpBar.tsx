"use client";

import { useSay } from "@/lib/say";
import { leftCount, offered, onText } from "@/lib/powerUps";

/**
 * The player's power-ups on an open question (gap 6): the ones this question takes and they still hold, as plain
 * action buttons, and once one is used, what it does now. Nothing shows in a game without power-ups.
 */
export function PowerUpBar({ onQuestion, used, usedHere, onUse }: {
  /** The power-ups this question takes, as the server listed them. */
  onQuestion: string[] | undefined;
  /** The power-ups used so far in this game. */
  used: string[];
  /** The one used on this question, if any. */
  usedHere: string | null;
  onUse: (name: string) => void;
}) {
  const say = useSay();
  const choices = offered(onQuestion, used, usedHere);
  const left = leftCount(used);
  return (
    <div className="gl-powerups">
      {choices.length > 0 && (
        <div role="group" aria-label={say("Power-ups: {left} left, one per question", { left })} className="gl-powerup-row">
          {choices.map((p) => (
            <button key={p.name} type="button" className="gl-powerup" onClick={() => onUse(p.name)}>
              <span className="gl-powerup-icon" aria-hidden="true">{p.icon}</span>
              <span className="gl-powerup-label">{say.known(p.label)}</span>
              <span className="gl-powerup-help">{say.known(p.help)}</span>
            </button>
          ))}
        </div>
      )}
      {/* Always in the page, so the change is announced when a power-up turns on. */}
      <p role="status" className={usedHere ? "gl-pill gl-powerup-on" : "gl-powerup-quiet"}>
        {usedHere ? say.known(onText(usedHere)) : ""}
      </p>
    </div>
  );
}
