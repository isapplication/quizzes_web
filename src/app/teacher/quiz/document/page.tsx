"use client";

import "@/theme/story.css";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { FileUp } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { EmptyState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import type { Editing } from "@/lib/content";
import { SUBJECT_AREAS, type MyCourses } from "@/lib/courses";
import {
  DOCUMENT, type DocumentPage, documentProblem, drawPage, isEmptyPage, needsDescription, openDocument, pagesWithoutWords, pdfReader,
  readWords, storyPagesOf, withoutPagesSentBefore, wordsKept,
} from "@/lib/documentPages";
import { addToKeptCourse } from "@/lib/courseBuilder";
import { PICTURE, uploadPicture } from "@/lib/media";
import { useMe } from "@/lib/me";
import { fromServer, toServer } from "@/lib/questionTypes";
import { GRADES } from "@/lib/school";
import { useSay } from "@/lib/say";

export default function DocumentStoryPage() {
  return (
    <AppFrame>
      <DocumentStory />
    </AppFrame>
  );
}

type PageState = { number: number; stage: "waiting" | "working" | "ready"; page?: DocumentPage } | { number: number; stage: "failed"; error: string };

/**
 * A PDF becomes the pages of a story ({@code ?into=<quizId>}: of a story already begun). The PDF is opened and drawn here,
 * in the teacher's browser, and never sent: only the pictures of its pages go up, one by one, and the words on them.
 */
function DocumentStory() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const asked = useSearchParams();
  const into = asked.get("into");
  // ?course=1: the story is a step of the course waiting in this tab.
  const forCourse = asked.get("course") === "1";
  const [fileName, setFileName] = useState("");
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState(5);
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState<string>("Other");
  const [mine, setMine] = useState<MyCourses | null>(null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opened = useRef<PDFDocumentProxy | null>(null);
  // Kept when only the second half of saving failed, so trying again never makes a second story.
  const madeQuiz = useRef<string | null>(null);
  // The pages were sent once: after a failure they may be in the story all the same.
  const pagesWereSent = useRef(false);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    if (!into) api<MyCourses>("/api/v1/courses/mine").then(setMine).catch(() => setMine(null));
  }, [into]);

  const closeDocument = useCallback(() => {
    void opened.current?.loadingTask.destroy();
    opened.current = null;
  }, []);
  useEffect(() => closeDocument, [closeDocument]);

  const courses = mine?.grades.find((x) => x.grade === grade)?.courses.filter((c) => c.chosen) ?? [];
  const ready = pages.flatMap((p) => (p.stage !== "failed" && p.page ? [p.page] : []));
  const allReady = pages.length > 0 && ready.length === pages.length;
  const working = pages.some((p) => p.stage === "working" || p.stage === "waiting");
  const undescribed = pagesWithoutWords(ready);

  function setPage(state: PageState) {
    setPages((cur) => cur.map((p) => (p.number === state.number ? state : p)));
  }

  async function makePage(document: PDFDocumentProxy, number: number) {
    setPage({ number, stage: "working" });
    try {
      const page = await document.getPage(number);
      const words = await readWords(page);
      const up = await uploadPicture(await drawPage(page, "page-" + number + ".jpg"));
      if (opened.current !== document) return;
      setPage({ number, stage: "ready", page: { number, words, mediaId: up.mediaId, url: up.url, width: up.width, height: up.height, description: "" } });
    } catch (e) {
      if (opened.current !== document) return;
      setPage({ number, stage: "failed", error: e instanceof ApiError ? e.message : "IS Quiz could not draw this page. Try it again, or save the PDF again and choose the new copy." });
    }
  }

  async function choose(file: File | undefined | null) {
    if (!file) return;
    setError(null);
    const problem = documentProblem(file);
    if (problem) {
      setError(problem);
      return;
    }
    if (ready.some((p) => p.description.trim())) {
      const sure = await confirm({
        title: say("Use the new PDF?"), confirmLabel: say("Use the new PDF"), danger: true,
        message: say("What you wrote about the pages of this PDF is lost."),
      });
      if (!sure) return;
    }
    closeDocument();
    pagesWereSent.current = false;
    setPages([]);
    setOpening(true);
    try {
      const reader = await pdfReader();
      const document = await openDocument(reader, new Uint8Array(await file.arrayBuffer()));
      opened.current = document;
      setFileName(file.name);
      setTitle((cur) => cur || file.name.replace(/\.pdf$/i, "").slice(0, 120));
      setPages(Array.from({ length: document.numPages }, (_, i) => ({ number: i + 1, stage: "waiting" })));
      setOpening(false);
      // One page at a time: a school laptop holds one drawn page in memory, and the teacher sees them arrive in order.
      for (let number = 1; number <= document.numPages && opened.current === document; number++) await makePage(document, number);
    } catch (e) {
      setOpening(false);
      setFileName("");
      setError(e instanceof Error ? e.message : "IS Quiz could not read that PDF. It may be damaged. Open it on your computer, save it as a new PDF, and choose that one.");
    }
  }

  function describe(number: number, description: string) {
    setPages((cur) => cur.map((p) => (p.number === number && p.stage === "ready" && p.page ? { ...p, page: { ...p.page, description } } : p)));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      let quizId = into ?? madeQuiz.current;
      if (!quizId) {
        quizId = (await api<{ quizId: string }>("/api/v1/content/quizzes", {
          method: "POST", body: { title, subject, grade, courseId: courseId || null, kind: "STORY" },
        })).quizId;
        madeQuiz.current = quizId;
        if (forCourse) addToKeptCourse({ quizId, title });
      }
      const draft = await api<Editing>("/api/v1/content/quizzes/" + quizId + "/draft");
      const already = (draft.questions as unknown as Record<string, unknown>[]).map(fromServer).filter((q) => !isEmptyPage(q));
      const before = pagesWereSent.current ? withoutPagesSentBefore(already, ready) : already;
      const pagesBefore = before.filter((q) => q.type === "SLIDE").length;
      const added = storyPagesOf(ready, (n) => say("Page {n}", { n }), into ? fileName.replace(/\.pdf$/i, "") : title, pagesBefore);
      pagesWereSent.current = true;
      await api("/api/v1/content/quizzes/" + quizId + "/draft", {
        method: "PUT",
        body: { title: into ? draft.title : title, subject: draft.subject, grade: draft.grade, questions: [...before, ...added].map(toServer) },
      });
      router.push("/teacher/quiz/" + quizId + "/edit" + (forCourse ? "?course=1" : ""));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the story. Check your internet connection and try again. Your pages are still here.");
      setSaving(false);
    }
  }

  if (!me.stories) return <EmptyState title={say("Stories are not switched on")}>{say("You can import a PowerPoint deck as a quiz instead.")}</EmptyState>;

  return (
    <div className="stack narrow-page">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say(into ? "Add a document" : "A story from a document")}
                  description={say("Each page of your PDF becomes a page students read.")} />
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="field">
          <span className="label" id="doc-file-label">{say("PDF file")}</span>
          <label className={fileName ? "file-drop chosen" : "file-drop"}>
            <FileUp aria-hidden="true" />
            <span className="file-drop-text">{fileName || say("Choose a PDF")}</span>
            <span className="file-drop-sub">{fileName ? say("Choose another file") : say("or drop it here")}</span>
            <input id="doc-file" type="file" accept={DOCUMENT.accept} aria-labelledby="doc-file-label" aria-describedby="doc-file-hint"
                   disabled={opening || saving} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void choose(f); }} />
          </label>
          <p id="doc-file-hint" className="hint">{say("Up to 10 MB and 20 pages. The PDF stays on your computer: only pictures of its pages, and their words, are saved. Links inside it will not work.")}</p>
        </div>
        {!into && (
          <>
            <FloatingInput id="doc-title" label={say("Title")} type="text" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
            <FloatingSelect id="doc-grade" label={say("Grade")} value={grade}
                            onChange={(e) => { setGrade(Number(e.target.value)); setCourseId(""); setSubject("Other"); }}>
              {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
            </FloatingSelect>
            {courses.length > 0 ? (
              <FloatingSelect id="doc-course" label={say("Course")} value={courseId}
                              onChange={(e) => { setCourseId(e.target.value); setSubject(courses.find((c) => c.courseId === e.target.value)?.subjectArea ?? "Other"); }}>
                <option value="">{say("Choose a course")}</option>
                {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
              </FloatingSelect>
            ) : (
              <FloatingSelect id="doc-subject" label={say("Subject")} value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECT_AREAS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
              </FloatingSelect>
            )}
          </>
        )}
        {opening && <p role="status">{say("Opening your PDF…")}</p>}
        {pages.length > 0 && (
          <section className="stack" aria-labelledby="doc-pages">
            <h2 id="doc-pages">{say("Pages")}</h2>
            <div className="doc-progress">
              <progress max={pages.length} value={ready.length} aria-labelledby="doc-count" />
              <span id="doc-count">{say("{n} of {total}", { n: ready.length, total: pages.length })}</span>
            </div>
            <p className="sr-only" role="status">{allReady ? say("Every page is ready") : ""}</p>
            <ol className="doc-pages">
              {pages.map((p) => (
                <PageCard key={p.number} state={p} onDescribe={(words) => describe(p.number, words)}
                          onRetry={() => { if (opened.current) void makePage(opened.current, p.number); }} />
              ))}
            </ol>
          </section>
        )}
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        {allReady && undescribed.length > 0 && (
          <p className="hint" id="doc-describe">{say("Describe the pages that have no words of their own. Read to me and screen readers say what you write.")}</p>
        )}
        <div className="row">
          <button className="btn btn-primary" type="submit" aria-describedby={undescribed.length > 0 ? "doc-describe" : undefined}
                  disabled={saving || working || !allReady || undescribed.length > 0 || (!into && !title.trim())}>
            {saving ? say("Saving…") : say(into ? "Add these pages" : "Make the story")}
          </button>
          <Link className="btn btn-light" href={into ? "/teacher/quiz/" + into + "/edit" + (forCourse ? "?course=1" : "") : "/teacher/quiz/new?kind=story" + (forCourse ? "&course=1" : "")}>{say(into ? "Back to your story" : "Write the pages myself")}</Link>
        </div>
      </form>
      {confirmDialog}
    </div>
  );
}

