"use client";

import { useSay } from "@/lib/say";
import { raisedCap } from "@/lib/fairGame";

/**
 * The fair-game guarantee on the classroom screen (wave 1, F11): guests held back after a burst of near-identical names,
 * and a full game's guest limit. Nothing is decided for the teacher: each notice offers what they can do.
 * A player who may be a bot is never named here, where the class would read it: the teacher's game report names them.
 */

export interface HeldGuest { id: string; name: string }

export function FairGameNotices({ held, fullAt, hideNames, onAdmit, onRemoveHeld, onRaise }: {
  held: HeldGuest[];
  /** The guest limit a refused guest hit; null while nobody has been refused. */
  fullAt: number | null;
  /** Gap 13: whether names are hidden on the class screen. */
  hideNames: boolean;
  onAdmit: () => void;
  onRemoveHeld: () => void;
  onRaise: (cap: number) => void;
}) {
  const say = useSay();
  if (held.length === 0 && fullAt === null) return null;
  return (
    <div role="status" aria-live="polite" style={{ display: "grid", gap: 8, width: "100%" }}>
      {held.length > 0 && (
        <div className="gl-alert">
          <strong>{say("{n} guests joined at once with almost the same name.", { n: held.length })}</strong>{" "}
          {hideNames ? say("They are waiting outside the game.")
            : held.length > 8 ? say("They are waiting outside the game: {names} and {n} more.", { names: held.slice(0, 8).map((h) => h.name).join(", "), n: held.length - 8 })
            : say("They are waiting outside the game: {names}.", { names: held.map((h) => h.name).join(", ") })}
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet" onClick={onAdmit}>{say("Let them in")}</button>
            <button type="button" className="gl-quiet"
                    onClick={() => window.confirm(say("Remove all {n} waiting guests? They can't join this game again.", { n: held.length }))
                      && onRemoveHeld()}>{say("Remove them all")}</button>
          </div>
        </div>
      )}
      {fullAt !== null && (
        <div className="gl-alert">
          <strong>{say("This game is full: it takes at most {fullAt} guests.", { fullAt })}</strong>{" "}
          {say("A guest was just turned away. Signed-in students can still join.")}
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet" onClick={() => onRaise(raisedCap(fullAt))}>{say("Let {fullAt} more guests in", { fullAt: raisedCap(fullAt) - fullAt })}</button>
          </div>
        </div>
      )}
    </div>
  );
}
