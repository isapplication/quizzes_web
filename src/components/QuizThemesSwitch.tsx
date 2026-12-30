"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";

const SWITCH = "/api/v1/admin/brand/quiz-themes";

/** The school admin's choice, on the Brand page: may a quiz's own theme replace the school's background in its games? */
export function QuizThemesSwitch() {
  const say = useSay();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoadError(null);
    api<{ allowed: boolean }>(SWITCH).then((r) => setAllowed(r.allowed))
      .catch((e) => setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not load this setting. Please try again."));
  }, []);
  useEffect(load, [load]);

  async function change(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      setAllowed((await api<{ allowed: boolean }>(SWITCH, { method: "PUT", body: { allowed: next } })).allowed);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not change this. Please try again.");
    }
    setBusy(false);
  }

  return (
    <section className="card stack con-stack-sm" aria-labelledby="quiz-themes-title">
      <h2 id="quiz-themes-title" style={{ margin: 0 }}>{say("Quiz themes")}</h2>
      {loadError ? <ErrorState message={loadError} onRetry={load} /> : (
        <label className="check" style={{ minBlockSize: 44 }}>
          <input type="checkbox" checked={allowed ?? false} disabled={allowed === null || busy} aria-describedby="quiz-themes-hint"
                 onChange={(e) => void change(e.target.checked)} />
          <span>{say("Teachers may give a quiz its own colours and picture")}</span>
        </label>
      )}
      <p className="hint" id="quiz-themes-hint" style={{ margin: 0 }}>
        {say("In a game, a quiz's theme takes the place of your game background. Your logo, your name and the answer colours always stay. Off, every game keeps your school's look, and saved themes are kept.")}
      </p>
      {error && <p className="alert alert-danger" role="alert" style={{ margin: 0 }}>{say.known(error)}</p>}
    </section>
  );
}
