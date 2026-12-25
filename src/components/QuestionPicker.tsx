"use client";

import { Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { MathText } from "@/components/MathText";
import { StandardFilter } from "@/components/StandardFilter";
import {
  alreadyIn, answerLine, LIBRARY_TYPES, picked, PICKER_SOURCES, pickerUrl, room, type PickerItem, type PickerPage,
  type PickerSource,
} from "@/lib/questionPicker";
import { QTYPE_LABEL, type EditorQuestion, type QType } from "@/lib/questionTypes";
import { gradeLabel } from "@/lib/content";
import { GRADES } from "@/lib/school";
import { useSay } from "@/lib/say";

interface Course {
  courseId: string;
  name: string;
}

const ALL_TYPES = Object.keys(QTYPE_LABEL) as QType[];

/**
 * "Pick ready questions" (quiz-docs/docs/question-picker-design.md): a panel beside the editor where a teacher finds
 * single questions in the IS Quiz library, in their own quizzes and in quizzes colleagues shared, ticks the ones they
 * want and adds them. What is added is the teacher's own copy; the editor saves it with its usual save.
 * Mount it to open it; it calls {@code onClose} however it is closed.
 */
export function QuestionPicker({ quizId, questions, grade: startGrade, onAdd, onClose }: {
  quizId: string;
  /** The quiz as it stands, to mark what it already holds and to count the room left. */
  questions: EditorQuestion[];
  grade: number;
  onAdd: (items: PickerItem[]) => void;
  onClose: () => void;
}) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const id = useId();
  const [source, setSource] = useState<PickerSource>("library");
  const [grade, setGrade] = useState(startGrade);
  const [courses, setCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState("");
  const [standard, setStandard] = useState("");
  const [type, setType] = useState<QType | "">("");
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [page, setPage] = useState(0);
  const [found, setFound] = useState<PickerItem[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ticked, setTicked] = useState<PickerItem[]>([]);
  const left = room(questions);

  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    // Click-outside closes it where the browser has no closedby (Safari): pressed and released on the backdrop.
    if (!d || "closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const down = (e: PointerEvent) => { pressedOutside = outside(e); };
    const up = (e: PointerEvent) => { if (pressedOutside && outside(e)) d.close(); };
    d.addEventListener("pointerdown", down);
    d.addEventListener("pointerup", up);
    return () => { d.removeEventListener("pointerdown", down); d.removeEventListener("pointerup", up); };
  }, []);

  // The words apply a moment after the teacher stops typing, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => { setAsked(text); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (source !== "library") return;
    let stale = false;
    api<Course[]>("/api/v1/library/courses?grade=" + grade)
      .then((list) => { if (!stale) setCourses(list); })
      .catch(() => { if (!stale) setCourses([]); });
    return () => { stale = true; };
  }, [grade, source]);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError(null);
    api<PickerPage>(pickerUrl({ source, grade, course, standard, type, text: asked, exclude: quizId, page }))
      .then((got) => {
        if (stale) return;
        setFound((before) => (page === 0 ? got.questions : [...before, ...got.questions]));
        setMore(got.more);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (stale) return;
        if (page === 0) setFound([]);
        setMore(false);
        setError(e instanceof ApiError ? e.message : "IS Quiz could not load the questions. Check your connection and try again.");
        setLoading(false);
      });
    return () => { stale = true; };
  }, [source, grade, course, standard, type, asked, page, quizId]);

  const tickedIds = useMemo(() => new Set(ticked.map((t) => t.questionId)), [ticked]);
  const types = source === "library" ? LIBRARY_TYPES : ALL_TYPES;

  function narrow(change: () => void) {
    change();
    setPage(0);
  }

  function toggle(item: PickerItem) {
    setTicked((list) => (list.some((t) => t.questionId === item.questionId)
      ? list.filter((t) => t.questionId !== item.questionId) : [...list, item]));
  }

  function add() {
    onAdd(ticked.slice(0, left));
    dialog.current?.close();
  }

  const over = ticked.length > left;
  return (
    <dialog ref={dialog} className="qpick" aria-labelledby={titleId} onClose={onClose}
            {...({ closedby: "any" } as Record<string, string>)}>
      <header className="qpick-head">
        <div>
          <h2 id={titleId}>{say("Pick ready questions")}</h2>
          <p className="muted">{say("Tick the questions you want. Each one is added as your own copy, so you can change it.")}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" aria-label={say("Close")} onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="qpick-body">
        <div className="qpick-sources" role="group" aria-label={say("Where to look")}>
          {PICKER_SOURCES.map((s) => (
            <button key={s.id} type="button" aria-pressed={source === s.id} className={source === s.id ? "on" : undefined}
                    onClick={() => narrow(() => { setSource(s.id); setType(""); })}>
              {say.known(s.label)}
            </button>
          ))}
        </div>

        <div className="qpick-filters">
          <div className="field qpick-search">
            <label htmlFor={id + "-q"}>{say("Search the questions")}</label>
            <span className="qpick-search-box">
              <Search aria-hidden="true" />
              <input id={id + "-q"} type="search" value={text} maxLength={100} placeholder={say("e.g. fractions")}
                     autoComplete="off" onChange={(e) => setText(e.target.value)} />
            </span>
          </div>
          {source === "library" && (
            <>
              <div className="field">
                <label htmlFor={id + "-grade"}>{say("Grade")}</label>
                <select id={id + "-grade"} value={grade} onChange={(e) => narrow(() => { setGrade(Number(e.target.value)); setCourse(""); })}>
                  {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g, say)}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor={id + "-course"}>{say("Course")}</label>
                <select id={id + "-course"} value={course} onChange={(e) => narrow(() => setCourse(e.target.value))}>
                  <option value="">{say("All courses")}</option>
                  {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
                </select>
              </div>
            </>
          )}
          <StandardFilter id={id + "-standard"} value={standard} grade={source === "library" ? grade : null}
                          onCommit={(code) => narrow(() => setStandard(code))} />
          <div className="field">
            <label htmlFor={id + "-type"}>{say("Question type")}</label>
            <select id={id + "-type"} value={type} onChange={(e) => narrow(() => setType(e.target.value as QType | ""))}>
              <option value="">{say("All types")}</option>
              {types.map((t) => <option key={t} value={t}>{say.known(QTYPE_LABEL[t])}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <p className="sr-only" role="status">
          {loading ? say("Loading the questions…") : say("{n} questions shown.", { n: found.length })}
        </p>
        {!error && !loading && found.length === 0 && (
          <p className="qpick-none">
            {source === "library" ? say("No questions match. Try fewer words, another course or another grade.")
              : source === "mine" ? say("No questions match in your other quizzes.")
              : say("No questions match in quizzes your colleagues shared.")}
          </p>
        )}
        <ul className="qpick-list">
          {found.map((item) => {
            const q = picked(item);
            const has = alreadyIn(questions, item);
            const on = tickedIds.has(item.questionId);
            const answer = answerLine(q);
            return (
              <li key={item.questionId} className={on ? "on" : undefined}>
                <label className="qpick-row">
                  <input type="checkbox" checked={on} disabled={has} onChange={() => toggle(item)} />
                  <span className="qpick-text">
                    {q.visual && <span className="qpick-visual" aria-hidden="true">{q.visual}</span>}
                    <MathText text={q.text} />
                  </span>
                </label>
                <div className="qpick-meta">
                  <span className="chip">{say.known(QTYPE_LABEL[q.type])}</span>
                  {q.standard && <span className="chip chip-plain">{q.standard}</span>}
                  {has && <span className="chip chip-ok">{say("Already in this quiz")}</span>}
                  <span className="qpick-from">{say("From {quiz}", { quiz: item.quizTitle })}</span>
                </div>
                {(answer || q.explanation) && (
                  <details className="qpick-answer">
                    <summary>{say("Show answer and explanation")}</summary>
                    {answer && <p><strong>{say("Answer:")}</strong> <MathText text={answer} /></p>}
                    {q.explanation && <p><MathText text={q.explanation} /></p>}
                  </details>
                )}
              </li>
            );
          })}
        </ul>
        {loading && <p className="muted qpick-none" aria-hidden="true">{say("Loading the questions…")}</p>}
        {more && !loading && (
          <button type="button" className="btn btn-block" onClick={() => setPage((p) => p + 1)}>{say("Show more questions")}</button>
        )}
      </div>

      <footer className="qpick-foot">
        {over && (
          <p className="hint hint-danger" role="alert">
            {say("A quiz holds 100 questions. This quiz has room for {n} more, so untick some.", { n: left })}
          </p>
        )}
        <div className="qpick-actions">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>{say("Cancel")}</button>
          <button type="button" className="btn btn-primary" disabled={ticked.length === 0 || over} onClick={add}>
            {ticked.length === 0 ? say("Tick questions to add them")
              : ticked.length === 1 ? say("Add 1 question to my quiz")
              : say("Add {n} questions to my quiz", { n: ticked.length })}
          </button>
        </div>
      </footer>
    </dialog>
  );
}
