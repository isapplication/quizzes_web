"use client";

import { useEffect, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { clockAlert, clockText, secondsLeft } from "@/lib/timeLimit";

/**
 * Part run P2: the countdown of a test with a time limit. It reads the end time the API sent (so a reload or a slow clock
 * changes nothing), warns at five minutes and one, and calls onUp when time runs out (again every ten seconds while the
 * test is still open, in case the network failed the first time).
 */
export function TestClock({ endsAt, onUp }: { endsAt: string; onUp: () => void }) {
  const say = useSay();
  const [left, setLeft] = useState(() => secondsLeft(endsAt, Date.now()));
  const [alert, setAlert] = useState<string | null>(null);
  const up = useRef(onUp);
  up.current = onUp;
  const words = useRef(say);
  words.current = say;

  useEffect(() => {
    let lastTry = 0;
    const tick = () => {
      const s = secondsLeft(endsAt, Date.now());
      setLeft(s);
      if (s === null) return;
      const said = clockAlert(s);
      if (said) setAlert(words.current.known(said));
      if (s === 0 && Date.now() - lastTry >= 10_000) {
        lastTry = Date.now();
        up.current();
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (left === null) return null;
  return (
    <>
      <span className={"status-pill test-clock" + (left <= 60 ? " test-clock-low" : "")} role="timer" aria-live="off">
        {say("Time left {time}", { time: clockText(left) })}
      </span>
      <span className="sr-only" role="status">{alert}</span>
    </>
  );
}
