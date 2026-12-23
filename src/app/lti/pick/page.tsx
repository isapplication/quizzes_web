"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, QuizSummary } from "@/lib/content";
import { FORMAT_LABEL, LibraryCard, LibraryPage } from "@/lib/library";
import { isStaff, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";

interface DeepLinkInfo {
  courseTitle: string;
  classCode: string | null;
  className: string | null;
}

interface DeepLinkResponse {
  returnUrl: string;
  jwt: string;
  assignmentCode: string;
}

type Choice = { kind: "quiz"; id: string; title: string } | { kind: "library"; id: string; title: string };

export default function LtiPickPage() {
  return (
    <AppFrame>
      <Pick />
    </AppFrame>
  );
}

/**
 * The LMS's "add content" (LTI deep linking): /lti/pick?dl=<id>. The teacher picks one of their own published quizzes
 * or a library quiz, with an optional due time; IS Quiz makes a class assignment and hands the LMS a signed answer,
 * which this page posts back to the LMS (that returns the teacher to their course).
 */
function Pick() {
  const me = useMe();
  const say = useSay();
  const [dl, setDl] = useState<string | null | undefined>(undefined);
  const [info, setInfo] = useState<DeepLinkInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<"mine" | "library">("mine");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<DeepLinkResponse | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("dl");
    setDl(id && /^[A-Za-z0-9_-]{1,200}$/.test(id) ? id : null);
  }, []);

  useEffect(() => {
    if (!dl || !isStaff(me)) return;
    api<DeepLinkInfo>("/api/v1/lti/deep-links/" + encodeURIComponent(dl)).then(setInfo)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load this request from your LMS."));
  }, [dl, me]);

  // Once the LMS's answer is in the page, post it back: the LMS takes the teacher back to the course.
  useEffect(() => {
    if (sending) formRef.current?.submit();
  }, [sending]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!dl || !choice) {
      setError("Choose a quiz to add to the course.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api<DeepLinkResponse>("/api/v1/lti/deep-links/" + encodeURIComponent(dl), {
        method: "POST",
        body: {
          ...(choice.kind === "quiz" ? { quizId: choice.id } : { libraryQuizId: choice.id }),
          // The picker gives local time; the API wants an instant.
          dueAt: due ? new Date(due).toISOString() : null,
        },
      });
      setSending(r);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not add this quiz to the course.");
      setBusy(false);
    }
  }

  if (!isStaff(me)) {
    return <div className="alert alert-danger">{say("Only teachers can add IS Quiz to a course.")}</div>;
  }
  if (dl === undefined) return <LoadingState rows={3} label={say("Loading")} />;
  if (dl === null) {
    return <ErrorState message={say("This page needs a request from your LMS. Add IS Quiz from your course again.")} />;
  }
  if (!info) return error ? <ErrorState message={say.known(error)} /> : <LoadingState rows={3} label={say("Loading the course")} />;

  if (sending) {
    return (
      <div className="card stack" role="status" aria-live="polite">
        <div className="pub-auth-head">
          <h1>{say("Adding to {course}…", { course: info.courseTitle })}</h1>
          <p>{say("Taking you back to your course.")}</p>
        </div>
        <form ref={formRef} method="post" action={sending.returnUrl}>
          <input type="hidden" name="JWT" value={sending.jwt} />
          <noscript><button type="submit" className="btn btn-primary">{say("Back to your course")}</button></noscript>
        </form>
      </div>
    );
  }

  return (
    <form className="stack pub-pick" onSubmit={add}>
      <PageHeader title={say("Add a quiz to {course}", { course: info.courseTitle })}
                  description={<>{say("Students open it from the course, signed in, at their own pace; their scores go to the course's gradebook.")}
                    {info.className && " " + say("It is assigned to class {name}.", { name: info.className + (info.classCode ? ` (${info.classCode})` : "") })}</>} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}

      <fieldset className="type-pick">
        <legend>{say("Choose from")}</legend>
        <div className="type-pick-options">
          <label><input type="radio" name="lti-source" checked={source === "mine"} onChange={() => setSource("mine")} /> {say("My quizzes")}</label>
          <label><input type="radio" name="lti-source" checked={source === "library"} onChange={() => setSource("library")} /> {say("The library")}</label>
        </div>
      </fieldset>

      {source === "mine" ? <MyQuizzes choice={choice} onChoose={setChoice} /> : <LibraryQuizzes choice={choice} onChoose={setChoice} />}

      <div className="card stack">
        <p>
          {choice ? say.parts("Chosen: {title}", { title: <strong>{choice.title}</strong> }) : <span className="muted">{say("No quiz chosen yet.")}</span>}
        </p>
        <FloatingInput id="lti-due" label={say("Due (optional)")} type="datetime-local" floated
                       value={due} onChange={(e) => setDue(e.target.value)} />
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Adding…") : say("Add to the course")}</button>
        </div>
      </div>
    </form>
  );
}