/** One page of the document: its picture once drawn, the shape of it before, or why it failed with a way to try it again. */
function PageCard({ state, onDescribe, onRetry }: { state: PageState; onDescribe: (words: string) => void; onRetry: () => void }) {
  const say = useSay();
  const name = say("Page {n}", { n: state.number });
  const page = state.stage === "ready" ? state.page : undefined;
  const scanned = page && needsDescription(page.words);
  return (
    <li className="doc-page">
      <strong>{name}</strong>
      {page ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={page.url} alt="" width={page.width} height={page.height} loading="lazy" />
      ) : <span className={state.stage === "working" ? "doc-shape is-working" : "doc-shape"} aria-hidden="true" />}
      {state.stage === "failed" && (
        <>
          <p className="hint hint-danger" role="alert">{say.known(state.error)}</p>
          <button type="button" className="btn btn-light" onClick={onRetry}>{say("Try again")}<span className="sr-only"> {name}</span></button>
        </>
      )}
      {scanned && (
        <FloatingInput id={"doc-describe-" + state.number} label={say("What does page {n} show?", { n: state.number })} type="text" required
                       maxLength={PICTURE.maxAlt} value={page.description} onChange={(e) => onDescribe(e.target.value)} />
      )}
      {page && !scanned && wordsKept(page.words).length < page.words.length && (
        <p className="hint">{say("Only the first 3,000 letters of this page are read aloud. The picture shows all of it.")}</p>
      )}
    </li>
  );
}
