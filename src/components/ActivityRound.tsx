"use client";

import { useId, useState } from "react";
import { useSay } from "@/lib/say";
import type { ActivityAnswer, Answered, PlayQuestion } from "@/lib/assignments";

/**
 * One activity round in an assignment: put in order (PUZZLE), match the pairs (MATCH) or a flashcard (CARD). The
 * round keeps the student's own arrangement while it is answered, and once {@code feedback} arrives shows it against
 * the right answer. Mount it with a key per round so each round starts fresh.
 */
export function ActivityRound({ q, feedback, busy, onAnswer }: {
  q: PlayQuestion;
  feedback: Answered | null;
  busy: boolean;
  onAnswer: (answer: ActivityAnswer) => void;
}) {
  if (q.type === "PUZZLE") return <OrderRound q={q} feedback={feedback} busy={busy} onAnswer={onAnswer} />;
  if (q.type === "MATCH") return <MatchRound q={q} feedback={feedback} busy={busy} onAnswer={onAnswer} />;
  return <CardRound q={q} busy={busy} onAnswer={onAnswer} />;
}

type RoundProps = { q: PlayQuestion; feedback: Answered | null; busy: boolean; onAnswer: (answer: ActivityAnswer) => void };

/** Put in order (an assignment's PUZZLE round): the shared {@link OrderList}, checked by the server. */
function OrderRound({ q, feedback, busy, onAnswer }: RoundProps) {
  return (
    <OrderList items={q.items} solution={(feedback?.solution ?? null) as string[] | null} done={feedback !== null} busy={busy}
               onSubmit={(order) => onAnswer({ order })} />
  );
}

/**
 * Put in order: each item has its own Move up and Move down buttons; the new place is announced. {@code onSubmit} gets
 * the order as indexes into {@code items} (the shuffled list shown). With a {@code solution}, each place is marked right
 * or wrong. Used by assignments and by live puzzle questions (Wave 1b).
 */
