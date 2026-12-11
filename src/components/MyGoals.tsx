"use client";

import { FormEvent, useEffect, useId, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { cleanStandard, Goal, goalFill, goalText, MAX_GOALS, TARGETS } from "@/lib/goals";

/**
 * Gap 34: "My goals" on a student's home. The student picks a standard and a percent to reach; the bar fills as their answers
 * improve. Only they see it.
 */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function MyGoals({ heading = "My goals" }: { heading?: string } = {}) {
  const id = useId();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [standard, setStandard] = useState("");
  const [target, setTarget] = useState<number>(80);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Goal[]>("/api/v1/me/goals").then(setGoals)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your goals."));
  }, []);

  async function change(path: string, init: { method: string; body?: unknown }) {
    setBusy(true);
    setError(null);
    try {
      setGoals(await api<Goal[]>(path, init));
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not save your goal. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const code = cleanStandard(standard);
    if (!code) {
      setError("Type the standard you want a goal for, for example 3.NF.A.1.");
      return;
    }
    if (await change("/api/v1/me/goals/" + encodeURIComponent(code), { method: "PUT", body: { target } })) setStandard("");
  }

  if (goals === null && !error) return null;
  const full = (goals?.length ?? 0) >= MAX_GOALS;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      {goals && goals.length === 0 && <p className="muted">Set a goal: pick a skill and how much of it you want to get right.</p>}
      {goals && goals.length > 0 && (
        <ul className="stack">
          {goals.map((g) => (
            <li key={g.standard}>
              <strong>{g.standard}</strong> <span className="muted">goal {g.target}%</span>
              <progress max={100} value={goalFill(g)} aria-label={"Progress to the goal for " + g.standard} style={{ width: "100%" }} />
              <div className="muted">{goalText(g)}</div>
              <button type="button" className="btn" disabled={busy}
                      onClick={() => void change("/api/v1/me/goals/" + encodeURIComponent(g.standard), { method: "DELETE" })}>
                Remove goal for {g.standard}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <form className="row" onSubmit={add}>
        <FloatingInput id={id + "-s"} label="Standard" type="text" value={standard} maxLength={30} autoComplete="off"
                       onChange={(e) => { setStandard(e.target.value); setError(null); }} />
        <FloatingSelect id={id + "-t"} label="Goal" value={target} onChange={(e) => setTarget(Number(e.target.value))}>
          {TARGETS.map((t) => <option key={t} value={t}>{t}% right</option>)}
        </FloatingSelect>
        <button type="submit" className="btn btn-primary" disabled={busy || full}>Set goal</button>
      </form>
      {full && <p className="muted">You have {MAX_GOALS} goals. Remove one to add another.</p>}
    </section>
  );
}
