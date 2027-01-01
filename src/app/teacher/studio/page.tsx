"use client";

import { myGroups } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { Check, X } from "lucide-react";
import { FloatingInput, FloatingTextarea } from "@/components/ui/FloatingField";
import { PageLink } from "@/components/PageLink";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useEffect, useId, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { QuestionForm } from "@/components/QuestionForm";
import { api } from "@/lib/api";
import {
  draftKind, draftToEditor, type DraftKind, type Estimate, estimateText, overAllowance, type ReviewItem, SOURCES,
  type SourceKind, sourceProblem, startBody, type StartSettings, sameText, toPublish, withEdit, withNewDrafts, WRITABLE,
} from "@/lib/aiStudio";
import {
  countsFor, exampleOf, FORMAT_WORDS, type FormatId, formatsToShow, getsSolutions, LEVELS, type LevelId, type OfferedFormat, takesSource,
} from "@/lib/aiFormats";
import { gradeLabel } from "@/lib/content";
import { chosenCourses, courseOfQuiz, SUBJECT_AREAS, type MyCourses } from "@/lib/courses";
import { HANDOFF_KEY } from "@/lib/rewriteQuiz";
import { parsePageHandoff } from "@/lib/pageHandoff";
import { useMe } from "@/lib/me";
import { aiEnabled, aiName, type AiStatus, sourceAllowed, visibleSources } from "@/lib/aiSettings";
import { AiOffNotice } from "@/components/AiOffNotice";
import { FormatIcon, FormatPicker, LevelPicker } from "@/components/FormatPicker";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/States";
import type { Passage } from "@/lib/media";
import { draftTypes, useGameFit } from "@/lib/gameFit";
import { useSay } from "@/lib/say";
import { changeType, keyText, missing, QTYPE_HINT, QTYPE_LABEL, type QType, scored } from "@/lib/questionTypes";

interface Draft {
  position: number;
  status: "PASSED" | "DROPPED_FORMAT" | "DROPPED_ANSWER_CHECK";
  detail: string | null;
  question: Record<string, unknown> & { text: string; type: QType; payload?: { passage?: Passage | null } };
  answerFrom?: "FILE" | "AI" | null;
}

interface Run {
  runId: string;
  status: "DRAFTING" | "CHECKING" | "READY" | "FAILED" | "PUBLISHED";
  topic: string;
  grade: number;
  subject: string;
  suggestedTitle: string | null;
  received: number;
  passed: number;
  dropped: number;
  errorMessage: string | null;
  publishedQuizId: string | null;
  drafts: Draft[];
  /** QUIZ, LESSON, or RETEACH (3g: started from a report's hard questions). */
  kind?: DraftKind | "RETEACH";
  sourceKind?: SourceKind;
  sourceTitle?: string | null;
  sourcePages?: number | null;
  sourceUrl?: string | null;
  format?: FormatId;
  level?: LevelId;
  closingQuestion?: Record<string, unknown> | null;
}

/** The course list's last choice: the topic is in none of the teacher's courses, so they pick a subject instead. */
const NO_COURSE = "none";
const LESSON_TYPES: QType[] = [...WRITABLE, "SLIDE"];

export default function StudioPage() {
  return (
    <AppFrame>
      <Suspense>
        <Studio />
      </Suspense>
    </AppFrame>
  );
}

