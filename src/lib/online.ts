"use client";

import { useEffect, useState } from "react";

/**
 * Gap 59, what can honestly be done offline: say so. Answers are marked on the server (so a phone never holds the answer key),
 * so a game or an assignment cannot go on without a connection; what we can do is tell the student at once, in plain words,
 * what is and is not saved, instead of letting them press and wait. Pure texts first, so they are tested.
 */
export type Where = "game" | "assignment";

export function offlineText(where: Where): string {
  return where === "game"
    ? "You're offline. Your answers can't reach the game until your connection is back, so keep this page open: it joins again by itself."
    : "You're offline. Your last answers are saved, but a new answer can't be marked until your connection is back. Keep this page open and answer again when it returns.";
}

export const BACK_ONLINE = "You're back online.";

/** Whether the browser says it has a connection (true on the server and before the first check). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}