/** The teacher's own published quizzes (a quiz with only a draft can't be assigned). */
function MyQuizzes({ choice, onChoose }: { choice: Choice | null; onChoose: (c: Choice) => void }) {
  const say = useSay();
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    api<QuizSummary[]>("/api/v1/content/quizzes/mine").then((list) => setQuizzes(list.filter((q) => q.versionId)))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your quizzes."));
  }, []);

  const shown = useMemo(() => (quizzes ?? []).filter((q) =>
    !query.trim() || q.title.toLowerCase().includes(query.trim().toLowerCase())), [quizzes, query]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!quizzes) return <LoadingState rows={3} label={say("Loading your quizzes")} />;
  if (quizzes.length === 0) {
    return <EmptyState title={say("No published quizzes yet")}>{say("Publish one of your quizzes first, or choose one from the library.")}</EmptyState>;
  }
  return (
    <div className="card stack">
      <div className="field">
        <label htmlFor="lti-mine-search">{say("Search your quizzes")}</label>
        <input id="lti-mine-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <fieldset className="pick-list">
        <legend className="sr-only">{say("Your published quizzes")}</legend>
        {shown.length === 0 && <p className="muted">{say("Nothing matches.")}</p>}
        {shown.map((q) => (
          <label key={q.quizId}>
            <input type="radio" name="lti-quiz" checked={choice?.kind === "quiz" && choice.id === q.quizId}
                   onChange={() => onChoose({ kind: "quiz", id: q.quizId, title: q.title })} />
            <span>
              <strong>{q.title}</strong>
              <span className="muted"> · {gradeLabel(q.grade, say)} · {q.subject} · {q.questionCount === 1 ? say("1 question") : say("{n} questions", { n: q.questionCount })}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/** The shared library: search it, then pick one quiz or activity. */
function LibraryQuizzes({ choice, onChoose }: { choice: Choice | null; onChoose: (c: Choice) => void }) {
  const say = useSay();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [cards, setCards] = useState<LibraryCard[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCards(null);
    setError(null);
    setPage(0);
    const u = new URLSearchParams({ page: "0" });
    if (q) u.set("q", q);
    api<LibraryPage>("/api/v1/library/quizzes?" + u.toString()).then((r) => { setCards(r.quizzes); setMore(r.more); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the library."));
  }, [q]);

  async function loadMore() {
    const u = new URLSearchParams({ page: String(page + 1) });
    if (q) u.set("q", q);
    try {
      const r = await api<LibraryPage>("/api/v1/library/quizzes?" + u.toString());
      setCards([...(cards ?? []), ...r.quizzes]);
      setMore(r.more);
      setPage(page + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load more of the library.");
    }
  }

  return (
    <div className="card stack">
      <div className="field">
        <label htmlFor="lti-lib-search">{say("Search the library")}</label>
        <div className="pub-search-row">
          <input id="lti-lib-search" type="search" value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); setQ(search.trim()); } }} />
          <button type="button" className="btn btn-light" onClick={() => setQ(search.trim())}>{say("Search")}</button>
        </div>
      </div>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!cards && !error && <LoadingState rows={3} label={say("Loading the library")} />}
      {cards && cards.length === 0 && <p className="muted">{say("Nothing matches. Try other words.")}</p>}
      {cards && cards.length > 0 && (
        <fieldset className="pick-list">
          <legend className="sr-only">{say("Library quizzes and activities")}</legend>
          {cards.map((c) => (
            <label key={c.libraryQuizId}>
              <input type="radio" name="lti-quiz" checked={choice?.kind === "library" && choice.id === c.libraryQuizId}
                     onChange={() => onChoose({ kind: "library", id: c.libraryQuizId, title: c.title })} />
              <span>
                <strong>{c.title}</strong>
                <span className="muted"> · {gradeLabel(c.grade, say)} · {c.courseName}{c.kind === "ACTIVITY" && c.format ? " · " + say.known(FORMAT_LABEL[c.format]) : ""}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {more && <div className="row"><button type="button" className="btn btn-light" onClick={loadMore}>{say("Show more")}</button></div>}
    </div>
  );
}
