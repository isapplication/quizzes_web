"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { QuizKind } from "@/lib/content";
import { useSay } from "@/lib/say";

/** "Show as a story", in the editor of a quiz that has pages. It is saved at once and needs no publishing. */
export function StorySwitch({ quizId, on, onChanged }: { quizId: string; on: boolean; onChanged: (kind: QuizKind) => void }) {
  const say = useSay();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(kind: QuizKind) {
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/content/quizzes/" + quizId + "/kind", { method: "PUT", body: { kind } });
      onChanged(kind);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not change this. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="card">
      <label className="check">
        <input type="checkbox" checked={on} disabled={busy} aria-describedby="story-switch-hint"
               onChange={(e) => void change(e.target.checked ? "STORY" : "QUIZ")} />
        <span>{say("Show as a story")}</span>
      </label>
      <p className="hint" id="story-switch-hint" style={{ margin: 0 }}>{say("Students read the pages from top to bottom at their own pace, and can scroll back. Homework already set changes too.")}</p>
      {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
    </div>
  );
}
