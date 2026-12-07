"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { byArea, gradesMissingCourse, initialSelection, MyCourses } from "@/lib/courses";

/**
 * Choose the courses you teach, grade by grade. The grade's core courses (or your earlier choice) start ticked, so one
 * click on the button confirms. Needs at least one course in every grade, which the button says when one is missing.
 */
export function CoursePicker({ title, intro, buttonLabel, onSaved, onLoaded }: {
  title: string;
  intro: string;
  buttonLabel: string;
  onSaved: (mine: MyCourses) => void;
  /** Called with what was loaded, so a page can decide whether to show the picker at all. */
  onLoaded?: (mine: MyCourses) => void;
}) {
  const [mine, setMine] = useState<MyCourses | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<MyCourses>("/api/v1/courses/mine").then((m) => {
      setMine(m);
      setPicked(initialSelection(m));
      onLoaded?.(m);
    }).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the courses for your grades."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(id: string) {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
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
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save your courses. Please try again.");
    }
    setBusy(false);
  }

  if (mine && mine.grades.length === 0) {
    return <div className="alert alert-warning">Choose the grades you teach first, then pick your courses.</div>;
  }
  return (
    <section className="card stack course-picker" aria-labelledby="course-picker-title">
      <div>
        <h2 id="course-picker-title" style={{ margin: 0 }}>{title}</h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>{intro}</p>
      </div>
      {!mine && !error && <p className="muted" aria-live="polite">Loading the courses for your grades…</p>}
      {mine?.grades.map((g) => (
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
        </fieldset>
      ))}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {mine && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn btn-primary" type="button" onClick={save} disabled={busy || picked.size === 0}>
            {busy ? "Saving…" : buttonLabel}
          </button>
          <span className="muted" aria-live="polite">{picked.size} {picked.size === 1 ? "course" : "courses"} chosen</span>
        </div>
      )}
    </section>
  );
}
