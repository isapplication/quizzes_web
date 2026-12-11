"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { climbText, learnPath, nextStep, practiseNow, Step, stepText } from "@/lib/learnPath";
import { SOLO_GAMES } from "@/lib/goals";
import type { PracticeMade } from "@/lib/standardSets";
import { isoDay } from "@/lib/reports";
import type { StudentStandards } from "@/lib/trends";

const SHOWN = 5;

/**
 * Gap 32: "My learn path" on a student's home. The skills in the order to work on them, weakest first, with the next one
 * marked. Hidden until some answers carry a standard. Part run P4: "Practise this now" starts the student's own solo
 * practice on the next skill (the solo arcade route), so the path leads straight to practice.
 */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function LearnPath({ heading = "My learn path" }: { heading?: string } = {}) {
  const id = useId();
  const [path, setPath] = useState<Step[] | null>(null);
  const [text, setText] = useState<StudentStandards["texts"]>();
  const [goal, setGoal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  useEffect(() => {
    const to = isoDay(new Date());
    const from = isoDay(new Date(Date.now() - 365 * 86_400_000));
    api<StudentStandards>("/api/v1/reports/me/mastery?from=" + from + "&to=" + to)
      .then((d) => { setPath(learnPath(d.standards)); setText(d.texts); setGoal(d.masteredAt); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your learn path."));
  }, []);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!path || path.length === 0) return null;
  const next = nextStep(path);
  const practise = practiseNow(path);

  async function start() {
    if (!practise) return;
    setStarting(true);
    setStartError(null);
    try {
      const made = await api<PracticeMade>("/api/v1/me/solo", {
        method: "POST", body: { standard: practise.standard, game: SOLO_GAMES[0].value },
      });
      router.push("/a/" + encodeURIComponent(made.code));
    } catch (e) {
      setStartError(e instanceof ApiError ? e.message : "Quizplayo could not start your practice. Try again.");
      setStarting(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      <p className="muted">{next ? "Work on " + next.standard + " next." : "Every skill so far is mastered. Keep them fresh."}</p>
      {practise && (
        <div className="row">
          <button type="button" className="btn btn-primary" disabled={starting} onClick={() => void start()}>
            {starting ? "Starting…" : "Practise " + practise.standard + " now"}
          </button>
        </div>
      )}
      {startError && <div className="alert alert-danger" role="alert">{startError}</div>}
      <ol className="stack">
        {path.slice(0, SHOWN).map((s) => (
          <li key={s.standard}>
            <strong>{s.standard}</strong>{s === next && <span className="badge"> Next</span>}
            {text?.[s.standard] && <span className="muted"> · {text[s.standard].text}</span>}
            <div className="muted">{stepText(s)}</div>
            {s.kind !== "TRY" && goal > 0 && <div className="muted">{climbText(s.answered, s.percent, goal)}</div>}
          </li>
        ))}
      </ol>
      {path.length > SHOWN && <p className="muted">{path.length - SHOWN} more skills are in My skills below.</p>}
    </section>
  );
}
