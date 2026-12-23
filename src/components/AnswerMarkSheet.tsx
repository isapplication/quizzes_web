"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { type AnswerSheet, earnedLine, MAX_MARK, MAX_MARK_NOTE, type MarkedAnswer, markRequest } from "@/lib/answerMarks";

/**
 * Part run P13: one finished attempt's answers, each with what it earned, for the teacher to mark one by one with
 * points and a note. The attempt's score follows the marks; a mark left empty is taken away.
 */
export function AnswerMarkSheet({ assignmentId, attemptId, onSaved }: { assignmentId: string; attemptId: string; onSaved: () => void }) {
  const say = useSay();
  const [sheet, setSheet] = useState<AnswerSheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = "/api/v1/assignments/" + assignmentId + "/attempts/" + attemptId + "/answers";
  useEffect(() => {
    api<AnswerSheet>(base).then(setSheet)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the answers."));
  }, [base]);

  if (error) return <p className="field-error" role="alert">{say.known(error)}</p>;
  if (!sheet) return <p className="muted">{say("Loading the answers…")}</p>;
  return (
    <div className="stack">
      <p className="muted">{sheet.score !== sheet.earned ? say("Score {score} (earned {earned}).", { score: sheet.score, earned: sheet.earned }) : say("Score {score}.", { score: sheet.score })}{" "}
        {say("Give an answer its own points; the score follows.")}</p>
      <ol className="stack">
        {sheet.answers.map((a) => (
          <MarkRow key={a.number} answer={a} path={base + "/" + a.number}
                   onSaved={(s) => { setSheet(s); onSaved(); }} />
        ))}
      </ol>
    </div>
  );
}

function MarkRow({ answer, path, onSaved }: { answer: MarkedAnswer; path: string; onSaved: (s: AnswerSheet) => void }) {
  const say = useSay();
  const id = useId();
  const [points, setPoints] = useState(answer.mark === null ? "" : String(answer.mark));
  const [note, setNote] = useState(answer.note ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const r = markRequest(points, note);
    if (!r.ok) { setProblem(r.problem); return; }
    setBusy(true);
    setProblem(null);
    try {
      onSaved(await api<AnswerSheet>(path, { method: "PUT", body: r.body }));
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save that mark. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <span><strong>{answer.text}</strong> <span className="muted">· {say.known(earnedLine(answer, say))}</span>
          {answer.mark !== null && <> <span className="chip">{say("Marked {mark}", { mark: answer.mark })}</span></>}</span>
        <div className="row">
          <label htmlFor={id + "-p"}>{say("Points")}</label>
          <input id={id + "-p"} type="text" inputMode="numeric" size={7} maxLength={String(MAX_MARK).length} value={points}
                 placeholder={String(answer.earned)} onChange={(e) => setPoints(e.target.value)} />
          <label htmlFor={id + "-n"}>{say("Note")}</label>
          <input id={id + "-n"} type="text" maxLength={MAX_MARK_NOTE} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? say("Saving…") : say("Save")}</button>
        </div>
        {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
      </form>
    </li>
  );
}
