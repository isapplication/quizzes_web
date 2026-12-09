"use client";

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
  if (held.length === 0 && fullAt === null && suspected.length === 0) return null;
  return (
    <div role="status" aria-live="polite" style={{ display: "grid", gap: 8, width: "100%" }}>
      {held.length > 0 && (
        <div className="gl-alert">
          <strong>{held.length} guests joined at once with almost the same name.</strong>{" "}
          They are waiting outside the game{hideNames ? "" : ": " + held.slice(0, 8).map((h) => h.name).join(", ")}
          {!hideNames && held.length > 8 ? ` and ${held.length - 8} more` : ""}.
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet" onClick={onAdmit}>Let them in</button>
            <button type="button" className="gl-quiet"
                    onClick={() => window.confirm(`Remove all ${held.length} waiting guests? They can't join this game again.`)
                      && onRemoveHeld()}>
              Remove them all
            </button>
          </div>
        </div>
      )}
      {fullAt !== null && (
        <div className="gl-alert">
          <strong>This game is full: it takes at most {fullAt} guests.</strong>{" "}
          A guest was just turned away. Signed-in students can still join.
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet" onClick={() => onRaise(raisedCap(fullAt))}>
              Let {raisedCap(fullAt) - fullAt} more guests in
            </button>
          </div>
        </div>
      )}
      {suspected.map((p) => (
        <div key={p.id} className="gl-alert">
          <strong>{nameOf(p.id, p.name)} may be a bot.</strong>{" "}
          {p.flags} answers came sooner than anyone could read the question. Those answers score no points.
          <div className="gl-row" style={{ marginTop: 8 }}>
            <button type="button" className="gl-quiet"
                    onClick={() => window.confirm(`Remove ${nameOf(p.id, p.name)} from the game?`) && onKick(p)}>
              Remove {nameOf(p.id, p.name)}
            </button>
            <button type="button" className="gl-quiet" onClick={() => onDismiss(p)}>Keep playing</button>
          </div>
        </div>
      ))}
    </div>
  );
}
