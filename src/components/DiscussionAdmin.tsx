"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { countText } from "@/lib/discussion";

interface Comment { id: string; question: number; name: string; body: string; at: string; hidden: boolean }
interface View { enabled: boolean; comments: Comment[] }

/**
 * Gap 23: the teacher's side of the discussion board: the switch (off until they turn it on), every comment by
 * question, and Hide or Show on each. Not offered for a hand-in or test assignment, which tell students nothing.
 */
export function DiscussionAdmin({ assignmentId, allowed }: { assignmentId: string; allowed: boolean }) {
  const [view, setView] = useState<View | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const path = "/api/v1/assignments/" + assignmentId;

  const load = useCallback(() => {
    api<View>(path + "/discussion").then(setView).catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quizplayo could not load the discussion."));
  }, [path]);
  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>) {
    setProblem(null);
    try { await action(); load(); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Quizplayo could not save that. Try again."); }
  }

  if (!view) return problem ? <p className="field-error" role="alert">{problem}</p> : null;
  const byQuestion = new Map<number, Comment[]>();
  view.comments.forEach((c) => byQuestion.set(c.question, [...(byQuestion.get(c.question) ?? []), c]));

  return (
    <section className="card stack" aria-label="Class discussion">
      <h2 style={{ margin: 0 }}>Class discussion</h2>
      {allowed ? (
        <label className="row">
          <input type="checkbox" checked={view.enabled}
                 onChange={(e) => void run(() => api(path + "/discussion", { method: "PUT", body: { enabled: e.target.checked } }))} />
          Let students discuss each question after they answer it ({countText(view.comments.length)})
        </label>
      ) : <p className="hint">The discussion is not offered when students hand in or take a test.</p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
      {[...byQuestion.keys()].sort((a, b) => a - b).map((q) => (
        <details key={q} open>
          <summary>Question {q} ({countText(byQuestion.get(q)!.length)})</summary>
          <ul>
            {byQuestion.get(q)!.map((c) => (
              <li key={c.id} style={c.hidden ? { opacity: 0.6 } : undefined}>
                <strong>{c.name}:</strong> {c.body} {c.hidden && <span className="chip">Hidden</span>}{" "}
                <button type="button" className="btn btn-light btn-sm"
                        onClick={() => void run(() => api(path + "/comments/" + c.id, { method: "PUT", body: { hidden: !c.hidden } }))}>
                  {c.hidden ? "Show" : "Hide"}
                </button>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
