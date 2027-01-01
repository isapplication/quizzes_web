/**
 * "Next question opens by itself", as the game server tells the classroom screen. The server runs the countdown and moves
 * the game on; this screen only draws it.
 */
export interface AutoNext {
  /** The results this countdown belongs to. Every press sends it back, so a press that arrives late does nothing. */
  turn: number;
  opens: "STANDINGS" | "QUESTION";
  /** The standings are up (on every host screen, and again after a refresh). */
  standingsShown: boolean;
  paused: boolean;
  waitingFor: "PICKS" | "BOARD" | "SUMMIT" | "TALK" | null;
  /** When the countdown ends, on the server's clock; 0 while none runs. */
  endsAt: number;
}

/** How long each results step can stay up before the next one opens by itself; 0 is off. The API takes only these. */
export const NEXT_AFTER_SECONDS = [0, 5, 10, 20];

const WAITS = ["PICKS", "BOARD", "SUMMIT", "TALK"];

/** Null when nothing opens by itself: the option is off, or the last question's results are up. */
export function parseAutoNext(raw: unknown): AutoNext | null {
  const m = raw as Record<string, unknown> | null | undefined;
  if (!m || typeof m.turn !== "number") return null;
  return {
    turn: m.turn,
    opens: m.opens === "STANDINGS" ? "STANDINGS" : "QUESTION",
    standingsShown: m.standingsShown === true,
    paused: m.paused === true,
    waitingFor: WAITS.includes(String(m.waitingFor)) ? (m.waitingFor as AutoNext["waitingFor"]) : null,
    endsAt: Number(m.endsAt ?? 0),
  };
}
