"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { asksGrades, byArea, gradesMissingCourse, initialSelection, MyCourses } from "@/lib/courses";
import { isIndependent, useMe } from "@/lib/me";

type Step = "grades" | "courses";

/**
 * Choose what you teach. A school teacher first ticks their grades (from the school's grades), then their courses for
 * those grades; a teacher in a personal workspace, or in a one-grade school, goes straight to courses. The grade's core
 * courses (or your earlier choice) start ticked, so one click on the button confirms. Needs at least one course in
 * every grade, which the message says when one is missing.
 */
export function CoursePicker({ title, intro, buttonLabel, onSaved, onLoaded }: {
  title: string;
  intro: string;
  buttonLabel: string;
  onSaved: (mine: MyCourses) => void;
  /** Called with what was loaded, so a page can decide whether to show the picker at all. */
  onLoaded?: (mine: MyCourses) => void;
}) {
  const me = useMe();
  const [mine, setMine] = useState<MyCourses | null>(null);
  const [step, setStep] = useState<Step>("courses");
  const [grades, setGrades] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const ask = mine != null && asksGrades(mine, isIndependent(me));

  useEffect(() => {
    api<MyCourses>("/api/v1/courses/mine").then((raw) => {
      // An API one release behind sends neither list: every grade counts, as before grades were personal.
      const m = { ...raw, schoolGrades: raw.schoolGrades ?? raw.grades.map((g) => g.grade), teachGrades: raw.teachGrades ?? [] };
      setMine(m);
      setPicked(initialSelection(m));
      // Nothing chosen yet: start from the teacher's own grade when the school sent one.
      setGrades(new Set(m.teachGrades.length > 0 ? m.teachGrades
        : me.grade != null && m.schoolGrades.includes(me.grade) ? [me.grade] : []));
      if (asksGrades(m, isIndependent(me)) && m.teachGrades.length === 0) setStep("grades");
      onLoaded?.(m);
    }).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the courses for your grades."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After moving between the steps, put the keyboard and screen reader on the new step's heading.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  function go(next: Step) {
    moved.current = true;
    setError(null);
    setStep(next);
  }

  function toggleGrade(g: number) {
    const next = new Set(grades);
    if (!next.delete(g)) next.add(g);
    setGrades(next);
    setError(null);
  }

  function toggle(id: string) {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
    setError(null);
  }

  async function saveGrades() {
    if (grades.size === 0) {
      setError("Tick at least one grade you teach.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const m = await api<MyCourses>("/api/v1/courses/mine/grades", { method: "PUT", body: { grades: [...grades] } });
      setMine(m);
      setPicked(initialSelection(m));
      go("courses");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save your grades. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function save() {
    if (!mine) return;
    const missing = gradesMissingCourse(mine, picked);
    if (missing.length > 0) {
      setError("Choose at least one course for " + missing.map(gradeLabel).join(", ") + ".");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<MyCourses>("/api/v1/courses/mine", { method: "PUT", body: { courseIds: [...picked] } }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save your courses. Check your connection and try again.");
    }
    setBusy(false);
  }

  if (mine && mine.schoolGrades.length === 0) {
    return (
      <div className="alert alert-warning">
        {isIndependent(me) ? "Choose the grades you teach first, then pick your courses."
          : "Your school's IS Quiz admin has not chosen the school's grades yet. Once they do, you can pick your grades and courses here."}
      </div>
    );
  }
  const onGrades = ask && step === "grades";
  return (
    <section className="card stack course-picker" aria-labelledby="course-picker-title">
      {ask && (
        <nav aria-label="Setup steps">
          <ol className="setup-steps" role="list">
            <li aria-current={onGrades ? "step" : undefined} className={onGrades ? undefined : "done"}>
              <span className="setup-num" aria-hidden="true">{onGrades ? "1" : "✓"}</span>
              Your grades{!onGrades && <span className="sr-only"> (done)</span>}
            </li>
            <li aria-current={onGrades ? undefined : "step"}>
              <span className="setup-num" aria-hidden="true">2</span>
              Your courses
            </li>
          </ol>
        </nav>
      )}
      <div>
        <h2 id="course-picker-title" ref={heading} tabIndex={-1} style={{ margin: 0 }}>
          {onGrades ? "Which grades do you teach?" : title}
        </h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>
          {onGrades
            ? "Tick your grades at " + me.school.name + ". Next you choose courses for these grades only. You can change this any time under My courses."
            : intro}
          {!onGrades && mine?.schoolList && !isIndependent(me) && " Your school's admin chose the courses of each grade."}
        </p>
      </div>
      {!mine && !error && <p className="muted" aria-live="polite">Loading the courses for your grades…</p>}

      {mine && onGrades && (
        <fieldset className="grade-tiles">
          <legend className="sr-only">Grades you teach</legend>
          {mine.schoolGrades.map((g) => {
            const on = grades.has(g);
            return (
              <label key={g} className={on ? "on" : undefined}>
                <input type="checkbox" name="grades" value={g} checked={on} onChange={() => toggleGrade(g)} />
                {gradeLabel(g)}
              </label>
            );
          })}
        </fieldset>
      )}

      {mine && !onGrades && ask && (
        <div className="row setup-summary">
          <span>You teach <strong>{mine.grades.map((g) => gradeLabel(g.grade)).join(", ")}</strong>.</span>
          <button className="btn btn-light btn-sm" type="button" onClick={() => go("grades")} disabled={busy}>Change grades</button>
        </div>
      )}
      {mine && !onGrades && mine.grades.map((g) => (
        <fieldset key={g.grade} className="course-grade">
          <legend>{gradeLabel(g.grade)}</legend>
          {byArea(g.courses).map(([area, items]) => (
            <div key={area} className="course-area">
              <h3>{area}</h3>
              <div className="checks">
                {items.map((c) => {
                  const on = picked.has(c.courseId);
                  return (
                    <label key={c.courseId} className={on ? "on" : undefined}>
                      <input type="checkbox" checked={on} onChange={() => toggle(c.courseId)} />
                      {c.name}
                      {c.quizzes === 0 && <span className="muted course-note"> · No ready quizzes yet</span>}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          {(g.own ?? []).length > 0 && (
            <div className="course-own">
              <h3>{isIndependent(me) ? "Your own courses" : "Your school's own courses"}</h3>
              <ul className="sc-own">
                {(g.own ?? []).map((o) => (
                  <li key={o.name}>
                    <div>
                      <strong>{o.name}</strong> <span className="chip sc-chip">{o.subjectArea}</span>
                      {o.brief && <p>{o.brief}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </fieldset>
      ))}

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {mine && onGrades && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn btn-primary" type="button" onClick={saveGrades} disabled={busy}>
            {busy ? "Saving…" : "Next: choose courses"}
          </button>
          {mine.teachGrades.length > 0 && (
            <button className="btn btn-light" type="button" onClick={() => go("courses")} disabled={busy}>Back to courses</button>
          )}
          <span className="muted" aria-live="polite">{grades.size} {grades.size === 1 ? "grade" : "grades"} ticked</span>
        </div>
      )}
      {mine && !onGrades && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn btn-primary" type="button" onClick={save} disabled={busy}>
            {busy ? "Saving…" : buttonLabel}
          </button>
          <span className="muted" aria-live="polite">{picked.size} {picked.size === 1 ? "course" : "courses"} chosen</span>
        </div>
      )}
    </section>
  );
}