function Studio() {
  const say = useSay();
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const id = useId();
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [chosenFormat, setChosenFormat] = useState<FormatId>("QUIZ");
  const [level, setLevel] = useState<LevelId>("ON_GRADE");
  const [sourceKind, setSourceKind] = useState<SourceKind>("TOPIC");
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [wikipedia, setWikipedia] = useState("");
  const [webAddress, setWebAddress] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [grade, setGrade] = useState(8);
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState("");
  const [myCourses, setMyCourses] = useState<MyCourses | null>(null);
  const [rewrittenCourse, setRewrittenCourse] = useState<string | null>(null);
  const [count, setCount] = useState(10);
  const [classCode, setClassCode] = useState("");
  // Null until the teacher changes the ticks: then the types that suit the course, or the format's usual ones, are ticked.
  const [tickedTypes, setTickedTypes] = useState<QType[] | null>(null);
  const fit = useGameFit();
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [items, setItems] = useState<(ReviewItem & { removed: boolean })[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const seen = useRef<Set<number>>(new Set());

  useEffect(() => {
    api<AiStatus>("/api/v1/ai/status").then(setStatus).catch((e: Error) => setError(e.message));
    api<MyCourses>("/api/v1/courses/mine").then(setMyCourses).catch(() => setMyCourses(null));
  }, []);

  const gradeCourses = chosenCourses(myCourses, grade);

  const formats = formatsToShow(status?.formats);
  const offered = formats.find((f) => f.format === chosenFormat) ?? formats[0];
  const format = offered.format;
  const kind = draftKind(format);
  const example = exampleOf(format);
  const courseTypes = format === "QUIZ" || format === "LESSON" ? draftTypes({ grade, subject }, offered.allowedTypes, fit) : null;
  const types = tickedTypes ?? courseTypes ?? offered.usualTypes;

  function pickFormat(f: OfferedFormat) {
    setChosenFormat(f.format);
    setCount(f.usualCount);
    setTickedTypes(null);
    if (!takesSource(f.format, sourceKind)) setSourceKind(sourceAllowed("PDF", status) ? "PDF" : "TEXT");
    setError(null);
  }

  function pickGrade(g: number) {
    setGrade(g);
    setCourseId("");
    setSubject("");
  }

  function pickCourse(cid: string) {
    setCourseId(cid);
    const c = gradeCourses.find((x) => x.courseId === cid);
    setSubject(c?.subjectArea ?? "");
  }

  // A run started elsewhere ("Re-teach with AI" on a report) opens here for review: ?run=<id>.
  const startedRun = params.get("run");
  useEffect(() => {
    if (!startedRun) return;
    setBusy(true);
    setRun(null);
    setItems([]);
    seen.current = new Set();
    setRunId(startedRun);
  }, [startedRun]);

  // "Rewrite with AI" on a quiz (gaps 55 and 56) opens the studio with that quiz's questions and an instruction filled in.
  // Nothing is sent until the teacher presses Draft; the handoff is read once and then cleared.
  const rewrite = params.get("rewrite");
  useEffect(() => {
    if (!rewrite) return;
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(HANDOFF_KEY);
      window.sessionStorage.removeItem(HANDOFF_KEY);
    } catch { /* storage is off: the form is simply left empty */ }
    if (!raw) return;
    try {
      const h = JSON.parse(raw) as { topic?: unknown; text?: unknown; grade?: unknown; subject?: unknown; course?: unknown; count?: unknown };
      if (typeof h.topic !== "string" || typeof h.text !== "string") return;
      setSourceKind("TEXT");
      setTopic(h.topic.slice(0, 300));
      setText(h.text.slice(0, 20000));
      if (typeof h.grade === "number" && h.grade >= 0 && h.grade <= 12) setGrade(h.grade);
      const area = SUBJECT_AREAS.find((a) => a === h.subject);
      if (area) {
        setCourseId(NO_COURSE);
        setSubject(area);
        if (typeof h.course === "string") setRewrittenCourse(h.course);
      }
      if (typeof h.count === "number") setCount(Math.min(Math.max(Math.round(h.count), 1), 10));
    } catch { /* an unreadable handoff is ignored */ }
  }, [rewrite]);

  // The rewritten quiz's own course is chosen as soon as the teacher's courses are here, if it is one of them.
  useEffect(() => {
    if (!myCourses || !rewrittenCourse) return;
    const same = courseOfQuiz(chosenCourses(myCourses, grade), { subject, course: rewrittenCourse, courseId: null });
    if (same) setCourseId(same.courseId);
    setRewrittenCourse(null);
  }, [myCourses, rewrittenCourse, grade, subject]);

  // The browser extension (gap 62) opens the studio with a page's text after the "#": filled in, never sent until Draft.
  const fromPage = params.get("page");
  useEffect(() => {
    if (!fromPage) return;
    const h = parsePageHandoff(window.location.hash);
    if (!h) return;
    setSourceKind("TEXT");
    setText(h.text);
    setTopic(h.topic);
    window.history.replaceState(null, "", window.location.pathname);
  }, [fromPage]);

  // A source this workspace's AI can't read (photos without a vision model, PDFs) isn't offered.
  useEffect(() => {
    if (status && !sourceAllowed(sourceKind, status)) {
      setSourceKind(takesSource(format, "TOPIC") ? "TOPIC" : "TEXT");
      setFiles([]);
    }
  }, [status, sourceKind]);

  const off = !aiEnabled(status);

  // The cost before drafting (W53), from what the run will be; never the source itself. Not asked while AI is off.
  useEffect(() => {
    if (off) {
      setEstimate(null);
      return;
    }
    const timer = setTimeout(() => {
      api<Estimate>("/api/v1/ai/estimate", {
        method: "POST",
        body: { count, subject, kind, format, sourceKind, textLength: sourceKind === "TEXT" ? text.trim().length : null,
          pages: null, photos: sourceKind === "PHOTOS" ? files.length : null },
      }).then(setEstimate).catch(() => setEstimate(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [count, subject, kind, format, sourceKind, text, files.length, off]);

  // Poll the run while the AI drafts and checks.
  useEffect(() => {
    if (!runId) return;
    let stop = false;
    async function poll() {
      while (!stop) {
        try {
          const r = await api<Run>("/api/v1/ai/drafts/" + runId);
          setRun(r);
          if (r.status === "READY" || r.status === "FAILED" || r.status === "PUBLISHED") {
            // New drafts that passed are kept by default, in the run's order; the teacher removes what they don't want.
            const fresh = r.drafts.filter((d) => d.status === "PASSED" && !seen.current.has(d.position));
            fresh.forEach((d) => seen.current.add(d.position));
            const closing = r.status === "READY" && r.closingQuestion
              ? { position: null, q: draftToEditor(r.closingQuestion), removed: false, closing: true } : null;
            setItems((current) => withNewDrafts(current,
              fresh.map((d) => ({ position: d.position, q: draftToEditor(d.question), removed: false, answerFrom: d.answerFrom })), closing));
            setTitle((t) => t || r.suggestedTitle || "");
            setBusy(false);
            return;
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : "Could not load the drafts.");
          setBusy(false);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    }
    poll();
    return () => {
      stop = true;
    };
  }, [runId, run?.status === "DRAFTING" || run?.status === "CHECKING" ? 1 : 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const problem = sourceProblem(sourceKind, { topic, text, wikipedia, webAddress,
    files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })) })
    ?? (subject ? null : "Choose a course or a subject for this draft.")
    ?? (types.length === 0 ? "Pick at least one kind of question." : null);

  const noAddress = sourceKind === "WEB" && !webAddress.trim();

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (problem) {
      setError(problem);
      if (noAddress) document.getElementById(id + "-web")?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    setRun(null);
    setItems([]);
    setEditing(null);
    seen.current = new Set();
    setTitle("");
    const settings: StartSettings = { format, level, sourceKind, topic, text, wikipedia, webAddress, grade, subject,
      courseId: courseId && courseId !== NO_COURSE ? courseId : null, count,
      classCode: classCode || null, types: kind === "LESSON" ? [...types, "SLIDE"] : types };
    try {
      const r = await api<{ runId: string }>("/api/v1/ai/drafts", { method: "POST", body: startBody(settings, files) });
      setRunId(r.runId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI Studio could not start.");
      setBusy(false);
    }
  }

  async function more() {
    if (!runId || !run) return;
    setError(null);
    setBusy(true);
    try {
      await api("/api/v1/ai/drafts/" + runId + "/more", { method: "POST", body: { count: Math.max(1, run.dropped) } });
      setRun({ ...run, status: "DRAFTING" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not ask for more drafts.");
      setBusy(false);
    }
  }

  async function publish() {
    if (!runId) return;
    setError(null);
    setBusy(true);
    try {
      const r = await api<{ quizId: string }>("/api/v1/ai/drafts/" + runId + "/publish", {
        method: "POST",
        body: { title, questions: items.filter((i) => !i.removed).map(toPublish) },
      });
      router.push("/teacher/quiz/" + r.quizId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The quiz could not be published.");
      setBusy(false);
    }
  }

  function update(index: number, patch: Partial<ReviewItem["q"]>) {
    setItems((now) => withEdit(now, index, patch));
  }

  async function removeText(places: number[]) {
    const ok = await confirm({ title: say("Remove this text and its questions?"),
      message: say("You can put each question back from the list."), confirmLabel: "Remove them", danger: true });
    if (!ok) return;
    setItems((now) => now.map((it, k) => (places.includes(k) ? { ...it, removed: true } : it)));
    setEditing(null);
  }

  function setRemoved(index: number, removed: boolean) {
    setItems((now) => now.map((it, k) => (k === index ? { ...it, removed } : it)));
  }

  function move(index: number, by: number) {
    const to = index + by;
    if (to < 0 || to >= items.length) return;
    setItems((now) => {
      const next = [...now];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
    setEditing(to);
  }

  const working = run && (run.status === "DRAFTING" || run.status === "CHECKING");
  const dropped = run?.drafts.filter((d) => d.status !== "PASSED") ?? [];
  const solutionNotes = run?.drafts.filter((d) => d.status === "PASSED" && d.detail) ?? [];
  const kept = items.filter((i) => !i.removed);
  const fromSource = !!run?.sourceKind && run.sourceKind !== "TOPIC";
  const readingPage = run?.sourceKind === "WEB" && run.status === "DRAFTING" && !run.sourceTitle;
  const runSubject = run?.subject ?? subject;
  const unfinished = kept.map((i) => missing(i.q)).find((m) => m) ?? null;
  const lessonRun = run?.kind === "LESSON";

  /** The text a run of questions is about, once, before the first of them; gone when all of them are removed. */
  function textAt(index: number) {
    const passage = items[index].q.payload.passage;
    const places = sameText(items, index);
    const left = places.filter((k) => !items[k].removed).length;
    if (!passage?.text || places[0] !== index || left === 0) return null;
    return (
      <li className="review-text">
        <PassageText passage={passage} />
        <div className="row">
          <span className="muted">{left === 1 ? say("For the next question") : say("For the next {n} questions", { n: left })}</span>
          <span className="spacer" />
          {left > 1 && <button className="btn btn-light" onClick={() => removeText(places)}>{say("Remove text and questions")}</button>}
        </div>
      </li>
    );
  }

  const typesOnShow = format === "QUIZ" || format === "LESSON";
  const typePick = (
    <fieldset className="type-pick">
      <legend>{kind === "LESSON" ? say("Kinds of question in the lesson") : say("Question types")}</legend>
      <div className="type-pick-options">
        {offered.allowedTypes.map((t) => (
          <label key={t} title={say.known(QTYPE_HINT[t])}>
            <input type="checkbox" name="types" value={t} checked={types.includes(t)}
                   onChange={(e) => setTickedTypes(e.target.checked ? offered.allowedTypes.filter((x) => x === t || types.includes(x))
                     : types.filter((x) => x !== t))} />
            {say.known(QTYPE_LABEL[t])}
          </label>
        ))}
      </div>
      <p className="hint" id={id + "-types-hint"}>
        {tickedTypes === null && courseTypes && say("Ticked to suit {course}. Change them as you like.", { course: say.known(subject) }) + " "}
        {types.length === 0 ? say("Pick at least one type.") : say("{status} mixes the types you pick. A poll has no right answer, so it gets the format check only.", { status: say.known(aiName(status)) })}{kind === "LESSON" && " " + say("The lesson adds slides between the questions.")}
      </p>
    </fieldset>
  );

  return (
    <div className="stack">
      {confirmDialog}
      <PageHeader title={say("AI Studio")} description={<>{say("Pick what you need, tell it the topic, and review the draft. Every question is checked twice before you see it, and nothing is published until you approve it.")}</>} />
      {status && off && <AiOffNotice status={status} id={id + "-off"} />}
      {status?.notice && !off && <div className="alert alert-warning">{say.known(status.notice)}</div>}

      <FormatPicker formats={formats} chosen={format} onChoose={pickFormat} />

      <div className="studio-layout">
      <form className="card stack" onSubmit={start} noValidate>
        <div className="fmt-now"><FormatIcon format={format} /><h2>{say.known(FORMAT_WORDS[format].name)}</h2></div>
        <details key={format}>
          <summary>{say("How this works")}</summary>
          <ol className="fmt-steps">{FORMAT_WORDS[format].how.map((step) => <li key={step}>{say.known(step)}</li>)}</ol>
        </details>

        <fieldset className="studio-choice">
          <legend>{say("Draft from")}</legend>
          {visibleSources(SOURCES, status).filter((s) => takesSource(format, s.kind)).map((s) => (
            <label key={s.kind} className="check">
              <input type="radio" name="source" value={s.kind} checked={sourceKind === s.kind}
                     aria-describedby={id + "-src-" + s.kind}
                     onChange={() => { setSourceKind(s.kind); setFiles([]); setError(null); }} />
              <span>{say.known(s.label)} <span className="muted" id={id + "-src-" + s.kind}>{s.kind === "WIKIPEDIA" && status?.webPages ? say("Its title or its wikipedia.org link.") : say.known(s.hint)}</span></span>
            </label>
          ))}
        </fieldset>

        {sourceKind === "TEXT" && (
          <div className="field">
            <FloatingTextarea id={id + "-text"} label={say("Text to draft from")} rows={8} maxLength={20_000} value={text}
                              aria-describedby={id + "-text-hint"} onChange={(e) => setText(e.target.value)} />
            <p className="hint" id={id + "-text-hint"}>{say("{n} / 20,000 characters", { n: text.trim().length.toLocaleString(pageTag()) })}</p>
          </div>
        )}
        {sourceKind === "WIKIPEDIA" && (
          <div className="field">
            <FloatingInput id={id + "-wiki"} label={say("Wikipedia article")} type="text" maxLength={500} value={wikipedia}
                           autoCorrect="off" autoCapitalize="off" spellCheck={false}
                           onChange={(e) => setWikipedia(e.target.value)} />
          </div>
        )}
        {sourceKind === "WEB" && (
          <div className="field">
            <FloatingInput id={id + "-web"} label={say("The page's address")} type="text" inputMode="url" dir="ltr" maxLength={2000}
                           value={webAddress} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                           aria-invalid={noAddress && !!error} aria-describedby={id + "-src-WEB"}
                           onChange={(e) => { setWebAddress(e.target.value); setError(null); }} />
          </div>
        )}
        {(sourceKind === "PDF" || sourceKind === "PHOTOS") && (
          <div className="field">
            <label htmlFor={id + "-files"}>{sourceKind === "PDF" ? say("PDF") : say("Photos of notes")}</label>
            <input key={sourceKind} id={id + "-files"} type="file" multiple={sourceKind === "PHOTOS"} aria-describedby={id + "-files-hint"}
                   accept={sourceKind === "PDF" ? "application/pdf,.pdf" : "image/jpeg,image/png"}
                   onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
            <p className="hint" id={id + "-files-hint"}>{say("IS Quiz reads the file for this draft only and doesn't keep it.")}</p>
          </div>
        )}
        <div className="field">
          <FloatingTextarea id={id + "-topic"} label={sourceKind === "TOPIC" ? say("Topic") : say("What to focus on (optional)")}
                            rows={2} maxLength={300} value={topic} onChange={(e) => setTopic(e.target.value)} />
        </div>

        <div className="row" style={{ flexWrap: "wrap" }}>
          <label htmlFor={id + "-grade"}>{say("Grade")}</label>
          <select id={id + "-grade"} value={grade} onChange={(e) => pickGrade(Number(e.target.value))}>
            {Array.from({ length: 13 }, (_, g) => <option key={g} value={g}>{say.known(gradeLabel(g, say))}</option>)}
          </select>
          {gradeCourses.length > 0 && (
            <>
              <label htmlFor={id + "-course"}>{say("Course")}</label>
              <select id={id + "-course"} value={courseId} style={{ maxWidth: "100%" }} onChange={(e) => pickCourse(e.target.value)}>
                <option value="">{say("Choose a course")}</option>
                {gradeCourses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
                <option value={NO_COURSE}>{say("Another subject")}</option>
              </select>
            </>
          )}
          {(gradeCourses.length === 0 || courseId === NO_COURSE) && (
            <>
              <label htmlFor={id + "-subject"}>{say("Subject")}</label>
              <select id={id + "-subject"} value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">{say("Choose a subject")}</option>
                {SUBJECT_AREAS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
              </select>
            </>
          )}
          <label htmlFor={id + "-count"}>{kind === "LESSON" ? say("Slides and questions") : say("Questions")}</label>
          <select id={id + "-count"} value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {countsFor(offered.usualCount, count).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {me.classes.length > 0 && (
            <>
              <label htmlFor={id + "-class"}>{say("For")}</label>
              <select id={id + "-class"} value={classCode} onChange={(e) => setClassCode(e.target.value)}>
                <option value="">{say("My workspace")}</option>
                {myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
              </select>
            </>
          )}
        </div>
        {getsSolutions(format, subject) && (
          <p className="hint" style={{ margin: 0 }}>
            {say("{subject} questions that need working out get a worked solution too. Students see it only after they answer.", { subject: say.known(subject) })}</p>
        )}

        <LevelPicker level={level} onChange={setLevel} />

        {typesOnShow ? typePick : offered.allowedTypes.length > 1 && (
          <details><summary>{say("Change question types")}</summary>{typePick}</details>
        )}

        {estimate && (
          <p className={"studio-estimate" + (overAllowance(estimate) ? " over" : "")} role="status">{say.known(estimateText(estimate))}</p>
        )}
        <div className="row">
          <span className="spacer" />
          <button className="btn btn-primary" type="submit" disabled={busy || off}
                  aria-describedby={off ? id + "-off" : id + "-types-hint"}>
            {busy && !run ? say("Starting…") : kind === "LESSON" ? say("Draft a lesson of {count}", { count })
              : format === "FROM_FILE" ? say("Copy up to {count} questions", { count })
              : format === "EXIT_TICKET" ? say("Draft {count} questions and the last check", { count }) : say("Draft {count} questions", { count })}
          </button>
        </div>
        {status && !off && status.model && (
          <p className="muted">
            {status.providerName ? status.providerName + " · " : ""}{say("Model: {model} · prompt {promptVersion}", { model: status.model, promptVersion: status.promptVersion })}
          </p>
        )}
      </form>

      <div className="studio-output stack">
      {!error && !working && !(run && run.received > 0) && run?.status !== "FAILED" && (
        <section className="card stack" aria-labelledby={id + "-example"}>
          <h2 id={id + "-example"}>{say("What you will get")}</h2>
          <p className="muted">{say("An example. Yours will be about your topic.")}</p>
          <div className="draft" lang="en">{example.payload.passage && <PassageText passage={example.payload.passage} />}<DraftFace q={example} /></div>
        </section>
      )}
      <div className="stack" aria-live="polite">
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {working && (
        <div className="alert" role="status">
          {readingPage ? say("Reading the page…") : run.status === "DRAFTING" ? say("{status} is drafting…", { status: say.known(aiName(status)) }) : say("Checking each draft: format, then answering it without the key…")}
        </div>
      )}
      {run?.status === "FAILED" && <div className="alert alert-danger">{say.known(run.errorMessage)}</div>}
      {run?.kind === "RETEACH" && (
        <div className="alert" role="note">{say("Re-teach: new questions like the ones your class found hard, drafted from those questions and checked like any draft. Keep, edit or remove each one, then publish.")}</div>
      )}

      {run && run.received > 0 && (
        <div className="card stack">
          <div className="row" style={{ flexWrap: "wrap" }}>
            <h2>{say("Drafts")}</h2>
            {run.format && <span className="chip">{say.known(FORMAT_WORDS[run.format]?.name)}</span>}
            {run.level && run.level !== "ON_GRADE" && <span className="chip">{say.known(LEVELS.find((l) => l.id === run.level)?.label)}</span>}
            <span className="chip">{say("{received} drafted", { received: run.received })}</span>
            <span className="chip chip-ok"><Check className="inline-icon" aria-hidden="true" />{say("{passed} passed", { passed: run.passed })}</span>
            {run.dropped > 0 && <span className="chip chip-danger"><X className="inline-icon" aria-hidden="true" />{say("{dropped} dropped", { dropped: run.dropped })}</span>}
            <span className="spacer" />
            {run.status === "READY" && run.dropped > 0 && !fromSource && (
              <button className="btn btn-light" onClick={more} disabled={busy}>{say("Draft {dropped} more", { dropped: run.dropped })}</button>
            )}
          </div>
          {fromSource && run.sourceTitle && (
            <p className="muted" style={{ margin: 0 }}>
              {run.sourceUrl
                ? <>{say.parts("From {title}.", { title: <PageLink address={run.sourceUrl}>{run.sourceTitle}</PageLink> })}{" "}
                    {say("Checked against the page, not against other sources.")}{" "}</>
                : say("From {title}.", { title: run.sourceTitle }) + " "}
              {run.sourcePages ? say(run.sourceKind === "PHOTOS" ? "Photos: {n}." : "Pages: {n}.", { n: run.sourcePages }) + " " : ""}
              {say("IS Quiz didn't keep it: to draft more from it, start a new draft.")}
            </p>
          )}

          <ol className="review-list">
            {items.map((it, index) => (
              <Fragment key={(it.position ?? "copy") + "-" + index}>
              {textAt(index)}
              <li className={"draft" + (it.removed ? " removed" : "")}>
                {it.removed ? (
                  <div className="row">
                    <span className="muted">{say("Removed:")}{" "}{it.q.type === "SLIDE" ? it.q.payload.title : it.q.text}</span>
                    <span className="spacer" />
                    <button className="btn btn-light" onClick={() => setRemoved(index, false)}>{say("Put back")}</button>
                  </div>
                ) : editing === index ? (
                  <div className="stack">
                    <QuestionForm index={index} q={it.q} total={items.length} problem={missing(it.q)} subject={runSubject}
                                  types={it.closing ? [it.q.type] : lessonRun ? LESSON_TYPES : WRITABLE} pictures={false}
                                  onChange={(patch) => update(index, patch)}
                                  onType={(t) => update(index, changeType(it.q, t))}
                                  onMove={(by) => move(index, by)}
                                  onCopy={() => setItems((n) => [...n.slice(0, index + 1), { ...it, position: null }, ...n.slice(index + 1)])}
                                  onRemove={() => { setRemoved(index, true); setEditing(null); }} />
                    <div className="row"><button className="btn btn-secondary" onClick={() => setEditing(null)}>{say("Done")}</button></div>
                  </div>
                ) : (
                  <ReviewCard item={it} onEdit={() => setEditing(index)} onRemove={() => setRemoved(index, true)} />
                )}
              </li>
              </Fragment>
            ))}
          </ol>

          {dropped.length > 0 && (
            <details>
              <summary>{say(dropped.length === 1 ? "Why {n} draft was dropped" : "Why {n} drafts were dropped", { n: dropped.length })}</summary>
              <ul>
                {dropped.map((d) => (
                  <li key={d.position} style={{ margin: "8px 0" }}>
                    {d.question.payload?.passage?.title && <><bdi>{d.question.payload.passage.title}</bdi><br /></>}
                    <strong><bdi>{d.question.text}</bdi></strong>
                    <br />
                    <span className="muted">{say.known(d.detail)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {solutionNotes.length > 0 && (
            <details>
              <summary>{say("Worked solutions that were removed")}</summary>
              <ul>
                {solutionNotes.map((d) => (
                  <li key={d.position} style={{ margin: "8px 0" }}>
                    <strong><bdi>{d.question.text}</bdi></strong>
                    <br />
                    <span className="muted">{say("{detail} The question itself passed and is kept.", { detail: say.known(d.detail) ?? "" })}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {run.status === "READY" && (
            <div className="stack" style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
              {unfinished && <p className="hint hint-danger" style={{ margin: 0 }}>{say("Before publishing: {unfinished}", { unfinished })}</p>}
              <div className="row" style={{ flexWrap: "wrap" }}>
                <label htmlFor={id + "-title"}>{lessonRun ? say("Lesson title") : say("Quiz title")}</label>
                <input id={id + "-title"} type="text" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)}
                       style={{ flex: "1 1 220px", minWidth: 0 }} />
                <button className="btn btn-primary" onClick={publish} disabled={busy || kept.length === 0 || !title.trim()}>{lessonRun ? say("Publish {n} items", { n: kept.length }) : say("Publish {n} questions", { n: kept.length })}
                </button>
              </div>
            </div>
          )}
          {run.status === "PUBLISHED" && run.publishedQuizId && (
            <div className="alert alert-success">
              {say("Published.")} <a href={"/teacher/quiz/" + run.publishedQuizId}>{say("Open it")}</a>
            </div>
          )}
        </div>
      )}
      </div>
      </div>
      </div>
    </div>
  );
}

/** A kept draft at a glance: its type, how it was checked, and what it says. */
function ReviewCard({ item, onEdit, onRemove }: { item: ReviewItem; onEdit: () => void; onRemove: () => void }) {
  const say = useSay();
  const q = item.q;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <span className="chip">{say.known(QTYPE_LABEL[q.type]) ?? say.known(q.type)}</span>
        {item.closing ? <span className="chip">{say("Added by IS Quiz")}</span>
          : <span className="chip chip-ok"><Check className="inline-icon" aria-hidden="true" />{scored(q.type) ? say("Passed both checks") : say("Passed the format check")}</span>}
        {item.answerFrom === "FILE" && <span className="chip">{say("Answer given in the file")}</span>}
        {item.answerFrom === "AI" && <span className="chip chip-warn">{say("Worked out by AI")}</span>}
        {q.solution && <span className="chip">{say("Worked solution")}</span>}
        <span className="spacer" />
        <button className="btn btn-light" onClick={onEdit}>{say("Edit")}</button>
        <button className="btn btn-light" onClick={onRemove}>{say("Remove")}</button>
      </div>
      <DraftFace q={q} />
    </div>
  );
}

function PassageText({ passage }: { passage: Passage }) {
  return (
    <div>
      {passage.title && <strong><bdi>{passage.title}</bdi></strong>}
      <p className="passage-text"><bdi>{passage.text}</bdi></p>
    </div>
  );
}

/** A question as the teacher reads it: its text, its answer in words, why it is right, and its worked solution if any. */
function DraftFace({ q }: { q: ReviewItem["q"] }) {
  const say = useSay();
  const slide = q.type === "SLIDE";
  const withChoices = q.type === "QUIZ" || q.type === "TRUE_FALSE" || q.type === "MULTI_SELECT" || q.type === "POLL";
  const answer = slide || withChoices ? null
    : keyText(q.type, { accept: q.payload.accept, answer: q.payload.answer ?? undefined, tol: q.payload.tol ?? undefined,
      unit: q.payload.unit, order: q.type === "PUZZLE" ? q.choices : undefined, categories: q.payload.categories,
      catItems: q.payload.catItems, blanks: q.payload.blanks }, q.choices, q.correctIndexes, q.payload.step ?? 1, say);
  return (
    <div className="stack" style={{ gap: 6 }}>
      {slide ? (
        <>
          <strong>{q.payload.title}</strong>
          <p style={{ margin: 0 }}><bdi>{q.text}</bdi></p>
        </>
      ) : (
        <strong><bdi>{q.text}</bdi></strong>
      )}
      {withChoices && (
        <ul className="review-choices">
          {q.choices.map((c, i) => (
            <li key={i} className={q.correctIndexes.includes(i) ? "correct" : ""}>
              {c}{q.correctIndexes.includes(i) && <strong className="correct-label"> <Check className="inline-icon" aria-hidden="true" />{say("Correct")}</strong>}
            </li>
          ))}
        </ul>
      )}
      {q.type === "SCALE" && (
        <p style={{ margin: 0 }}>{q.payload.min} ({q.payload.lowLabel}) – {q.payload.max} ({q.payload.highLabel})</p>
      )}
      {answer && <p style={{ margin: 0 }}>{say.parts("The answer: {answer}", { answer: <strong>{answer}</strong> })}</p>}
      {q.explanation && <p className="muted" style={{ margin: 0 }}>{q.explanation}</p>}
      {q.solution && (
        <details>
          <summary>{say("The worked solution")}</summary>
          <ol className="steps-list">
            {q.solution.split("\n").map((l) => l.trim()).filter(Boolean).map((l, i) => <li key={i}>{say.known(l)}</li>)}
          </ol>
        </details>
      )}
    </div>
  );
}
