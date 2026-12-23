"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSay } from "@/lib/say";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A gentle music-box rendition of "Jingle Bells" (public domain, 1857) synthesised via Web Audio API —
 * no external file needed. Plays in a quiet loop while mounted; the user can pause/resume with the floating
 * button. Respects prefers-reduced-motion (no autoplay). Autoplay may be blocked by the browser until the
 * user interacts with the page; we resume on the first click/tap/key.
 */
export function SeasonalMusic() {
  const say = useSay();
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [started, setStarted] = useState(false);
  const reducedMotion = useRef(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const startMusic = useCallback(() => {
    if (reducedMotion.current) return;
    if (ctxRef.current) return;
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    setStarted(true);

    // Jingle Bells melody: note, duration (beats)
    // E E E | E E E | E G C D | E ...
    const melody: [string, number][] = [
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["G5", 1], ["C5", 1], ["D5", 1],
      ["E5", 4],
      ["F5", 1], ["F5", 1], ["F5", 1], ["F5", 1],
      ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
      ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1],
      ["D5", 2], ["G5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["E5", 1], ["E5", 2],
      ["E5", 1], ["G5", 1], ["C5", 1], ["D5", 1],
      ["E5", 4],
      ["F5", 1], ["F5", 1], ["F5", 1], ["F5", 1],
      ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
      ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1],
      ["C5", 4],
    ];

    const noteFreq: Record<string, number> = {
      C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
    };

    const bpm = 140;
    const beatLen = 60 / bpm;

    function scheduleLoop(startAt: number) {
      let t = startAt;
      for (const [note, beats] of melody) {
        const freq = noteFreq[note];
        if (!freq) { t += beats * beatLen; continue; }
        const dur = beats * beatLen * 0.85;

        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.06, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.05);

        t += beats * beatLen;
      }
      return t;
    }

    function loop() {
      const now = ctx.currentTime;
      const end = scheduleLoop(now + 0.1);
      const delay = (end - now + 0.5) * 1000;
      timerRef.current = window.setTimeout(loop, delay);
    }

    loop();
  }, []);

  const toggle = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) {
      if (playing) startMusic();
      return;
    }
    if (playing) {
      ctx.suspend();
      setPlaying(false);
    } else {
      ctx.resume();
      setPlaying(true);
    }
  }, [playing, startMusic]);

  // Autoplay on first user interaction
  useEffect(() => {
    if (started || reducedMotion.current) return;
    function onInteract() {
      startMusic();
      window.removeEventListener("click", onInteract);
      window.removeEventListener("keydown", onInteract);
    }
    window.addEventListener("click", onInteract, { once: false });
    window.addEventListener("keydown", onInteract, { once: false });
    return () => {
      window.removeEventListener("click", onInteract);
      window.removeEventListener("keydown", onInteract);
    };
  }, [started, startMusic]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      ctxRef.current?.close();
    };
  }, []);

  return (
    <button
      type="button"
      className="season-music-btn"
      onClick={toggle}
      aria-label={playing ? say("Pause holiday music") : say("Play holiday music")}
      title={playing ? say("Pause music") : say("Play music")}
    >
      {playing ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
    </button>
  );
}