export function OrderList({ items, solution = null, done = false, busy, onSubmit, submitLabel, busyLabel, className = "activity-panel stack" }: {
  items: string[];
  solution?: string[] | null;
  /** No more moving: the answer was sent. */
  done?: boolean;
  busy: boolean;
  onSubmit: (order: number[]) => void;
  submitLabel?: string;
  busyLabel?: string;
  className?: string;
}) {
  // places[k]: which shown item is now k-th.
  const say = useSay();
  const [places, setPlaces] = useState(() => items.map((_, i) => i));
  const [said, setSaid] = useState("");

  function move(from: number, to: number) {
    if (to < 0 || to >= places.length) return;
    const next = [...places];
    [next[from], next[to]] = [next[to], next[from]];
    setPlaces(next);
    setSaid(say("{item} moved to place {n} of {total}.", { item: items[next[to]], n: to + 1, total: next.length }));
  }

  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); if (!done) onSubmit(places); }}>
      <ol className="order-list">
        {places.map((item, k) => {
          const text = items[item];
          const right = solution ? solution[k] === text : null;
          return (
            <li key={item} className={right === null ? "" : right ? "right" : "wrong"}>
              <span className="order-place" aria-hidden="true">{k + 1}</span>
              <span className="order-text">
                {text}
                {right === false && solution && <span className="order-fix"> — {say("goes {place}", { place: say.tag ? solution.indexOf(text) + 1 : placeName(solution.indexOf(text)) })}</span>}
                {right !== null && <span className="sr-only">{right ? " " + say("(right place)") : " " + say("(wrong place)")}</span>}
              </span>
              {!done && (
                <span className="order-moves">
                  <button type="button" className="btn btn-light" onClick={() => move(k, k - 1)} disabled={k === 0}>
                    <span aria-hidden="true">↑</span><span className="sr-only">{say("Move {text} up", { text })}</span>
                  </button>
                  <button type="button" className="btn btn-light" onClick={() => move(k, k + 1)} disabled={k === places.length - 1}>
                    <span aria-hidden="true">↓</span><span className="sr-only">{say("Move {text} down", { text })}</span>
                  </button>
                </span>
              )}
              {right !== null && <span className="order-mark" aria-hidden="true">{right ? "✓" : "✕"}</span>}
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{say.known(said)}</p>
      {!done && (
        <button type="submit" className="btn btn-primary activity-check" disabled={busy}>
          {busy ? say.known(busyLabel) ?? say("Checking…") : say.known(submitLabel) ?? say("Check my order")}
        </button>
      )}
    </form>
  );
}

function placeName(index: number): string {
  return ["first", "second", "third", "fourth", "fifth", "sixth"][index] ?? "at place " + (index + 1);
}

/**
 * Match the pairs: a native select per left item, choosing from the shuffled right side. Each right item is used
 * once: choosing one that another row has moves it here and clears that row.
 */
function MatchRound({ q, feedback, busy, onAnswer }: RoundProps) {
  const say = useSay();
  const id = useId();
  const [chosen, setChosen] = useState<(number | null)[]>(() => q.left.map(() => null));
  const solution = (feedback?.solution ?? null) as [string, string][] | null;

  function choose(row: number, value: string) {
    const pick = value === "" ? null : Number(value);
    setChosen(chosen.map((c, r) => (r === row ? pick : c === pick ? null : c)));
  }

  return (
    <form className="activity-panel stack" onSubmit={(e) => { e.preventDefault(); onAnswer({ matches: chosen as number[] }); }}>
      <p className="hint" id={id + "-hint"} style={{ margin: 0 }}>{say("Each answer goes with one item only.")}</p>
      <ul className="match-list">
        {q.left.map((left, row) => {
          const pick = chosen[row];
          const right = solution ? pick !== null && solution[row]?.[1] === q.right[pick] : null;
          return (
            <li key={row} className={right === null ? "" : right ? "right" : "wrong"}>
              <label htmlFor={id + "-" + row} className="match-left">{left}</label>
              <select id={id + "-" + row} required value={pick === null ? "" : String(pick)} disabled={feedback !== null}
                      aria-describedby={id + "-hint"} onChange={(e) => choose(row, e.target.value)}>
                <option value="" disabled>{say("Choose…")}</option>
                {q.right.map((r, i) => <option key={i} value={i}>{r}</option>)}
              </select>
              {right !== null && (
                <span className="match-mark">
                  <span aria-hidden="true">{right ? "✓" : "✕"}</span>
                  <span className="sr-only">{right ? say("Right") : say("Not right")}</span>
                  {!right && solution && <span> {say("Goes with {answer}", { answer: solution[row][1] })}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {!feedback && (
        <button type="submit" className="btn btn-primary activity-check" disabled={busy}>
          {busy ? say("Checking…") : say("Check my matches")}
        </button>
      )}
    </form>
  );
}

/**
 * A flashcard (its front is the round's text, shown above): think of the answer, show the back, then say honestly
 * whether you knew it. No points.
 */
function CardRound({ q, busy, onAnswer }: Omit<RoundProps, "feedback">) {
  const say = useSay();
  const [shown, setShown] = useState(false);
  return (
    <div className="activity-panel stack flash-card">
      <div aria-live="polite">
        {shown && <p className="flash-back"><span className="sr-only">{say("Answer:")}{" "}</span>{q.back}</p>}
      </div>
      {!shown ? (
        <button type="button" className="btn btn-primary activity-check" onClick={() => setShown(true)}>{say("Show the answer")}</button>
      ) : (
        <div className="row" style={{ justifyContent: "center", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onAnswer({ knew: true })} autoFocus>{say("I knew it")}</button>
          <button type="button" className="btn btn-light" disabled={busy} onClick={() => onAnswer({ knew: false })}>{say("Not yet")}</button>
        </div>
      )}
    </div>
  );
}
