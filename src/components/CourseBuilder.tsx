"use client";

import "@/theme/courses.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, BookOpen, ClipboardList, FileText, ListChecks, Plus, StickyNote, Video, X } from "lucide-react";
import { StepFacts } from "@/components/TeacherCourseList";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { AssignmentSummary } from "@/lib/assignments";
import { groupName, myGroups } from "@/lib/classGroups";
import type { QuizSummary } from "@/lib/content";
import {
  type BuilderStep, classIsSettled, courseAddress, courseBody, type CourseDraft, draftOf, draftProblem, EMPTY_COURSE, forgetCourse, gradeOfClass,
  isSet, isStoryStep, keepCourse, keptCourse, moved, newStep, stepOfAssignment, titleOf, withNewVersion, withQuizzesNow, withStep, COURSES_ON_HOME,
} from "@/lib/courseBuilder";
import { type Course, MAX_STEPS } from "@/lib/courseSequence";
import { isIndependent, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";

const QUIZZES = "/api/v1/content/quizzes/";

/**
 * One screen to make or change a course: its title, class, order and steps. Nothing is saved until "Save course", which
 * saves all of it or nothing. What is typed is kept in this tab, so a teacher can go and write a story for it and come back.
 */
export function CourseBuilder({ courseId }: { courseId: string | null }) {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [draft, setDraft] = useState<CourseDraft | null>(null);
  const [cameBack, setCameBack] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [movedTo, setMovedTo] = useState("");
  const [confirm, confirmDialog] = useConfirm();
  const details = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async (useKept: boolean) => {
    setLoadError(null);
    try {
      const [mine, shared, courses] = await Promise.all([
        api<QuizSummary[]>(QUIZZES + "mine"), api<QuizSummary[]>(QUIZZES + "shared"),
        courseId ? api<Course[]>("/api/v1/course-sequences/mine") : Promise.resolve([]),
      ]);
      const all = [...mine, ...shared];
      setQuizzes(all);
      const kept = useKept ? keptCourse() : null;
      const saved = courses.find((c) => c.courseId === courseId);
      if (courseId && !saved) throw new ApiError(404, "not_found", "That course was not found. It may have been deleted.");
      const opened = kept && kept.courseId === courseId && kept.teacherId === me.userId ? kept : saved ? draftOf(saved) : EMPTY_COURSE;
      setCameBack(opened === kept);
      setDraft({ ...opened, teacherId: me.userId, steps: withQuizzesNow(opened.steps, all) });
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not open the course builder. Check your internet connection and try again.");
    }
  }, [courseId, me.userId]);
  useEffect(() => { void load(true); }, [load]);

  function change(patch: Partial<CourseDraft>) {
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    keepCourse(next);
    setError(null);
  }

  function add(step: BuilderStep) {
    if (!draft) return;
    change(withStep(draft, step));
    setOpenKey(step.key);
    setAdding(false);
  }

  function open(key: string) {
    setOpenKey(key);
    // On a phone the open step is below the list.
    requestAnimationFrame(() => details.current?.focus());
  }

  function move(index: number, by: -1 | 1) {
    if (!draft) return;
    const steps = moved(draft.steps, index, by);
    if (steps === draft.steps) return;
    change({ steps });
    setMovedTo(say("{title} is now step {n} of {total}", { title: titleOf(draft.steps[index]), n: index + by + 1, total: steps.length }));
  }

  async function startOver() {
    if (!(await confirm({ title: "Leave these changes?", message: "What you changed since the course was last saved is lost.", confirmLabel: "Leave them", danger: true }))) return;
    forgetCourse();
    setOpenKey(null);
    void load(false);
  }

  async function save() {
    if (!draft) return;
    const problem = draftProblem(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api("/api/v1/course-sequences" + (courseId ? "/" + courseId : ""), { method: courseId ? "PUT" : "POST", body: courseBody(draft) });
      forgetCourse();
      toast(say("The course is saved."));
      router.push(COURSES_ON_HOME);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The course was not saved. Everything you chose is still here. Check your internet connection and try again.");
      setSaving(false);
    }
  }

  if (isIndependent(me) || !me.courseBuilder) {
    return <p className="card muted">{say(isIndependent(me)
      ? "Courses are for signed-in students, and a personal workspace has no student accounts. Share your stories one by one with a link instead."
      : "The course builder isn't switched on yet. You can make a course from your assignments on your home page.")}</p>;
  }
  if (loadError) return <ErrorState message={say.known(loadError)} onRetry={() => void load(true)} />;
  if (!draft || !quizzes) return <LoadingState label={say("Opening the course builder")} />;
  const openStep = draft.steps.find((s) => s.key === openKey) ?? null;
  const settled = classIsSettled(draft);
  const mine = myGroups(me);
  const setFor = draft.steps.find((s) => isSet(s) && s.set.forTeacher?.classCode === draft.classCode);
  const groups = draft.classCode && !me.classes.includes(draft.classCode)
    ? [...mine, { code: draft.classCode, name: setFor && isSet(setFor) && setFor.set.forTeacher ? groupName(setFor.set.forTeacher) : draft.classCode }] : mine;

  return (
    <div className="stack cb">
      <PageHeader crumbs={[{ href: COURSES_ON_HOME, label: "Assignments" }]} title={say(courseId ? "Edit your course" : "Make a course")}
                  description={say("Put stories, videos, documents and quizzes in order. Your class does them step by step.")}
                  action={courseId ? <Link className="btn btn-light" href={courseAddress(courseId) + "/try"}>{say("Try the course")}</Link> : undefined} />
      {cameBack && (
        <div className="alert qpick-note">
          <span>{say("Your course is as you left it. It is not saved yet.")}</span>
          <button type="button" className="btn btn-light" onClick={() => void startOver()}>{say("Start over")}</button>
        </div>
      )}
      <div className="card stack">
        <FloatingInput id="cb-title" label={say("Course title")} type="text" maxLength={120} required value={draft.title}
                       onChange={(e) => change({ title: e.target.value })} />
        {me.classes.length > 0 || settled ? (
          <FloatingSelect id="cb-class" label={say("Batch")} value={draft.classCode} disabled={settled} aria-describedby="cb-class-hint"
                          onChange={(e) => change({ classCode: e.target.value })}>
            <option value="">{say("Choose a batch…")}</option>
            {groups.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
          </FloatingSelect>
        ) : (
          <FloatingInput id="cb-class" label={say("Batch")} type="text" maxLength={40} value={draft.classCode} aria-describedby="cb-class-hint"
                         onChange={(e) => change({ classCode: e.target.value })} />
        )}
        <p className="hint" id="cb-class-hint">{settled ? say("The batch can't be changed: a step is already set for it.") : say("Only signed-in students of this batch do the course.")}</p>
        <label className="check">
          <input type="checkbox" checked={draft.inOrder} onChange={(e) => change({ inOrder: e.target.checked })} />
          <span>{say("In order: a step opens only when the one before is finished")}</span>
        </label>
      </div>

      <div className="cb-panes">
        <section className="card stack" aria-labelledby="cb-steps">
          <h2 id="cb-steps">{say("Steps")}</h2>
          {draft.steps.length === 0 && <p className="muted">{say("No steps yet. Add the first one.")}</p>}
          <ol className="cb-steps">
            {draft.steps.map((step, i) => {
              const title = titleOf(step);
              return (
                <li key={step.key}>
                  <button type="button" className="cb-open" aria-pressed={step.key === openKey} onClick={() => open(step.key)}>
                    <span className="course-mark" aria-hidden="true">{i + 1}</span>
                    <span className="course-words">
                      <span>{title}</span>
                      {isSet(step) ? <StepFacts step={step.set} /> : (
                        <span className="course-chips">
                          <span className="chip">{isStoryStep(step) ? say("Story") : say("Quiz")}</span>
                          <span className={step.unpublished ? "chip chip-warn" : "chip chip-new"}>{step.unpublished ? say("Publish it first") : say("New")}</span>
                        </span>
                      )}
                    </span>
                  </button>
                  <button type="button" className="btn btn-icon cb-move" aria-disabled={i === 0} aria-label={say("Move {title} up", { title })} onClick={() => move(i, -1)}><ArrowUp aria-hidden="true" /></button>
                  <button type="button" className="btn btn-icon cb-move" aria-disabled={i === draft.steps.length - 1} aria-label={say("Move {title} down", { title })} onClick={() => move(i, 1)}><ArrowDown aria-hidden="true" /></button>
                </li>
              );
            })}
          </ol>
          <p className="sr-only" role="status">{movedTo}</p>
          {draft.steps.length < MAX_STEPS ? (
            <button type="button" className="btn btn-light btn-block" onClick={() => setAdding(true)}><Plus aria-hidden="true" />{say("Add a step")}</button>
          ) : <p className="hint">{say("A course has at most 10 steps. A story can hold many pages.")}</p>}
        </section>

        <section className="card stack" aria-labelledby="cb-step">
          <h2 id="cb-step" ref={details} tabIndex={-1}>{openStep ? titleOf(openStep) : say("Choose a step")}</h2>
          {openStep ? (
            <StepDetails key={openStep.key} step={openStep} mine={quizzes.some((q) => !isSet(openStep) && q.quizId === openStep.quizId && q.ownerUserId === me.userId)}
                         onNewVersion={async (step) => {
                           const sure = await confirm({
                             title: "Use the new version?", confirmLabel: "Use the new version",
                             message: "Students who finished this step have it to do again. Their results so far are kept. It happens when you save the course.",
                           });
                           if (sure) change({ steps: withNewVersion(draft.steps, step) });
                         }}
                         onRestored={(step) => change({ steps: draft.steps.map((s) => (s === step && isSet(s) && s.set.forTeacher ? { ...s, set: { ...s.set, forTeacher: { ...s.set.forTeacher, inTrash: false } } } : s)) })}
                         onRemove={() => { change({ steps: draft.steps.filter((s) => s !== openStep) }); setOpenKey(null); details.current?.focus(); }} />
          ) : <p className="muted">{say("Open a step to change it, or add a new one.")}</p>}
        </section>
      </div>

      <div className="cb-save">
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <div className="row">
          <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void save()}>{saving ? say("Saving…") : say("Save course")}</button>
          <span className="hint">{say("Students see nothing until you save.")}</span>
        </div>
      </div>
      {adding && (
        <AddStep draft={draft} quizzes={quizzes} onAdd={add} onClose={() => setAdding(false)}
                 onMade={(step) => { keepCourse(withStep(draft, step)); router.push("/teacher/quiz/" + step.quizId + "/edit?course=1"); }}
                 onDocument={() => { keepCourse(draft); router.push("/teacher/quiz/document?course=1"); }} />
      )}
      {confirmDialog}
    </div>
  );
}

