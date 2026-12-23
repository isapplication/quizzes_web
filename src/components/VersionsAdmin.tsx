"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { hasVersion, leavesSomething, toggleLeaveOut, VersionQuestion, VersionStudent, versionText } from "@/lib/versions";

interface View { questions: VersionQuestion[]; students: VersionStudent[] }

/**
 * Gap 26: a student's own version of the assignment. The teacher picks a student of the class and unticks the questions
 * to leave out for them; the others still get the whole set. It applies when the student starts, not to an attempt begun.
 */
export function VersionsAdmin({ assignmentId }: { assignmentId: string }) {
  const say = useSay();
  const [view, setView] = useState<View | null>(null);
  const [picked, setPicked] = useState<string>("");
  const [draft, setDraft] = useState<number[]>([]);
  const [fewer, setFewer] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const path = "/api/v1/assignments/" + assignmentId + "/versions";

  const load = useCallback(() => {
    api<View>(path).then(setView).catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quiz could not load the versions."));
  }, [path]);
  useEffect(load, [load]);

  if (!view || view.students.length === 0) return null;
  const student = view.students.find((s) => s.userId === picked);
  const total = view.questions.length;

  function choose(id: string) {
    setPicked(id);
    setSaved(false);
    setProblem(null);
    const s = view?.students.find((x) => x.userId === id);
    setDraft(s?.leaveOut ?? []);
    setFewer(s?.fewerChoices === true);
  }
  async function save() {
    if (!student) return;
    setProblem(null);
    try {
      await api(path + "/" + student.userId, { method: "PUT", body: { leaveOut: draft, fewerChoices: fewer } });
      setSaved(true);
      load();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save that. Try again.");
    }
  }

  return (
    <details className="card stack">
      <summary><strong>{say("Different questions for one student")}</strong>{" "}
        <span className="muted">{say("({n} with their own version)", { n: view.students.filter(hasVersion).length })}</span></summary>
      <FloatingSelect id="version-student" label={say("Student")} value={picked} onChange={(e) => choose(e.target.value)}>
        <option value="">{say("Choose a student…")}</option>
        {view.students.map((s) => <option key={s.userId} value={s.userId}>{s.name} · {say.known(versionText(s.leaveOut, total, s.fewerChoices))}</option>)}
      </FloatingSelect>
      {student && (
        <fieldset className="stack">
          <legend>{say("Questions {name} answers (untick to leave one out)", { name: student.name })}</legend>
          {view.questions.map((q) => (
            <label key={q.number} className="row">
              <input type="checkbox" checked={!draft.includes(q.number)} onChange={() => { setDraft(toggleLeaveOut(draft, q.number)); setSaved(false); }} />
              {q.number}. {q.text}
            </label>
          ))}
          <label className="check">
            <input type="checkbox" checked={fewer} onChange={(e) => { setFewer(e.target.checked); setSaved(false); }} />
            <span>{say("Fewer answer choices")}{" "}<span className="muted">{say("(one wrong choice is left out of each multiple-choice question with four or more; the marking is the same)")}</span></span>
          </label>
          <p className="hint">{say("It applies when they start. Someone who has already begun keeps the questions they have.")}</p>
          {!leavesSomething(draft, total) && <p className="field-error" role="alert">{say("Leave at least one question in.")}</p>}
          {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
          {saved && <p className="hint" role="status">{say("Saved.")}</p>}
          <div className="row"><button type="button" className="btn btn-primary" disabled={!leavesSomething(draft, total)} onClick={() => void save()}>{say("Save this version")}</button></div>
        </fieldset>
      )}
    </details>
  );
}
