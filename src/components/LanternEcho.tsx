"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { check, LANTERNS, MAX_ROUNDS, resultText, sequence, sequenceText } from "@/lib/echo";

type Phase = "idle" | "show" | "play" | "over";

/**
 * Gap 36: "While you wait" for a student who has finished early: the lanterns light in an order and the student repeats it.
 * Closed until they open it; nothing is saved or sent. With reduced motion the order is written out instead of flashed.
 */
export function LanternEcho({ onClose }: { onClose?: () => void } = {}) {
  const say = useSay();
  const id = useId();
  const [open, setOpen] = useState(onClose !== undefined);
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState(1);
  const [seq, setSeq] = useState<number[]>([]);
  const [taps, setTaps] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const [reduced, setReduced] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  function show(next: number[]) {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setSeq(next);
    setTaps([]);
    if (reduced) {
      setPhase("play");
      return;
    }
    setPhase("show");
    next.forEach((lantern, i) => {
      timers.current.push(window.setTimeout(() => setLit(lantern), 500 + i * 800));
      timers.current.push(window.setTimeout(() => setLit(null), 500 + i * 800 + 500));
    });
    timers.current.push(window.setTimeout(() => setPhase("play"), 500 + next.length * 800));
  }

  function begin() {
    setRound(1);
    show(sequence(1));
  }

  function tap(lantern: number) {
    if (phase !== "play") return;
    const now = [...taps, lantern];
    const result = check(seq, now);
    setTaps(now);
    if (result === "wrong") {
      setBest((b) => Math.max(b, round - 1));
      setPhase("over");
    } else if (result === "done") {
      if (round >= MAX_ROUNDS) {
        setBest(MAX_ROUNDS);
        setRound(MAX_ROUNDS + 1);
        setPhase("over");
      } else {
        setRound(round + 1);
        show(sequence(round + 1));
      }
    }
  }

  if (!open) {
    return <button type="button" className="btn" onClick={() => setOpen(true)}>{say("Play while you wait")}</button>;
  }
  const done = phase === "over" ? round - 1 : 0;
  return (
    <section className="stack" aria-labelledby={id}>
      <h3 id={id} style={{ color: "var(--sc-ink)" }}>{say("Lantern echo")}</h3>
      <p className="pub-fb-small" style={{ color: "var(--sc-ink)" }}>{say("Watch the lanterns light up, then tap them in the same order. Each round adds one. It is only for fun: nothing is saved.")}</p>
      {phase === "idle" && <button type="button" className="btn btn-primary" onClick={begin}>{say("Start")}</button>}
      {phase !== "idle" && (
        <>
          <p role="status" className="pub-fb-note">
            {phase === "show" && say("Round {round}: watch…", { round })}
            {phase === "play" && say("Round {round}: your turn. {n} of {n2}.", { round, n: taps.length, n2: seq.length })}
            {phase === "over" && resultText(done, say) + (best > 0 ? " " + say("Best this visit: {best}.", { best }) : "")}
          </p>
          {reduced && phase === "play" && taps.length === 0 && <p>{say("Order to repeat: {seq}", { seq: sequenceText(seq, say) })}</p>}
          <div className="row" role="group" aria-label={say("Lanterns")}>
            {LANTERNS.map((l) => (
              <button key={l.id} type="button" className={"btn" + (lit === l.id ? " btn-primary" : "")} disabled={phase !== "play"}
                      aria-label={say.known(l.name)} aria-pressed={lit === l.id} onClick={() => tap(l.id)}>
                <span aria-hidden="true">{l.shape}</span> {say.known(l.name)}
              </button>
            ))}
          </div>
          {phase === "over" && <button type="button" className="btn btn-primary" onClick={begin}>{say("Play again")}</button>}
        </>
      )}
      <button type="button" className="btn" onClick={() => (onClose ? onClose() : setOpen(false))}>{say("Close the game")}</button>
    </section>
  );
}