/** The step that is open: what it is, what needs doing about it, and taking it out. */
function StepDetails({ step, mine, onNewVersion, onRestored, onRemove }: {
  step: BuilderStep;
  mine: boolean;
  onNewVersion: (step: Extract<BuilderStep, { set: unknown }>) => void;
  onRestored: (step: BuilderStep) => void;
  onRemove: () => void;
}) {
  const say = useSay();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const facts = isSet(step) ? step.set.forTeacher : null;

  async function restore() {
    if (!facts?.quizId) return;
    setBusy(true);
    setError(null);
    try {
      await api(QUIZZES + facts.quizId + "/restore", { method: "POST" });
      onRestored(step);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not restore it. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      {!isSet(step) && (
        <p>{step.replaces ? say("The newest version is set when you save. The step it replaces is closed, and its results are kept.")
          : step.unpublished ? say("It is not published yet. Open it, publish it, then come back here.")
          : say("It is set for the class when you save the course.")}</p>
      )}
      {facts?.inTrash && (
        <div className="alert">
          <p>{say("It is in your trash. Students can still do this step.")}</p>
          <button type="button" className="btn btn-light" disabled={busy} onClick={() => void restore()}>{say("Restore")}</button>
        </div>
      )}
      {facts?.newVersion && isSet(step) && (
        <div className="alert">
          <p>{say("You published a newer version. This step still has the one before.")}</p>
          <button type="button" className="btn btn-light" onClick={() => onNewVersion(step)}>{say("Use the new version")}</button>
        </div>
      )}
      {facts?.closed && <p>{say("You closed it, so students no longer see this step.")}</p>}
      {facts && <p>{facts.classSize ? say("{n} of {total} finished", { n: facts.finished, total: facts.classSize }) : say("{n} finished", { n: facts.finished })}</p>}
      {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
      <div className="row">
        {isSet(step) ? <Link className="btn btn-light" href={"/teacher/assignments/" + step.set.assignmentId}>{say("Results")}</Link>
          : mine && <Link className="btn btn-light" href={"/teacher/quiz/" + step.quizId + "/edit?course=1"}>{isStoryStep(step) ? say("Edit the story") : say("Edit the quiz")}</Link>}
        <button type="button" className="btn btn-light" onClick={onRemove}>{say("Take this step out")}</button>
      </div>
      {isSet(step) && <p className="hint">{say("Taken out, it stays an ordinary assignment with its results.")}</p>}
    </>
  );
}

type Adding = "KIND" | "STORY" | "QUIZ" | "ASSIGNMENT" | "NEW_STORY" | "VIDEO" | "PAGE";

/** "Add a step": what kind, then which one, or a name for a new one. */
function AddStep({ draft, quizzes, onAdd, onMade, onDocument, onClose }: {
  draft: CourseDraft;
  quizzes: QuizSummary[];
  onAdd: (step: BuilderStep) => void;
  onMade: (step: ReturnType<typeof newStep>) => void;
  onDocument: () => void;
  onClose: () => void;
}) {
  const say = useSay();
  const me = useMe();
  const dialog = useRef<HTMLDialogElement>(null);
  const [adding, setAdding] = useState<Adding>("KIND");
  const [words, setWords] = useState("");
  const [name, setName] = useState("");
  const [assignments, setAssignments] = useState<AssignmentSummary[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { dialog.current?.showModal(); }, []);

  function choose(next: Adding) {
    setAdding(next);
    setError(null);
    setWords("");
    if (next === "ASSIGNMENT" && !assignments) {
      api<AssignmentSummary[]>("/api/v1/assignments/mine").then(setAssignments)
        .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your assignments."));
    }
  }

  async function make() {
    setBusy(true);
    setError(null);
    const group = myGroups(me).find((g) => g.code === draft.classCode);
    try {
      const { quizId } = await api<{ quizId: string }>("/api/v1/content/quizzes", {
        method: "POST", body: { title: name.trim(), subject: "Other", grade: group?.grade ?? gradeOfClass(group?.name ?? draft.classCode), courseId: null, kind: "STORY" },
      });
      onMade(newStep({ quizId, title: name.trim(), kind: "STORY", versionId: null }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not make it. Please try again.");
      setBusy(false);
    }
  }

  const has = (title: string) => title.toLowerCase().includes(words.trim().toLowerCase());
  const ready = quizzes.filter((q) => q.versionId !== null && (adding === "STORY") === (q.kind === "STORY") && has(q.title));
  const inCourse = new Set(draft.steps.flatMap((s) => (isSet(s) ? [s.set.assignmentId] : [])));
  const setBefore = (assignments ?? []).filter((a) => a.classCode && a.closedAt === null && (!draft.classCode || a.classCode === draft.classCode)
    && !inCourse.has(a.assignmentId) && has(a.title));
  const naming = adding === "NEW_STORY" || adding === "VIDEO" || adding === "PAGE";

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="add-step" onClose={onClose}>
      <div className="dialog-body stack">
        <div className="row course-list-head">
          <h1 id="add-step">{say("Add a step")}</h1>
          <button type="button" className="btn btn-icon" aria-label={say("Close")} onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
        </div>
        {adding === "KIND" && (
          <div className="cb-kinds">
            {me.stories && <button type="button" className="btn btn-light" onClick={() => choose("STORY")}><BookOpen aria-hidden="true" />{say("Story")}</button>}
            {me.stories && <button type="button" className="btn btn-light" onClick={() => choose("VIDEO")}><Video aria-hidden="true" />{say("Video")}</button>}
            {me.stories && <button type="button" className="btn btn-light" onClick={onDocument}><FileText aria-hidden="true" />{say("Document (PDF)")}</button>}
            {me.stories && <button type="button" className="btn btn-light" onClick={() => choose("PAGE")}><StickyNote aria-hidden="true" />{say("Page to read")}</button>}
            <button type="button" className="btn btn-light" onClick={() => choose("QUIZ")}><ListChecks aria-hidden="true" />{say("Quiz")}</button>
            <button type="button" className="btn btn-light" onClick={() => choose("ASSIGNMENT")}><ClipboardList aria-hidden="true" />{say("An assignment already set")}</button>
          </div>
        )}
        {(adding === "STORY" || adding === "QUIZ" || adding === "ASSIGNMENT") && (
          <>
            {adding === "STORY" && <button type="button" className="btn btn-primary" onClick={() => choose("NEW_STORY")}><Plus aria-hidden="true" />{say("Write a new story")}</button>}
            <FloatingInput id="add-step-words" label={say("Search by title")} type="search" value={words} onChange={(e) => setWords(e.target.value)} />
            <ul className="cb-choices">
              {adding === "ASSIGNMENT"
                ? setBefore.map((a) => <li key={a.assignmentId}><button type="button" className="btn btn-light" onClick={() => onAdd(stepOfAssignment(a))}>{a.title} · {groupName(a)}</button></li>)
                : ready.map((q) => <li key={q.quizId}><button type="button" className="btn btn-light" onClick={() => onAdd(newStep(q))}>{q.title}</button></li>)}
            </ul>
            {adding === "ASSIGNMENT" && !assignments && !error && <p role="status">{say("Loading your assignments")}</p>}
            {(adding === "ASSIGNMENT" ? assignments && setBefore.length === 0 : ready.length === 0) && (
              <p className="muted">{adding === "ASSIGNMENT" ? say("No open assignment for this batch.") : adding === "STORY" ? say("No published story here yet.") : say("No published quiz here yet.")}</p>
            )}
          </>
        )}
        {naming && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void make(); }}>
            <FloatingInput id="add-step-name" label={say("Name of the step")} type="text" required maxLength={120} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            {adding === "VIDEO" && <p className="hint">{say("You paste a YouTube link on the next screen. Add a line of text too, for schools where YouTube is blocked.")}</p>}
            <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? say("Creating…") : say("Next: write it")}</button>
          </form>
        )}
        {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
        {adding !== "KIND" && <button type="button" className="btn btn-light" onClick={() => choose(adding === "NEW_STORY" ? "STORY" : "KIND")}>{say("Back")}</button>}
      </div>
    </dialog>
  );
}
