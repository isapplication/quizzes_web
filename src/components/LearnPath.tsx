"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { climbText, learnPath, nextStep, Step, stepText } from "@/lib/learnPath";
import { isoDay } from "@/lib/reports";
import type { StudentStandards } from "@/lib/trends";

const SHOWN = 5;

/**
 * Gap 32: "My learn path" on a student's home. The skills in the order to work on them, weakest first, with the next one
 * marked. Hidden until some answers carry a standard. It points at what to work on; the practice itself comes from the
 * teacher (assignments, weekly practice, reviews).
 */
export function LearnPath() {
  const id = useId();
  const [path, setPath] = useState<Step[] | null>(null);
  const [text, setText] = useState<StudentStandards["texts"]>();
  const [goal, setGoal] = useState(0);
  const [error, setError] = useState<string | null>(null);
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
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>My learn path</h2>
      <p className="muted">{next ? "Work on " + next.standard + " next." : "Every skill so far is mastered. Keep them fresh."}</p>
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
