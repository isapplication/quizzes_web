"use client";

import Link from "next/link";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DeletedQuiz } from "@/components/QuizTrash";
import { newQuestion, NO_SUBJECT, typesThatFit, useGameFit } from "@/lib/gameFit";
import { readLastChoices, rememberChoice } from "@/lib/lastChoices";
import { useMe } from "@/lib/me";
import { applyExplanations, explanationsNotice, type ExplanationsProposed } from "@/lib/aiStudio";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { applySlideUpdate, EditorQuestion, Editing, previewSlideUpdate, type SlideChange, type SlideUpdate } from "@/lib/content";
import type { AssignmentSummary } from "@/lib/assignments";
import { blank, changeType, fromServer, missing, QTYPE_HINT, QTYPE_LABEL, toServer, type QType } from "@/lib/questionTypes";
import {
  Box, ChartNoAxesColumn, CheckCheck, Cloud, Gamepad2, Gauge, LayoutGrid, Lightbulb, ListChecks, ListOrdered, ListPlus, MapPin, MapPinned,
  MessageSquareText, Plus, Presentation, SlidersHorizontal, Tags, TextCursorInput, ToggleLeft, type LucideIcon,
  Underline,
  WholeWord,
  Highlighter,
} from "lucide-react";
import { closePopoverOf } from "@/lib/popover";
import { QuizCourseField } from "@/components/QuizCourseField";
import { QuestionForm } from "@/components/QuestionForm";
import { QuestionGuide } from "@/components/QuestionHelp";
import { MathsSetDialog } from "@/components/MathsSetDialog";
import { QuestionPicker } from "@/components/QuestionPicker";
import { type PickerItem, withPicked } from "@/lib/questionPicker";
import { courseAddress, keptCourse } from "@/lib/courseBuilder";
import { QuizThemeCard } from "@/components/QuizThemeCard";
import { StorySwitch } from "@/components/StorySwitch";
import { QuizVersionHistory } from "@/components/QuizVersionHistory";
import { GRADES } from "@/lib/school";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { endOfRun, type PartPlace, partsOf, partText } from "@/lib/questionParts";

export default function EditQuizPage() {
  return (
    <AppFrame wide>
      <Editor />
    </AppFrame>
  );
}

/** The questions as the editor API sends them, made whole for the editor (the old single correctIndex is read too). */
function opened(e: Editing): Editing {
  const questions = (e.questions as unknown as Record<string, unknown>[]).map(fromServer);
  // A new story opens on its first blank page, ready to write.
  return { ...e, questions: e.kind === "STORY" && questions.length === 0 ? [blank("SLIDE")] : questions };
}

type SaveState = "saved" | "unsaved" | "saving" | "error";

/**
 * The quiz editor: the questions on the left, the one being edited on the right (stacked on a phone). Changes save
 * themselves 2 seconds after typing stops; publishing checks every question and makes this the version games play.
 */
