"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Two pieces that every team payoff on the Own-pace round has (Map teams, Cube Lines): the count at the end that plays by
 * itself, and a tap that waits for the game server.
 */

/** How long a finished count stays before the result is said. */
const LAST_LOOK_MS = 600;

function startsByItself(total: number, quiet: boolean): boolean {
  return total > 0 && !quiet && typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The replay a class screen ends on, {@code total} milliseconds long. It starts by itself, unless the class screen is quiet
 * or the reader asked for less motion: then the result is there at once, and the replay is one press away.
 */
export function useReplay(total: number, quiet: boolean): { playing: boolean; elapsed: number; play: () => void; skip: () => void } {
  // Playing from the first drawing on: begun only after it, the winner would be shown and said before the count.
  const [startedAt, setStartedAt] = useState<number | null>(() => (startsByItself(total, quiet) ? performance.now() : null));
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (startsByItself(total, quiet)) setStartedAt(performance.now());
  }, [total, quiet]);
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => {
      const t = performance.now() - startedAt;
      if (t >= total + LAST_LOOK_MS) setStartedAt(null);
      else setElapsed(t);
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, total]);
  const play = useCallback(() => { setElapsed(0); setStartedAt(performance.now()); }, []);
  const skip = useCallback(() => setStartedAt(null), []);
  return { playing: startedAt !== null, elapsed, play, skip };
}

/** How long a tap waits for the game server before it may be tried again. */
const ANSWER_MS = 4_000;

/**
 * One tap at a time: a double tap must not reach the server twice. {@code answer} is what the server last said, a new
 * object each time. {@code late}: it has not answered the last tap yet, and the student may try again.
 */
export function useOneTapAtATime(answer: unknown): { late: boolean; sendOnce: (send: () => void) => void } {
  const [late, setLate] = useState(false);
  const waiting = useRef<number | null>(null);
  useEffect(() => {
    if (waiting.current !== null) window.clearTimeout(waiting.current);
    waiting.current = null;
    setLate(false);
  }, [answer]);
  useEffect(() => () => { if (waiting.current !== null) window.clearTimeout(waiting.current); }, []);
  const sendOnce = useCallback((send: () => void) => {
    if (waiting.current !== null) return;
    waiting.current = window.setTimeout(() => { waiting.current = null; setLate(true); }, ANSWER_MS);
    setLate(false);
    send();
  }, []);
  return { late, sendOnce };
}
