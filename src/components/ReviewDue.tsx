"use client";

import { useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { PracticeMade, practiceLine } from "@/lib/standardSets";

/**
 * Gap 30: spaced repetition. A question a student got wrong comes back a day later, then after 3, 7, 14 and 30 days of
 * right answers, and is done after five right in a row. This makes a practice of what has come due, for those students only.
 */
export function ReviewDue({ classCode }: { classCode: string }) {
  const say = useSay();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<PracticeMade | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function make() {
    setBusy(true);
    setError(null);
    setMade(null);
    try {
      setMade(await api<PracticeMade>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/review", { method: "POST", body: {} }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not make the review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h3 id={id}>{say("Review what is due")}</h3>
      <p className="muted">{say("Questions come back for a student a day after a wrong answer, then after 3, 7, 14 and 30 days of right ones; five right in a row and they are done. This makes a practice of the questions now due, for the students who have them due.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {made && <div className="alert alert-success" role="status">{say.known(practiceLine(made))}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void make()}>
          {busy ? say("Making the review…") : say("Make a review")}
        </button>
      </div>
    </section>
  );
}