function Editor() {
  const say = useSay();
  const { quizId } = useParams<{ quizId: string }>();
  const router = useRouter();
  const [quiz, setQuiz] = useState<Editing | null>(null);
  const [questions, setQuestions] = useState<EditorQuestion[]>([]);
  const [selected, setSelected] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const me = useMe();
  const fit = useGameFit();
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [history, setHistory] = useState(false);
  const [updateSlides, setUpdateSlides] = useState(false);
  // The question picker: open or not, the questions it last added (for Undo), and whether an idea card made this draft.
  const [picking, setPicking] = useState(false);
  const [makingSet, setMakingSet] = useState(false);
  const [added, setAdded] = useState<EditorQuestion[]>([]);
  const [fromIdea, setFromIdea] = useState(false);
  const [course, setCourse] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<{ quiz: Editing | null; questions: EditorQuestion[] }>({ quiz: null, questions: [] });

  const reload = useCallback(() => {
    api<Editing>("/api/v1/content/quizzes/" + quizId + "/draft")
      .then((raw) => {
        const e = opened(raw);
        setDeleted(false);
        setQuiz(e);
        setQuestions(e.questions);
        latest.current = { quiz: e, questions: e.questions };
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.code === "archived" && me.quizFolders) setDeleted(true);
        else setError(e instanceof ApiError ? e.message : "IS Quiz could not open this quiz.");
      });
  }, [quizId, me.quizFolders]);

  useEffect(() => { reload(); }, [reload]);

  // "Get ideas" opens the editor with ?pick=1 (straight into the picker) or ?idea=<card> (a draft an idea card made).
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    if (asked.get("pick") === "1") setPicking(true);
    if (asked.get("idea")) setFromIdea(true);
    // ?course=1: written as a step of the course waiting in this tab.
    const kept = asked.get("course") ? keptCourse() : null;
    if (kept) setCourse(courseAddress(kept.courseId));
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    const { quiz: q, questions: qs } = latest.current;
    if (!q) return false;
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    try {
      const saved = await api<Editing>("/api/v1/content/quizzes/" + quizId + "/draft", {
        method: "PUT", body: { title: q.title, subject: q.subject, grade: q.grade, courseId: q.courseId ?? null, questions: qs.map(toServer) },
      });
      setQuiz((cur) => (cur ? { ...cur, published: saved.published, unpublishedChanges: saved.unpublishedChanges } : saved));
      setSaveState("saved");
      return true;
    } catch (e) {
      setSaveState("error");
      setError(e instanceof ApiError ? e.message : "Your changes could not be saved. Check your connection and try again.");
      return false;
    }
  }, [quizId]);

  function changed(nextQuiz: Editing | null, nextQuestions: EditorQuestion[]) {
    latest.current = { quiz: nextQuiz, questions: nextQuestions };
    setSaveState("unsaved");
    setNotice(null);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { save(); }, 2000);
  }

  function setMeta(patch: Partial<Editing>) {
    if (!quiz) return;
    const next = { ...quiz, ...patch };
    setQuiz(next);
    changed(next, questions);
  }

  function setQuestionsAndSave(next: EditorQuestion[], select?: number) {
    setQuestions(next);
    if (select !== undefined) setSelected(select);
    changed(quiz, next);
  }

  function update(i: number, patch: Partial<EditorQuestion>) {
    // The next new question of this type starts with the time the teacher chose here.
    if (patch.timeLimitSeconds && fit?.defaults && quiz) {
      rememberChoice(me.userId, quiz.grade, { seconds: { [questions[i].type]: patch.timeLimitSeconds } });
    }
    setQuestionsAndSave(questions.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  }

  function add(type: QType) {
    if (!quiz) return;
    setQuestionsAndSave([...questions, newQuestion(type, quiz, fit, readLastChoices(me.userId, quiz.grade))], questions.length);
  }

  /** The picker's ticked questions go to the end as the teacher's own copies; the usual save keeps them. */
  const addPicked = (items: PickerItem[]) => addAtEnd(withPicked(questions, items));

  function addAtEnd(next: EditorQuestion[]) {
    if (next.length === questions.length) return;
    setQuestionsAndSave(next, questions.length);
    setAdded(next.slice(questions.length));
  }

  /** Undo takes out the questions just added, except any the teacher has changed since. */
  function undoPicked() {
    const next = questions.filter((x) => !added.includes(x));
    setAdded([]);
    setQuestionsAndSave(next, Math.max(0, Math.min(selected, next.length - 1)));
  }

  /** Gap 17: a new part for the question's stem, placed after the last part of its run, with the stem carried on. */
  function addPart(i: number) {
    const passage = questions[i]?.payload.passage;
    if (!passage) return;
    const at = endOfRun(questions.map((x) => x.payload.passage), i) + 1;
    const next = [...questions];
    next.splice(at, 0, { ...blank("QUIZ"), payload: { passage: { ...passage } } });
    setQuestionsAndSave(next, at);
  }

  function remove(i: number) {
    const next = questions.filter((_, k) => k !== i);
    setQuestionsAndSave(next, Math.max(0, Math.min(i, next.length - 1)));
  }

  function move(i: number, by: number) {
    const j = i + by;
    if (j < 0 || j >= questions.length) return;
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    setQuestionsAndSave(next, j);
  }

  /** Puts questions right after question {@code i}. The open question stays open, and Undo can take them out again. */
  function addBehind(i: number, related: EditorQuestion[]) {
    // They were fetched first, and the teacher may have typed meanwhile.
    const now = latest.current.questions;
    setQuestionsAndSave([...now.slice(0, i + 1), ...related, ...now.slice(i + 1)], i);
    setAdded(related);
  }

  function copy(i: number) {
    const next = [...questions];
    const q = questions[i];
    next.splice(i + 1, 0, { ...q, choices: [...q.choices], correctIndexes: [...q.correctIndexes],
      payload: { ...q.payload, accept: q.payload.accept ? [...q.payload.accept] : undefined } });
    setQuestionsAndSave(next, i + 1);
  }

  /** Part item L1: the AI proposes the explanations the quiz is missing; they land in the fields for the teacher to review. */
  async function addExplanations() {
    setExplaining(true);
    setError(null);
    setNotice(null);
    if (!(await save())) {
      setExplaining(false);
      return;
    }
    try {
      const out = await api<ExplanationsProposed>("/api/v1/ai/quizzes/" + quizId + "/explanations", { method: "POST" });
      const { questions: next, filled } = applyExplanations(latest.current.questions, out.proposals);
      setQuestions(next);
      changed(latest.current.quiz, next);
      setNotice(explanationsNotice(filled, out));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not reach the AI to write explanations. Please try again.");
    }
    setExplaining(false);
  }

  /** Goes to another page once the draft is saved; when it can't be, stays here with the reason. */
  async function saveAndGo(address: string) {
    setError(null);
    if (await save()) router.push(address);
  }

  async function publish() {
    setPublishing(true);
    setError(null);
    setNotice(null);
    if (!(await save())) {
      setPublishing(false);
      return;
    }
    try {
      const done = await api<Editing>("/api/v1/content/quizzes/" + quizId + "/publish", { method: "POST" });
      setQuiz((cur) => (cur ? { ...cur, published: done.published, unpublishedChanges: done.unpublishedChanges } : done));
      setNotice("Published. New games use this version; games already played keep theirs.");
    } catch (e) {
      const text = e instanceof ApiError ? e.message : "IS Quiz could not publish the quiz. Please try again.";
      setError(text);
      const at = /^Question (\d+):/.exec(text);
      if (at) setSelected(Number(at[1]) - 1);
    }
    setPublishing(false);
  }

  /**
   * New gaps run N27: a no-score, no-report run-through of the published version, opened in a new tab — the same
   * link N22's "Practice link" makes. Unpublished edits aren't included until Publish is pressed.
   */
  async function previewAsStudent() {
    const tab = window.open("", "_blank");
    setPreviewing(true);
    setError(null);
    try {
      const made = await api<AssignmentSummary>("/api/v1/assignments/practice-link", { method: "POST", body: { quizId } });
      if (tab) tab.location.href = made.link; else window.open(made.link, "_blank");
    } catch (e) {
      if (tab) tab.close();
      setError(e instanceof ApiError ? e.message : "Quiz could not start a preview for this quiz. Please try again.");
    }
    setPreviewing(false);
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (deleted) return <DeletedQuiz quizId={quizId} onRestored={reload} />;
  if (error && !quiz) return <div className="alert alert-danger">{say.known(error)}</div>;
  if (!quiz) return <LoadingState label={say("Opening the quiz")} />;
  const q = questions[selected];
  const notReady = questions.map(missing);
  // Gap 17: the runs of questions that share one passage are multi-part questions.
  const places = partsOf(questions.map((x) => x.payload.passage));
  const isStory = quiz.kind === "STORY";
  const canAddPart = !!q?.payload.passage && q.type !== "SLIDE";
  const hasSlides = questions.some((q) => q.type === "SLIDE");
  const status = !quiz.published ? "Draft, not published yet" : quiz.unpublishedChanges ? "Changes not published yet" : "Published";

  return (
    <div className="stack">
      <PageHeader title={say(isStory ? "Edit your story" : "Edit your quiz")}
                  description={say(isStory ? "Write the pages, add check questions, then publish." : "Write the questions, check them, then publish.")} />
      <div className="editor-head card">
        <div style={{ flex: "2 1 280px" }}>
          <FloatingInput id="ed-title" label={say(isStory ? "Story title" : "Quiz title")} type="text" maxLength={120} value={quiz.title}
                         onChange={(e) => setMeta({ title: e.target.value })} />
        </div>
        <div style={{ flex: "1 1 180px" }}>
          <QuizCourseField id="ed" grade={quiz.grade} value={{ subject: quiz.subject, course: quiz.course ?? null, courseId: quiz.courseId ?? null }}
                           onChange={setMeta} />
        </div>
        <div style={{ flex: "1 1 140px" }}>
          <FloatingSelect id="ed-grade" label={say("Grade")} value={quiz.grade}
                          onChange={(e) => setMeta({ grade: Number(e.target.value), course: null, courseId: null })}>
            {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
          </FloatingSelect>
        </div>
        <div className="editor-actions">
          <span className="muted" aria-live="polite">
            {say.known(status)} · {saveState === "saving" ? say("Saving…") : saveState === "unsaved" ? say("Unsaved changes") : saveState === "error" ? say("Not saved") : say("Saved")}
          </span>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-light" type="button" onClick={addExplanations} disabled={explaining || publishing || questions.length === 0}
                    title={say("The AI writes the short explanation a student reads after a wrong answer, for questions that have none. You review them before publishing.")}>
              {explaining ? say("Writing explanations…") : say("Add explanations with AI")}
            </button>
            {quiz.published && (
              <button className="btn btn-light" type="button" onClick={previewAsStudent} disabled={previewing}
                      title={say("Opens a new tab with a no-score run-through of the published version, as a student would see it.")}>
                {previewing ? say("Opening…") : say("Preview as a student")}
              </button>
            )}
            {quiz.published && <Link className="btn btn-light" href={"/teacher/quiz/" + quizId}>{say("Host")}</Link>}
            {hasSlides && (
              <button className="btn btn-light" type="button" onClick={() => setUpdateSlides(true)}
                      title={say("Replace this quiz's slides from a new PowerPoint file. Your questions between slides stay.")}>{say("Update slides")}</button>
            )}
            <button className="btn btn-light" type="button" onClick={() => setHistory(true)}
                    title={say("See every saved version of this quiz, and restore an earlier one onto your draft.")}>{say("History")}</button>
            <button className="btn btn-primary" type="button" onClick={publish} disabled={publishing || questions.length === 0}>
              {publishing ? say("Publishing…") : say("Publish")}
            </button>
          </div>
        </div>
      </div>
      {course && (
        <div className="alert qpick-note">
          <span>{quiz.published ? say("This is a step of your course.") : say("This is a step of your course. Publish it, then go back to save the course.")}</span>
          <button type="button" className="btn btn-light" onClick={() => void saveAndGo(course)}>{say("Back to your course")}</button>
        </div>
      )}
      {me.stories && (hasSlides || isStory) && (
        <StorySwitch quizId={quizId} on={isStory} onChanged={(kind) => setQuiz((cur) => (cur ? { ...cur, kind } : cur))} />
      )}
      {me.quizThemes && <QuizThemeCard quizId={quizId} title={quiz.title} grade={quiz.grade} story={isStory} />}
      {history && (
        <QuizVersionHistory quizId={quizId} onClose={() => setHistory(false)} onRestored={reload} />
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success">{say.known(notice)}</div>}
      {fromIdea && (
        <div className="alert qpick-note">
          <span>{say("This draft came from an idea card. Check each question; any marked ! still needs your words before you publish.")}</span>
          <button type="button" className="btn btn-sm" onClick={() => setFromIdea(false)}>{say("Got it")}</button>
        </div>
      )}
      {added.some((x) => questions.includes(x)) && (
        <div className="alert alert-success qpick-note" role="status">
          <span>{added.length === 1 ? say("1 question added at the end of your quiz.") : say("{n} questions added at the end of your quiz.", { n: added.length })}</span>
          <button type="button" className="btn btn-sm" onClick={undoPicked}>{say("Undo")}</button>
        </div>
      )}
      {picking && quiz && (
        <QuestionPicker quizId={quizId} questions={questions} grade={quiz.grade} onAdd={addPicked} onClose={() => setPicking(false)} />
      )}
      {makingSet && quiz && (
        <MathsSetDialog questions={questions} grade={quiz.grade} onAdd={(drafts) => addAtEnd([...questions, ...drafts])} onClose={() => setMakingSet(false)} />
      )}
      {updateSlides && (
        <UpdateSlidesPanel
          quizId={quizId}
          onClose={() => setUpdateSlides(false)}
          onApplied={(msg) => { setUpdateSlides(false); setNotice(msg); reload(); }}
        />
      )}

      <div className="editor">
        <aside className="editor-list card" aria-label={say("Questions")}>
          <ol>
            {questions.map((item, i) => (
              <li key={i}>
                <button type="button" className={i === selected ? "on" : ""} onClick={() => setSelected(i)}
                        aria-current={i === selected ? "true" : undefined}>
                  <span className="editor-num">{i + 1}</span>
                  <span className="editor-preview">
                    <span className="editor-type">{isStory && item.type === "SLIDE" ? say("Page") : say.known(QTYPE_LABEL[item.type])}</span>
                    <bdi>{(item.type === "SLIDE" ? item.payload.title ?? "" : item.text).trim() || <em className="muted">{item.type === "SLIDE" ? say("No title yet") : say("No question yet")}</em>}</bdi>
                    {places[i] && <span className="chip">{say.known(partText(places[i] as PartPlace))}</span>}
                  </span>
                  {notReady[i] && <span className="editor-warn" title={say.known(notReady[i]) ?? ""} aria-label={say("Not ready: {n}", { n: say.known(notReady[i]) })}>!</span>}
                </button>
              </li>
            ))}
          </ol>
          {canAddPart && (
            <button type="button" className="btn btn-light btn-sm" onClick={() => addPart(selected)}
                    aria-describedby="add-part-hint">{say("Add another part")}</button>
          )}
          {canAddPart && (
            <p className="hint" id="add-part-hint" style={{ margin: "4px 0" }}>{say("A new question under the same passage, after this run. Each part is answered and scored on its own.")}</p>
          )}
          {isStory && (
            <button type="button" className="btn btn-primary btn-block" onClick={() => add("SLIDE")}><Plus aria-hidden="true" />{say("Add page")}</button>
          )}
          {isStory && me.stories && (
            <button type="button" className="btn btn-light btn-block" onClick={() => void saveAndGo("/teacher/quiz/document?into=" + quizId + (course ? "&course=1" : ""))}>{say("Add a document")}</button>
          )}
          <AddQuestion onAdd={add} onPick={() => setPicking(true)} onMakeSet={me.turnAndFind && !isStory ? () => setMakingSet(true) : undefined} first={typesThatFit(quiz, fit)} byCourse={quiz.subject !== NO_SUBJECT} quiet={isStory} />
        </aside>

        <section className="editor-main card stack" aria-label={say("Question")}>
          {!q ? (
            <div className="empty-state">
              <strong>{say("No questions yet")}</strong>
              <p className="muted">{say("Choose a question type under \"Add a question\" to start.")}</p>
              <button type="button" className="btn btn-primary" onClick={() => setPicking(true)}>
                <ListPlus aria-hidden="true" />{say("Pick ready questions")}</button>
            </div>
          ) : (
            <QuestionForm key={selected} index={selected} q={q} total={questions.length} problem={notReady[selected]} grade={quiz.grade} subject={quiz.subject}
                          onChange={(patch) => update(selected, patch)} onType={(t) => setQuestionsAndSave(questions.map((x, k) => (k === selected ? changeType(x, t) : x)))}
                          onMove={(by) => move(selected, by)}
                          onCopy={() => copy(selected)} onRemove={() => remove(selected)}
                          onAddRelated={(related) => addBehind(selected, related)}
                          previousVideo={selected > 0 ? questions[selected - 1].payload.video ?? null : undefined}
                          previousPassage={selected > 0 ? questions[selected - 1].payload.passage ?? null : undefined} />
          )}
        </section>
      </div>
    </div>
  );
}

const QTYPE_ICON: Record<QType, LucideIcon> = {
  QUIZ: ListChecks, TRUE_FALSE: ToggleLeft, MULTI_SELECT: CheckCheck, POLL: ChartNoAxesColumn, TYPE_ANSWER: TextCursorInput,
  SLIDER: SlidersHorizontal, PUZZLE: ListOrdered, CATEGORISE: LayoutGrid, SLIDE: Presentation, SCALE: Gauge, WORD_CLOUD: Cloud,
  OPEN_ENDED: MessageSquareText, PIN_ANSWER: MapPin, DROP_PIN: MapPinned, BRAINSTORM: Lightbulb, FILL_BLANKS: Underline, LABEL_DIAGRAM: Tags, DRAG_WORDS: WholeWord, HOT_TEXT: Highlighter, SKILL_GAME: Gamepad2,
};

/** The question types, grouped by what they are for. */
const QTYPE_GROUPS: { label: string; types: QType[] }[] = [
  { label: "Check what they know", types: ["QUIZ", "TRUE_FALSE", "MULTI_SELECT", "TYPE_ANSWER", "FILL_BLANKS", "DRAG_WORDS", "HOT_TEXT", "SLIDER", "PUZZLE", "CATEGORISE", "PIN_ANSWER", "LABEL_DIAGRAM"] },
  { label: "Hear from everyone", types: ["POLL", "SCALE", "WORD_CLOUD", "OPEN_ENDED", "DROP_PIN", "BRAINSTORM"] },
  { label: "Play and learn", types: ["SKILL_GAME"] },
  { label: "Teach", types: ["SLIDE"] },
];

/** Inline panel for A3: re-upload a .pptx deck to replace the quiz's SLIDE questions in-place. */
function UpdateSlidesPanel({
  quizId,
  onClose,
  onApplied,
}: {
  quizId: string;
  onClose: () => void;
  onApplied: (notice: string) => void;
}) {
  const say = useSay();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<SlideUpdate | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function doPreview() {
    if (!file) return;
    setLoading(true);
    setErr(null);
    setPreview(null);
    try {
      setPreview(await previewSlideUpdate(quizId, file));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function doApply() {
    if (!file) return;
    setLoading(true);
    setErr(null);
    try {
      const result = await applySlideUpdate(quizId, file);
      onApplied(
        `Slides updated — ${result.slidesInFile} slide${result.slidesInFile === 1 ? "" : "s"} imported, ${result.questionsKept} question${result.questionsKept === 1 ? "" : "s"} kept.`,
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setLoading(false);
    }
  }

  function kindLabel(c: SlideChange): string {
    if (c.kind === "NEW") return "New";
    if (c.kind === "REMOVED") return "Removed";
    return c.newTitle === c.oldTitle ? "Unchanged" : "Updated";
  }

  return (
    <div className="card update-slides-panel" role="region" aria-label={say("Update slides")}>
      <div className="update-slides-head">
        <h3 style={{ margin: 0 }}>{say("Update slides from a new file")}</h3>
        <button type="button" className="btn-icon" onClick={onClose} aria-label={say("Close")}>×</button>
      </div>
      <p className="hint" style={{ marginTop: 4 }}>{say("Choose a new .pptx file. The quiz&#39;s slides are replaced in order; questions between slides stay. A large deck can take a minute — keep this page open.")}</p>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <input
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); setErr(null); }}
          disabled={loading}
          aria-label={say("PowerPoint file")}
        />
        <button
          type="button"
          className="btn btn-light"
          onClick={doPreview}
          disabled={!file || loading}
        >
          {loading && !preview ? say("Previewing…") : say("Preview changes")}
        </button>
      </div>
      {err && <div className="alert alert-danger" role="alert" style={{ marginTop: 8 }}>{say.known(err)}</div>}
      {preview && (
        <div className="update-slides-preview">
          <p style={{ margin: "12px 0 8px" }}>
            {say.parts(preview.slidesInFile === 1 ? "{n} slide in the new file" : "{n} slides in the new file", { n: <strong>{preview.slidesInFile}</strong> })}
            {" · "}
            {say.parts(preview.questionsKept === 1 ? "{n} question kept" : "{n} questions kept", { n: <strong>{preview.questionsKept}</strong> })}
          </p>
          <table className="update-slides-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{say("Change")}</th>
                <th>{say("New title")}</th>
                <th>{say("Old title")}</th>
              </tr>
            </thead>
            <tbody>
              {preview.changes.map((c) => (
                <tr key={c.slideNumber} className={`slide-change-${c.kind.toLowerCase()}`}>
                  <td>{c.slideNumber}</td>
                  <td>{say.known(kindLabel(c))}</td>
                  <td>{c.newTitle ?? <em className="muted">—</em>}</td>
                  <td>{c.oldTitle ?? <em className="muted">—</em>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={doApply} disabled={loading}>
              {loading ? say("Applying…") : say("Apply changes")}
            </button>
            <button type="button" className="btn btn-light" onClick={onClose} disabled={loading}>{say("Cancel")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * "Add a question": multiple choice in one click, every other type in a grouped panel with a line on each. {@code first}: the
 * types that suit the quiz, shown above the groups as well as in them.
 */
function AddQuestion({ onAdd, onPick, onMakeSet, first, byCourse, quiet }: {
  onAdd: (t: QType) => void;
  onPick: () => void;
  /** Not given where 3D maths sets are off or don't fit. */
  onMakeSet?: () => void;
  first: QType[];
  byCourse: boolean;
  /** Another button leads, so "Add multiple choice" is an ordinary one. */
  quiet: boolean;
}) {
  const say = useSay();
  const me = useMe();
  const groups = QTYPE_GROUPS.filter((g) => me.skillGames || !g.types.includes("SKILL_GAME"));
  const fits = first.length > 0 ? [{ label: byCourse ? "Fits this course" : "Fits these grades", types: first }] : [];
  return (
    <div className="editor-add">
      <button type="button" className={quiet ? "btn btn-block" : "btn btn-primary btn-block"} onClick={() => onAdd("QUIZ")}>
        <Plus aria-hidden="true" />{say("Add multiple choice")}</button>
      <button type="button" className="btn btn-block" popoverTarget="add-question-types">
        <LayoutGrid aria-hidden="true" />{say("Other question types")}</button>
      <button type="button" className="btn btn-block" onClick={onPick}>
        <ListPlus aria-hidden="true" />{say("Pick ready questions")}</button>
      {onMakeSet && <button type="button" className="btn btn-block" onClick={onMakeSet}><Box aria-hidden="true" />{say("Make a 3D maths set")}</button>}
      <QuestionGuide />
      <div id="add-question-types" popover="auto" className="popover-panel add-types" aria-label={say("Question types")}>
        {[...fits, ...groups].map((g) => (
          <div key={g.label} role="group" aria-label={say.known(g.label)} className="add-types-group">
            <span className="add-types-label" aria-hidden="true">{say.known(g.label)}</span>
            {g.types.map((t) => {
              const Icon = QTYPE_ICON[t];
              return (
                <button key={t} type="button" onClick={(e) => { closePopoverOf(e.currentTarget); onAdd(t); }}>
                  <Icon aria-hidden="true" />
                  <span><strong>{say.known(QTYPE_LABEL[t])}</strong><span className="add-types-hint">{say.known(QTYPE_HINT[t])}</span></span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
