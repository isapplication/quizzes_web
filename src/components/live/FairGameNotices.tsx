"use client";

import { useSay } from "@/lib/say";
import { raisedCap } from "@/lib/fairGame";

/**
 * The fair-game guarantee on the classroom screen (wave 1, F11): guests held back after a burst of near-identical names,
 * a full game's guest limit, and players whose answers came sooner than a person could read. Nothing is decided for the
 * teacher: each notice offers what they can do.
 */

export interface HeldGuest { id: string; name: string }
export interface Suspected { id: string; name: string; flags: number }

export function FairGameNotices({ held, fullAt, suspected, nameOf, hideNames, onAdmit, onRemoveHeld, onRaise, onKick, onDismiss }: {
  held: HeldGuest[];
  /** The guest limit a refused guest hit; null while nobody has been refused. */
  fullAt: number | null;
  suspected: Suspected[];
  /** Gap 13: what the class screen calls a player, and whether names are hidden on it. */
  nameOf: (id: string, name: string) => string;
  hideNames: boolean;
  onAdmit: () => void;
  onRemoveHeld: () => void;
  onRaise: (cap: number) => void;
  onKick: (p: Suspected) => void;
  onDismiss: (p: Suspected) => void;
}) {
  const say = useSay();
  if (held.length === 0 && fullAt === null && suspected.length === 0) return null;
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
      {suspected.map((p) => (
        <div key={p.id} className="gl-alert">
          <strong>{say("{name} may be a bot.", { name: nameOf(p.id, p.name) })}</strong>{" "}
          {say("{flags} answers came sooner than anyone could read the question. Those answers score no points.", { flags: p.flags })}
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet"
                    onClick={() => window.confirm(say("Remove {name} from the game?", { name: nameOf(p.id, p.name) })) && onKick(p)}>{say("Remove {name}", { name: nameOf(p.id, p.name) })}
            </button>
            <button type="button" className="gl-quiet" onClick={() => onDismiss(p)}>{say("Keep playing")}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
