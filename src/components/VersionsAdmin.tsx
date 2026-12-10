"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { leavesSomething, toggleLeaveOut, VersionQuestion, VersionStudent, versionText } from "@/lib/versions";

interface View { questions: VersionQuestion[]; students: VersionStudent[] }

/**
 * Gap 26: a student's own version of the assignment. The teacher picks a student of the class and unticks the questions
 * to leave out for them; the others still get the whole set. It applies when the student starts, not to an attempt begun.
 */
export function VersionsAdmin({ assignmentId }: { assignmentId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [picked, setPicked] = useState<string>("");
  const [draft, setDraft] = useState<number[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const path = "/api/v1/assignments/" + assignmentId + "/versions";

  const load = useCallback(() => {
    api<View>(path).then(setView).catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quizplayo could not load the versions."));
  }, [path]);
  useEffect(load, [load]);

  if (!view || view.students.length === 0) return null;
  const student = view.students.find((s) => s.userId === picked);
  const total = view.questions.length;

  function choose(id: string) {
    setPicked(id);
    setSaved(false);
    setProblem(null);
    setDraft(view?.students.find((s) => s.userId === id)?.leaveOut ?? []);
  }
  async function save() {
    if (!student) return;
    setProblem(null);
    try {
      await api(path + "/" + student.userId, { method: "PUT", body: { leaveOut: draft } });
      setSaved(true);
      load();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quizplayo could not save that. Try again.");
    }
  }

  return (
    <details className="card stack">
      <summary><strong>Different questions for one student</strong>{" "}
        <span className="muted">({view.students.filter((s) => s.leaveOut.length > 0).length} with their own version)</span></summary>
      <label htmlFor="version-student">Student</label>
      <select id="version-student" value={picked} onChange={(e) => choose(e.target.value)}>
        <option value="">Choose a student…</option>
        {view.students.map((s) => <option key={s.userId} value={s.userId}>{s.name} · {versionText(s.leaveOut, total)}</option>)}
      </select>
      {student && (
        <fieldset className="stack">
          <legend>Questions {student.name} answers (untick to leave one out)</legend>
          {view.questions.map((q) => (
            <label key={q.number} className="row">
              <input type="checkbox" checked={!draft.includes(q.number)} onChange={() => { setDraft(toggleLeaveOut(draft, q.number)); setSaved(false); }} />
              {q.number}. {q.text}
            </label>
          ))}
          <p className="hint">It applies when they start. Someone who has already begun keeps the questions they have.</p>
          {!leavesSomething(draft, total) && <p className="field-error" role="alert">Leave at least one question in.</p>}
          {problem && <p className="field-error" role="alert">{problem}</p>}
          {saved && <p className="hint" role="status">Saved.</p>}
          <div className="row"><button type="button" className="btn btn-primary" disabled={!leavesSomething(draft, total)} onClick={() => void save()}>Save this version</button></div>
        </fieldset>
      )}
    </details>
  );
}
