"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { SolidPicture } from "@/components/live/Solid";
import { MathText } from "@/components/MathText";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { draftsOf, type MathsSetKind, SET_SIZES, setsForGrade } from "@/lib/mathsSets";
import { answerLine, room } from "@/lib/questionPicker";
import type { EditorQuestion } from "@/lib/questionTypes";
import { useSay } from "@/lib/say";
import { GRADES } from "@/lib/school";

/**
 * "Make a 3D maths set": the teacher picks what the questions are about, the grade and how many, looks at the drafts and
 * adds the ones they want. The program makes them from numbers: no AI, and nothing is saved until they are added.
 * Mount it to open it; it calls {@code onClose} however it is closed.
 */
export function MathsSetDialog({ questions, grade: startGrade, onAdd, onClose }: {
  questions: EditorQuestion[];
  grade: number;
  onAdd: (drafts: EditorQuestion[]) => void;
  onClose: () => void;
}) {
  const say = useSay();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [grade, setGrade] = useState(startGrade);
  const [kind, setKind] = useState<MathsSetKind>("COUNT_CUBES");
  const [count, setCount] = useState(SET_SIZES[0]);
  const [drafts, setDrafts] = useState<EditorQuestion[]>([]);
  const [kept, setKept] = useState<EditorQuestion[]>([]);
  const [making, setMaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = room(questions);
  const isOver = kept.length > left;

  useEffect(() => { dialog.current?.showModal(); }, []);

  function changeGrade(next: number) {
    setGrade(next);
    if (!setsForGrade(next).some((set) => set.kind === kind)) setKind("COUNT_CUBES");
  }

  async function make() {
    setMaking(true);
    setError(null);
    try {
      const set = await api<{ questions: Record<string, unknown>[] }>("/api/v1/content/maths-3d", { method: "POST", body: { kind, grade, count } });
      const made = draftsOf(set.questions);
      setDrafts(made);
      setKept(made);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not make the questions. Check your connection and try again.");
    } finally {
      setMaking(false);
    }
  }

  function add() {
    onAdd(kept);
    dialog.current?.close();
  }

  const toggle = (draft: EditorQuestion) => setKept(kept.includes(draft) ? kept.filter((d) => d !== draft) : drafts.filter((d) => d === draft || kept.includes(d)));

  return (
    <dialog ref={dialog} className="qpick" aria-labelledby={id + "-title"} onClose={onClose}>
      <header className="qpick-head">
        <div>
          <h2 id={id + "-title"}>{say("Make a 3D maths set")}</h2>
          <p className="muted">{say("The questions are made from numbers, without AI. Look at them, then add the ones you want.")}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" aria-label={say("Close")} onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      </header>

      <div className="qpick-body">
        <div className="qpick-filters">
          <div className="field">
            <label htmlFor={id + "-grade"}>{say("Grade")}</label>
            <select id={id + "-grade"} value={grade} onChange={(e) => changeGrade(Number(e.target.value))}>
              {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g, say)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={id + "-count"}>{say("How many questions")}</label>
            <select id={id + "-count"} value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {SET_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        <fieldset className="type-edits">
          <legend>{say("What the questions are about")}</legend>
          {setsForGrade(grade).map((set) => (
            <label key={set.kind} className="check so-set">
              <input type="radio" name={id + "-kind"} checked={kind === set.kind} onChange={() => setKind(set.kind)} />
              <span><strong>{say(set.name)}</strong><br /><span className="hint">{say(set.about)}</span></span>
            </label>
          ))}
        </fieldset>
        <button type="button" className={drafts.length ? "btn btn-block" : "btn btn-primary btn-block"} disabled={making} onClick={make}>
          {making ? say("Making the questions…") : drafts.length ? say("Make other questions") : say("Make the questions")}
        </button>
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <p className="sr-only" role="status">{drafts.length > 0 && !making ? say("{n} questions shown.", { n: drafts.length }) : ""}</p>
        <ul className="qpick-list">
          {drafts.map((draft, i) => (
            <li key={i} className={kept.includes(draft) ? "on" : undefined}>
              <label className="qpick-row">
                <input type="checkbox" checked={kept.includes(draft)} onChange={() => toggle(draft)} />
                <span className="qpick-text"><MathText text={draft.text} /></span>
              </label>
              <SolidPicture solid={draft.payload.solid} />
              {draft.choices.length > 0 && <p className="hint">{say("Answers: {list}", { list: draft.choices.join(" · ") })}</p>}
              <details className="qpick-answer">
                <summary>{say("Show answer and explanation")}</summary>
                <p><strong>{say("Answer:")}</strong> {answerLine(draft)}</p>
                {draft.explanation && <p><MathText text={draft.explanation} /></p>}
              </details>
            </li>
          ))}
        </ul>
      </div>

      <footer className="qpick-foot">
        {isOver && <p className="hint hint-danger" role="alert">{say("A quiz holds 100 questions. This quiz has room for {n} more, so untick some.", { n: left })}</p>}
        <div className="qpick-actions">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>{say("Cancel")}</button>
          <button type="button" className="btn btn-primary" disabled={kept.length === 0 || isOver || making} onClick={add}>
            {kept.length === 1 ? say("Add 1 question to my quiz") : say("Add {n} questions to my quiz", { n: kept.length })}
          </button>
        </div>
      </footer>
    </dialog>
  );
}
