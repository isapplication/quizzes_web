"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { FloatingInput, FloatingSelect, FloatingTextarea } from "@/components/ui/FloatingField";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { byArea, OWN_COURSE, ownCourseProblem, SchoolList, SUBJECT_AREAS } from "@/lib/courses";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";

export default function GradesAndCoursesPage() {
  return (
    <AppFrame>
      <GradesAndCourses />
    </AppFrame>
  );
}

/**
 * The course list of each grade, set by the school's admin (or by a teacher for their own workspace). Tick the courses
 * the grade has, add your own with a short brief, and save once for every grade. Teachers then tick theirs from this list.
 */
function GradesAndCourses() {
  const me = useMe();
  const personal = isIndependent(me);
  const allowed = personal || isSchoolAdmin(me);
  const [list, setList] = useState<SchoolList | null>(null);
  const [grade, setGrade] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState({ name: "", area: "Other", brief: "" });
  const [draftError, setDraftError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    api<SchoolList>("/api/v1/workspace/courses")
      .then((l) => {
        setList(l);
        setGrade(l.grades[0]?.grade ?? null);
      })
      .catch((e: unknown) => setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not load the course list. Check your connection and reload the page."));
  }, [allowed]);

  if (!allowed) {
    return (
      <div className="alert alert-danger">
        Your school&apos;s IS Quiz admin chooses the school&apos;s courses. You tick yours under <Link href="/account/courses">My courses</Link>.
      </div>
    );
  }
  if (!list) {
    return loadError ? <ErrorState message={loadError} /> : <LoadingState rows={5} label="Loading the course list" />;
  }
  if (list.grades.length === 0) {
    return (
      <div className="stack">
        <PageHeader title="Grades and courses" description="Choose your grades first, then the courses of each grade." />
        <div className="alert alert-warning">
          {personal
            ? <>Choose the grades you teach on your <Link href="/home">home page</Link> first.</>
            : <>Choose your school&apos;s grades in <Link href="/admin/setup#grades">Get started, step 4</Link> first.</>}
        </div>
      </div>
    );
  }

  const current = list.grades.find((g) => g.grade === grade) ?? list.grades[0];
  const count = (g: SchoolList["grades"][number]) => g.courses.filter((c) => c.chosen).length + g.own.length;
  const focusName = () => document.getElementById("sc-name")?.focus();

  function change(next: SchoolList["grades"][number]) {
    setList({ ...list!, grades: list!.grades.map((g) => (g.grade === next.grade ? next : g)) });
    setDirty(true);
    setSaved(false);
    setError(null);
  }

  function tick(ids: Set<string>, on: boolean) {
    change({ ...current, courses: current.courses.map((c) => (ids.has(c.courseId) ? { ...c, chosen: on } : c)) });
  }

  function addOwn() {
    const problem = ownCourseProblem(draft.name, draft.brief, current);
    if (problem) {
      setDraftError(problem);
      focusName();
      return;
    }
    change({
      ...current,
      own: [...current.own, { grade: current.grade, name: draft.name.trim().replace(/\s+/g, " "), subjectArea: draft.area, brief: draft.brief.trim() || null }],
    });
    setDraft({ name: "", area: "Other", brief: "" });
    setDraftError(null);
    focusName();
  }

  async function save() {
    const empty = list!.grades.find((g) => count(g) === 0);
    if (empty) {
      setGrade(empty.grade);
      setError("Keep at least one course for " + gradeLabel(empty.grade) + ": tick a course or add one of your own.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const l = await api<SchoolList>("/api/v1/workspace/courses", {
        method: "PUT",
        body: {
          courseIds: list!.grades.flatMap((g) => g.courses.filter((c) => c.chosen).map((c) => c.courseId)),
          own: list!.grades.flatMap((g) => g.own),
        },
      });
      setList(l);
      setDirty(false);
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the course list. Check your connection and try again.");
    }
    setBusy(false);
  }

  const who = personal ? "you" : "your teachers";
  return (
    <div className="stack sc-page">
      <PageHeader title="Grades and courses"
                  description={personal
                    ? "The courses you teach in each grade. Your library and quizzes follow this list."
                    : "The courses each grade has at " + me.school.name + ". Teachers tick their own courses from this list only."} />

      {!list.set && (
        <div className="alert alert-warning" role="note">
          No list is saved yet, so {who} can use every course of {personal ? "your" : "the school's"} grades. Every course
          starts ticked: untick the ones {personal ? "you do" : "your school does"} not teach, add your own, then save.
        </div>
      )}

      <section className="card stack" aria-labelledby="sc-grade-title">
        <div className="sc-head">
          <h2 id="sc-grade-title">Choose a grade</h2>
          {!personal && <Link className="btn btn-light btn-sm" href="/admin/setup#grades">Change the school&apos;s grades</Link>}
        </div>
        <div className="sc-grades" role="group" aria-label="Grades">
          {list.grades.map((g) => (
            <button key={g.grade} type="button" aria-pressed={g.grade === current.grade}
                    className={g.grade === current.grade ? "on" : undefined} onClick={() => { setGrade(g.grade); setDraftError(null); }}>
              <span>{gradeLabel(g.grade)}</span>
              <span className={"sc-count" + (count(g) === 0 ? " none" : "")}>
                {count(g)} {count(g) === 1 ? "course" : "courses"}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="card stack" aria-labelledby="sc-list-title">
        <div className="sc-head">
          <h2 id="sc-list-title">{gradeLabel(current.grade)} courses</h2>
          <div className="row sc-tools">
            <button className="btn btn-light btn-sm" type="button"
                    onClick={() => tick(new Set(current.courses.map((c) => c.courseId)), true)}>Tick all</button>
            <button className="btn btn-light btn-sm" type="button"
                    onClick={() => tick(new Set(current.courses.map((c) => c.courseId)), false)}>Untick all</button>
          </div>
        </div>
        {byArea(current.courses).map(([area, items]) => (
          <fieldset key={area} className="sc-area">
            <legend>{area}</legend>
            <div className="checks">
              {items.map((c) => (
                <label key={c.courseId} className={c.chosen ? "on" : undefined}>
                  <input type="checkbox" name="courses" value={c.courseId} checked={c.chosen}
                         onChange={() => tick(new Set([c.courseId]), !c.chosen)} />
                  {c.name}
                  {c.quizzes > 0 && <span className="sc-ready">{c.quizzes} ready {c.quizzes === 1 ? "quiz" : "quizzes"}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="adm-subsection">
          <h3>{personal ? "Your own courses" : "Your school's own courses"} in {gradeLabel(current.grade)}</h3>
          <p className="muted">
            A course that is not in the list above. The brief tells a teacher what the course is for, before they make a
            quiz for it.
          </p>
          {current.own.length > 0 ? (
            <ul className="sc-own">
              {current.own.map((o) => (
                <li key={o.name}>
                  <div>
                    <strong>{o.name}</strong> <span className="chip sc-chip">{o.subjectArea}</span>
                    {o.brief && <p>{o.brief}</p>}
                  </div>
                  <button className="btn btn-light btn-sm" type="button"
                          onClick={() => change({ ...current, own: current.own.filter((x) => x.name !== o.name) })}>
                    <Trash2 aria-hidden="true" size={16} /> Remove<span className="sr-only"> {o.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="muted">None yet.</p>}

          <form className="sc-add" aria-label={"Add your own course to " + gradeLabel(current.grade)}
                onSubmit={(e) => { e.preventDefault(); addOwn(); }}>
            <div className="form-grid">
              <FloatingInput id="sc-name" name="name" label="Course name" type="text" maxLength={OWN_COURSE.maxName}
                             value={draft.name} aria-invalid={draftError ? true : undefined}
                             aria-describedby={draftError ? "sc-draft-error" : undefined}
                             onChange={(e) => { setDraft({ ...draft, name: e.target.value }); setDraftError(null); }} />
              <FloatingSelect id="sc-area" name="subjectArea" label="Subject area" value={draft.area}
                              onChange={(e) => setDraft({ ...draft, area: e.target.value })}>
                {SUBJECT_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
              </FloatingSelect>
            </div>
            <div className="field">
              <FloatingTextarea id="sc-brief" name="brief" label="Brief (optional): what is this course for?" rows={2}
                                maxLength={OWN_COURSE.maxBrief} value={draft.brief} aria-describedby="sc-brief-hint"
                                onChange={(e) => setDraft({ ...draft, brief: e.target.value })} />
              <p className="hint" id="sc-brief-hint">
                For example: &quot;Spoken English practice for Grade 7, two periods a week.&quot; {draft.brief.length} of {OWN_COURSE.maxBrief} characters.
              </p>
            </div>
            {draftError && <div className="alert alert-danger" role="alert" id="sc-draft-error">{draftError}</div>}
            <div>
              <button className="btn btn-secondary" type="submit"><Plus aria-hidden="true" size={16} /> Add this course</button>
            </div>
          </form>
        </div>
      </section>

      <div className="card sc-save">
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div role="status">
          {saved && (
            <div className="alert alert-success">
              The course list is saved. {personal ? "Your library now follows it." : "Teachers now tick their courses from this list."}
            </div>
          )}
        </div>
        <div className="row sc-save-row">
          <button className="btn btn-primary" type="button" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save the course list"}
          </button>
          <span className="muted">
            {dirty ? "You have changes that are not saved yet." : list.set ? "Everything is saved." : "Nothing is saved yet."}
          </span>
        </div>
      </div>
    </div>
  );
}
