"use client";

import Link from "next/link";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { AssignmentSummary } from "@/lib/assignments";
import { useSay } from "@/lib/say";
import { type Course, courseProblem, lockedText, MAX_STEPS, nextText, orderText, progressText } from "@/lib/courseSequence";

/** Gap 53, for a student: the courses their class assignments belong to, each step done or not, and the next one. */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function MyCourses({ heading = "My courses" }: { heading?: string } = {}) {
  const say = useSay();
  const id = useId();
  const [list, setList] = useState<Course[] | null>(null);
  useEffect(() => {
    api<Course[]>("/api/v1/course-sequences/for-me").then(setList).catch(() => setList([]));
  }, []);
  if (!list || list.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say.known(heading)}</h2>
      {list.map((c) => (
        <div key={c.courseId} className="stack">
          <strong>{c.title}</strong> <span className="muted">{progressText(c, say)}</span>
          <ol>
            {c.steps.map((s, i) => (
              <li key={s.assignmentId}>
                {s.done ? <span>{s.title} <span className="chip chip-ok">{say("Done")}</span></span>
                  : s.pastDue ? <span className="muted">{s.title} <span className="chip">{say("Past due")}</span></span>
                  : s.locked ? <span className="muted">{s.title} <span className="chip">{say("Locked")}</span> {lockedText(c, i, say)}</span>
                  : <Link href={"/a/" + s.code}>{s.title}{i === c.next && <span className="badge"> {say("Next")}</span>}</Link>}
              </li>
            ))}
          </ol>
          <p className="muted">{nextText(c, say)}</p>
        </div>
      ))}
    </section>
  );
}

/** Gap 53, for a teacher: put some of your assignments in order as a course, and see or delete your courses. */
export function TeacherCourses({ assignments }: { assignments: AssignmentSummary[] }) {
  const say = useSay();
  const id = useId();
  const [courses, setCourses] = useState<Course[]>([]);
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  // Part run P3: each step opens when the one before is finished.
  const [inOrder, setInOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => api<Course[]>("/api/v1/course-sequences/mine").then(setCourses).catch(() => setCourses([]));
  useEffect(() => { void load(); }, []);
  const toggle = (aid: string) => setPicked((p) => p.includes(aid) ? p.filter((x) => x !== aid) : p.length < MAX_STEPS ? [...p, aid] : p);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    const problem = courseProblem(title, picked);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/course-sequences", { method: "POST", body: { title: title.trim(), assignmentIds: picked, inOrder } });
      setTitle(""); setPicked([]); setInOrder(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not make that course.");
    } finally {
      setBusy(false);
    }
  }
  async function switchOrder(c: Course) {
    try {
      await api("/api/v1/course-sequences/" + c.courseId + "/in-order", { method: "PUT", body: { on: !c.inOrder } });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not change that course.");
    }
  }
  async function remove(courseId: string) {
    try {
      await api("/api/v1/course-sequences/" + courseId, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not delete that course.");
    }
  }
  if (assignments.length < 2 && courses.length === 0) return null;
  return (
    <details className="card stack">
      <summary><strong>{say("Courses")}</strong> <span className="muted">{say("(several assignments in order)")}</span></summary>
      {courses.map((c) => (
        <div key={c.courseId} className="row" style={{ gap: 8, justifyContent: "space-between" }}>
          <span><strong>{c.title}</strong> <span className="muted">{c.steps.map((s) => s.title).join(" → ")}</span>
            <br /><span className="hint">{say.known(orderText(c))}</span></span>
          <label className="check">
            <input type="checkbox" checked={!!c.inOrder} onChange={() => void switchOrder(c)} />
            <span>{say("In order")}<span className="sr-only">{" "}{say("for the course {title}", { title: c.title })}</span></span>
          </label>
          <button type="button" className="btn btn-light" onClick={() => void remove(c.courseId)}>{say("Delete")}<span className="sr-only">{" "}{say("the course {title}", { title: c.title })}</span></button>
        </div>
      ))}
      {assignments.length >= 2 && (
        <form className="stack" onSubmit={make}>
          <FloatingInput id={id + "-t"} label={say("Course title")} type="text" maxLength={120}
                         value={title} onChange={(e) => setTitle(e.target.value)} />
          <fieldset className="stack" style={{ border: 0, padding: 0 }}>
            <legend>{say("Tick the assignments in the order students should do them")}</legend>
            {assignments.map((a) => (
              <label key={a.assignmentId} className="check">
                <input type="checkbox" checked={picked.includes(a.assignmentId)} onChange={() => toggle(a.assignmentId)} />
                <span>{a.title}{picked.includes(a.assignmentId) && <b>{" "}{say("· step {assignmentId}", { assignmentId: picked.indexOf(a.assignmentId) + 1 })}</b>}</span>
              </label>
            ))}
          </fieldset>
          <label className="check">
            <input type="checkbox" checked={inOrder} onChange={(e) => setInOrder(e.target.checked)} />
            <span>{say("In order: a step opens only when the one before is finished")}</span>
          </label>
          {error && <p className="hint hint-danger" role="alert">{say.known(error)}</p>}
          <button type="submit" className="btn" disabled={busy}>{busy ? say("Making…") : say("Make the course")}</button>
        </form>
      )}
    </details>
  );
}
