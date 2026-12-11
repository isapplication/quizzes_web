"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { earnedLine, type AnswerSheet } from "@/lib/answerMarks";

/**
 * New gaps run N6: a finished assignment's own answers, read-only, with any note the teacher left on one (Part run
 * P13's mark): the feedback a teacher gives one answer, now seen by the student it is about.
 */
export function MyAnswerReview({ assignmentId, attemptId }: { assignmentId: string; attemptId: string }) {
  const [sheet, setSheet] = useState<AnswerSheet | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<AnswerSheet>("/api/v1/assignments/" + assignmentId + "/attempts/" + attemptId + "/answers/mine")
      .then(setSheet)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your answers."));
  }, [assignmentId, attemptId]);

  if (error) return <p className="field-error" role="alert">{error}</p>;
  if (!sheet) return <p className="muted">Loading your answers…</p>;
  return (
    <ol className="stack">
      {sheet.answers.map((a) => (
        <li key={a.number}>
          <strong>{a.text}</strong> <span className="muted">· {earnedLine(a)}</span>
          {a.note && <p className="chip chip-ok" style={{ marginTop: 4 }}>💬 {a.note}</p>}
        </li>
      ))}
    </ol>
  );
}
