"use client";

import { useEffect, useId, useState } from "react";
import { useSay } from "@/lib/say";
import { api, ApiError } from "@/lib/api";

/**
 * Part run P5: the teacher's switch for the mini-game a student may play after finishing (gap 36). On unless turned off;
 * a test never shows it.
 */
export function MiniGameAdmin({ assignmentId }: { assignmentId: string }) {
  const say = useSay();
  const id = useId();
  const [on, setOn] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const path = "/api/v1/assignments/" + assignmentId + "/mini-game";

  useEffect(() => {
    api<{ on: boolean }>(path).then((v) => setOn(v.on))
      .catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quiz could not load this setting."));
  }, [path]);

  async function change(next: boolean) {
    setProblem(null);
    try {
      await api(path, { method: "PUT", body: { on: next } });
      setOn(next);
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save that. Try again.");
    }
  }

  if (on === null && !problem) return null;
  return (
    <div className="card stack">
      <label className="check" htmlFor={id}>
        <input id={id} type="checkbox" checked={!!on} disabled={on === null} onChange={(e) => void change(e.target.checked)} />
        <span><strong>{say("Mini-game when finished")}</strong> <span className="muted">{say("Students who finish early may play a short game while they wait: a memory game, a number-pairs game or a number-pattern game. It keeps no score.")}</span></span>
      </label>
      {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
    </div>
  );
}
