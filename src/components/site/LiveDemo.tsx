"use client";

import { useEffect, useRef, useState } from "react";
import { AnswerShape } from "@/components/AnswerShape";

const QUESTION = "What turns water vapour into clouds?";
const ANSWERS = ["Evaporation", "Condensation", "Precipitation", "Collection"];
const CORRECT = 1;
const COUNTS = [4, 19, 3, 2];
const SECONDS = 20;

type Row = { name: string; score: number; you?: boolean };
const START: Row[] = [{ name: "Layla", score: 3860 }, { name: "Omar", score: 3420 }, { name: "You", score: 3105, you: true }];

/**
 * The home page's playable moment: the classroom board beside a student's phone. Tap an answer on the phone and the
 * board reveals the right one, the class's answers fill in and the podium reorders. Here the page decides, because
 * it is a demo of one fixed question; in the product the server decides every score (rule 5).
 */
export function LiveDemo() {
  const [left, setLeft] = useState(SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [reduced, setReduced] = useState(true);
  const done = picked !== null;
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    timer.current = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, []);
  useEffect(() => {
    if (left === 0 && picked === null) setPicked(-1);
  }, [left, picked]);
  useEffect(() => {
    if (done && timer.current) window.clearInterval(timer.current);
  }, [done]);

  const right = picked === CORRECT;
  const rows: Row[] = right
    ? [{ name: "You", score: 3965, you: true }, START[0], START[1]]
    : START;
  const message = picked === null ? "Tap your answer" : picked < 0 ? "Time's up" : right ? "Correct! +860" : "Not quite";
  const hint = picked === null ? "Try it: this is the real player screen"
    : right ? "You're 1st" : "The answer was " + ANSWERS[CORRECT];

  return (
    <div className="demo">
      <div className="board" aria-live="polite">
        <div className="board-bar"><span>Science · Grade 5 · Classic</span><span>Q 4 of 10</span>
          <span className="pinbox"><small>GAME PIN</small>623 625</span></div>
        <p className="q">{QUESTION}</p>
        <div className="timer"><i style={{ width: (left / SECONDS) * 100 + "%" }} /></div>
        <div className="tiles">
          {ANSWERS.map((a, i) => (
            <div key={a} className={"tile tile-" + (i + 1) + (done ? (i === CORRECT ? " ok" : " dim") : "")}>
              <AnswerShape index={i} size={20} color="currentColor" />{a}
            </div>
          ))}
        </div>
        <div className="bars" aria-hidden="true">
          {COUNTS.map((n, i) => (
            <i key={i} className={"tile-" + (i + 1)} data-n={done ? n : ""} style={{ height: done ? (n / 19) * 100 + "%" : "6%" }} />
          ))}
        </div>
        <div className="podium">
          {rows.map((r, i) => (
            <div key={r.name} className={(i === 0 ? "lead1" : "") + (r.you ? " you" : "")}>
              <b>{i + 1}</b><span>{r.name}</span><span>{r.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
        {right && !reduced && (
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 28 }, (_, i) => (
              <i key={i} style={{ left: ((i * 37) % 100) + "%", background: `var(--a${(i % 4) + 1})`, animationDelay: ((i * 53) % 400) + "ms" }} />
            ))}
          </div>
        )}
      </div>

      <div className="phone" aria-label="A student's phone">
        <div className="phone-screen">
          <div className="phone-top"><span>You · {right ? "3,965" : "3,105"}</span><span>Q4</span></div>
          <div className={"phone-msg" + (picked === null ? "" : right ? " ok" : " no")}>{message}</div>
          {ANSWERS.map((a, i) => (
            <button key={a} type="button" className={"ptile tile-" + (i + 1)} disabled={done} aria-label={"Answer: " + a}
                    onClick={() => setPicked(i)}>
              <AnswerShape index={i} size={18} color="currentColor" />
            </button>
          ))}
          <p className="phone-hint">{hint}</p>
        </div>
      </div>
      <div className="joined" aria-hidden="true">
        <span style={{ "--d": 0 } as React.CSSProperties}>Layla joined</span>
        <span style={{ "--d": 1 } as React.CSSProperties}>Omar joined</span>
        <span style={{ "--d": 2 } as React.CSSProperties}>+26 players</span>
      </div>
    </div>
  );
}
