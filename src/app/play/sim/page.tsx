"use client";

import { useEffect, useState } from "react";
import { PlayerGame } from "@/components/PlayerGame";
import { simAnswerDelay } from "@/lib/simTiming";

/**
 * Development only: one simulated student device inside the class simulator. Its game ticket comes in
 * the URL fragment (never sent to a server) from the teacher's class simulator page.
 */
export default function SimulatedDevice() {
  const [device, setDevice] = useState<{ t: string; u: string; p: string; n: string } | null>(null);

  useEffect(() => {
    const f = new URLSearchParams(window.location.hash.slice(1));
    const t = f.get("t");
    const u = f.get("u");
    const p = f.get("p");
    if (t && u && p) setDevice({ t, u, p, n: f.get("n") ?? "Student" });

    // The simulator page can ask this device to tap a random answer. It taps like a person: not before the game
    // server would count it as too fast, after a random pause (simAnswerDelay). A request made before the answers
    // are open waits for them; it lapses when the question it waited on ends without a tap.
    let pending: { random: number; seen: Element | null } | null = null;
    let shown: { tiles: Element; at: number } | null = null;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "auto-answer") return;
      pending = { random: Math.random(), seen: null };
    };
    const watch = window.setInterval(() => {
      const tiles = document.querySelector("[data-answer-ms]");
      const open = Array.from(document.querySelectorAll<HTMLButtonElement>("button.gl-tile:not(:disabled), button.answer-tile:not(:disabled)"));
      if (!tiles || open.length === 0) {
        if (!tiles) shown = null;
        if (pending?.seen && pending.seen !== tiles) pending = null;
        return;
      }
      if (shown?.tiles !== tiles) shown = { tiles, at: Date.now() };
      if (!pending) return;
      pending.seen = tiles;
      if (Date.now() - shown.at < simAnswerDelay(Number(tiles.getAttribute("data-answer-ms")), pending.random)) return;
      pending = null;
      open[Math.floor(Math.random() * open.length)].click();
    }, 100);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(watch);
    };
  }, []);

  if (!device) return <p style={{ padding: 12 }}>No game ticket.</p>;
  return <PlayerGame url={device.u} pin={device.p} ticket={device.t} name={device.n} compact />;
}
