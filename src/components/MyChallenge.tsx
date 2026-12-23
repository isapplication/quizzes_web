"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { Challenge, challengeFill, challengeText, monthLabel, themeMark } from "@/lib/challenge";

/**
 * Gap 39: this month's challenge on a student's home: answer 50 questions in the calendar month. Each month has its own name, and
 * the months a student finished are kept as badges for a year. Counted from their answers, so nothing is stored.
 */
/** {@code heading}: Part run P23 phase 2, the challenge's name worked into the card's title for the student's language. */
export function MyChallenge({ heading = (name: string) => name + " challenge" }: { heading?: (name: string) => string } = {}) {
  const say = useSay();
  const id = useId();
  const [c, setC] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Challenge>("/api/v1/me/challenge").then(setC)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load this month's challenge."));
  }, []);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!c) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading(say.known(c.name))} {themeMark(c.theme) && <span className="challenge-mark" aria-hidden="true">{themeMark(c.theme)}</span>}</h2>
      <p className="muted">{say("{month}: answer {n} questions this month.", { month: monthLabel(c.month, say), n: c.goal })}</p>
      <progress max={100} value={challengeFill(c)} aria-label={say("Progress in the {name} challenge", { name: say.known(c.name) })} style={{ width: "100%" }} />
      <p role="status">{challengeText(c, say)}</p>
      {c.earned.length > 0 && (
        <div>
          <strong>{say("Months you finished")}</strong>
          <ul className="row">
            {c.earned.map((e) => <li key={e.month} className="chip chip-ok">{say.known(e.name)} · {monthLabel(e.month, say)}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
