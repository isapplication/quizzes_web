/**
 * Where a player lands after joining or rejoining a live game, and what a tab remembers about its game. Both are shared
 * by every game mode.
 *
 * A refreshed or late-joining phone must see the game's current state, not the lobby: the server's `joined` message names
 * the phase, and in the phase between questions it also carries the question just closed, its answer and this player's
 * result (`closedQuestion`, `closed`, `result`), so the phone does not have to guess.
 */

export type ResumeView = "lobby" | "question" | "answered" | "result" | "final" | "world";

export interface Resume {
  view: ResumeView;
  /** The game has started: the lobby's "the game starts soon" text must not be shown. */
  running: boolean;
}

const has = (v: unknown): boolean => v !== null && v !== undefined && typeof v === "object";

/** The screen to show for a `joined` message. */
export function resumeAfterJoin(m: Record<string, unknown>): Resume {
  const phase = typeof m.phase === "string" ? m.phase : "LOBBY";
  const running = phase !== "LOBBY";
  const votes = m.votes as { voted?: boolean } | undefined;
  if (has(votes) && !votes?.voted) return { view: "question", running };
  if (has(m.question) && m.answered !== true) return { view: "question", running };
  if (has(m.question)) return { view: "answered", running };
  if (has(m.worldState)) return { view: "world", running };
  if (phase === "PODIUM") return { view: "final", running };
  if (phase === "RESULTS" && has(m.closedQuestion) && has(m.closed) && has(m.result)) return { view: "result", running };
  return { view: "lobby", running };
}

/** The part of sessionStorage this uses. */
export interface StoreLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** One game per tab, in that tab's own storage: a shared classroom device never carries a seat to the next student. */
export const SAVED_KEY = "quiz.play";

export interface Seat {
  pin: string;
  finished?: boolean;
  /** Whose seat it is: "u:" and the signed-in user's id, or "guest". User ids only, never a name or an email. */
  who?: string;
}

/** The identity a seat belongs to, from /me's user id: null while it is unknown (loading or unreachable), "guest" when nobody is signed in. */
export function identityOf(userId: string | null | undefined, signedIn: boolean): string | null {
  if (!signedIn) return "guest";
  return userId ? "u:" + userId : null;
}

/** Remembers this tab's game. Blocked storage means a refresh asks for the PIN again. */
export function rememberGame<T extends Seat>(store: StoreLike, seat: T): void {
  try {
    store.setItem(SAVED_KEY, JSON.stringify(seat));
  } catch {
    // Storage blocked.
  }
}

/** Forgets it: the player left, the game is over or gone, or a rejoin was refused. */
export function forgetGame(store: StoreLike): void {
  try {
    store.removeItem(SAVED_KEY);
  } catch {
    // Storage blocked.
  }
}

/** The game ended: it is still shown for its own PIN, but a bare /play no longer returns to it. */
export function markFinished(store: StoreLike): void {
  try {
    const raw = store.getItem(SAVED_KEY);
    const seat = raw ? (JSON.parse(raw) as Seat) : null;
    if (seat && typeof seat.pin === "string") store.setItem(SAVED_KEY, JSON.stringify({ ...seat, finished: true }));
  } catch {
    // Storage blocked or damaged.
  }
}

/**
 * The remembered game for this address and this person. With a PIN in the address only that game counts (another PIN
 * wins, and the remembered game stays); on a bare /play the remembered game returns unless it has finished, which is
 * cleared. It returns only to the identity it belongs to: {@code who} null (not known yet) restores nothing and keeps the
 * seat; a different identity, or a seat with none, forgets it, so the next student on a shared device gets the join page.
 */
export function recallGame<T extends Seat = Seat>(store: StoreLike, pin: string | null, who: string | null): T | null {
  try {
    const raw = store.getItem(SAVED_KEY);
    const seat = raw ? (JSON.parse(raw) as T) : null;
    if (!seat || typeof seat.pin !== "string") return null;
    if (who === null) return null;
    if (seat.who !== who) {
      store.removeItem(SAVED_KEY);
      return null;
    }
    if (pin) return seat.pin === pin ? seat : null;
    if (seat.finished) {
      store.removeItem(SAVED_KEY);
      return null;
    }
    return seat;
  } catch {
    return null;
  }
}
