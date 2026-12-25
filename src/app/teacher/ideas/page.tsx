"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CircleCheck, Clock, Gauge, History, Layers, Library, ListOrdered, ListPlus, MessagesSquare, PencilLine, Ruler, Search, Shapes,
  Type, type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import {
  ANY_TOPIC, fitsGrade, ideaRequest, questionCount, TOPIC_MAX, topicFromTitle, topicOk, type IdeaCard, type IdeaMade, type IdeaPreview,
  type IdeaTopic,
} from "@/lib/ideas";
import { useMe } from "@/lib/me";
import { GRADES } from "@/lib/school";
import { useSay } from "@/lib/say";

export default function IdeasPage() {
  return (
    <AppFrame>
      <Ideas />
    </AppFrame>
  );
}

/** Each card's picture: a plain line icon in the school's own colour. */
const ART: Record<string, LucideIcon> = {
  bubbles: MessagesSquare, lens: Search, odd: Shapes, stack: Layers, clock: Clock, pencil: PencilLine, tick: CircleCheck,
  steps: ListOrdered, ruler: Ruler, three: History, word: Type, scale: Gauge,
};

interface Course {
  courseId: string;
  name: string;
  subject: string;
}

/**
 * "Get ideas": where a teacher starts when they do not want to start from nothing. Ready quizzes (the library), single
 * questions (the picker) and idea cards: one lesson moment each, with a button that makes a draft quiz for their topic.
 * Nothing on this page uses AI.
 */
function Ideas() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [grade, setGrade] = useState(me.teachGrades?.[0] ?? me.grade ?? me.school.grades[0] ?? 5);
  const [cards, setCards] = useState<IdeaCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [using, setUsing] = useState<IdeaCard | null>(null);
  const [starting, setStarting] = useState(false);
  const gradeId = useId();

  useEffect(() => {
    api<IdeaCard[]>("/api/v1/ideas").then(setCards)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the idea cards. Check your connection and try again."));
  }, []);

  /** "Pick questions" needs a quiz to add them to: a new draft of the teacher's own, opened with the picker showing. */
  async function startPicking() {
    setStarting(true);
    setError(null);
    try {
      const made = await api<{ quizId: string }>("/api/v1/content/quizzes",
        { method: "POST", body: { title: "Picked questions", subject: "Other", grade } });
      router.push("/teacher/quiz/" + made.quizId + "/edit?pick=1");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not start a quiz. Please try again.");
      setStarting(false);
    }
  }

  const shown = (cards ?? []).filter((c) => fitsGrade(c, grade));
  return (
    <div className="stack">
      <PageHeader title={say("Get ideas")}
                  description={say("Ready quizzes, single questions and lesson ideas you can use today. Nothing on this page uses AI.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}

      <section className="card ideas-shelf" aria-labelledby="ideas-ready">
        <h2 id="ideas-ready">{say("Ready quizzes")}</h2>
        <p className="muted">{say("Whole quizzes for every grade, ready to host or to copy and change.")}</p>
        <Link className="btn" href="/library"><Library aria-hidden="true" />{say("Open the library")}</Link>
      </section>

      <section className="card ideas-shelf" aria-labelledby="ideas-pick">
        <h2 id="ideas-pick">{say("Pick questions")}</h2>
        <p className="muted">{say("Build a quiz from single questions: search the library, your own quizzes and quizzes your colleagues shared. In any quiz of yours, the same button is under \"Add a question\".")}</p>
        <button type="button" className="btn" disabled={starting} onClick={startPicking}>
          <ListPlus aria-hidden="true" />{say("Start a quiz and pick questions")}</button>
      </section>

      <section className="card ideas-shelf" aria-labelledby="ideas-cards">
        <h2 id="ideas-cards">{say("Idea cards")}</h2>
        <p className="muted">{say("One card is one moment of a lesson. \"Use this idea\" makes a draft quiz for your topic: library questions where the library has them, and a starting line for you to finish where it has none.")}</p>
        <div className="field" style={{ maxInlineSize: 260, marginBlockEnd: "var(--space-4)" }}>
          <label htmlFor={gradeId}>{say("Show ideas for")}</label>
          <select id={gradeId} value={grade} onChange={(e) => setGrade(Number(e.target.value))} style={{ minBlockSize: 44 }}>
            {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g, say)}</option>)}
          </select>
        </div>
        {!cards && !error && <LoadingState />}
        {cards && shown.length === 0 && <p className="muted">{say("There are no idea cards for this grade yet.")}</p>}
        <ul className="idea-grid">
          {shown.map((c) => {
            const Icon = ART[c.art] ?? Shapes;
            const n = questionCount(c);
            return (
              <li key={c.code} className="idea-card">
                <span className="idea-art" aria-hidden="true"><Icon /></span>
                <h3>{say.known(c.name)}</h3>
                <p>{say.known(c.when)}</p>
                <div className="idea-facts">
                  <span className="chip">{say("{n} minutes", { n: c.minutes })}</span>
                  <span className="chip">{n === 1 ? say("1 question") : say("{n} questions", { n })}</span>
                  <span className="chip">{say.known(c.game)}</span>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => setUsing(c)}
                        aria-label={say("Use this idea: {name}", { name: say.known(c.name) })}>{say("Use this idea")}</button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card ideas-shelf" aria-labelledby="ideas-class">
        <h2 id="ideas-class">{say("From your class")}</h2>
        <p className="muted" style={{ margin: 0 }}>{say("Coming later: ideas from what your class found hard in their last games.")}</p>
      </section>

      {using && (
        <IdeaDialog card={using} grade={grade} onClose={() => setUsing(null)}
                    onMade={(made) => router.push("/teacher/quiz/" + made.quizId + "/edit?idea=" + encodeURIComponent(using.code))} />
      )}
    </div>
  );
}

/** "Use this idea": how the idea runs, then the grade, course and topic; it says what the draft will hold before making it. */
function IdeaDialog({ card, grade: startGrade, onClose, onMade }: {
  card: IdeaCard;
  grade: number;
  onClose: () => void;
  onMade: (made: IdeaMade) => void;
}) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const id = useId();
  const [grade, setGrade] = useState(startGrade);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [topics, setTopics] = useState<IdeaTopic[]>([]);
  const [standard, setStandard] = useState("");
  const [words, setWords] = useState("");
  const [typed, setTyped] = useState(false);
  const [preview, setPreview] = useState<IdeaPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subject = courses.find((c) => c.courseId === courseId)?.subject ?? "Other";
  const ok = topicOk(words);
  /** Whether this card takes any of its questions from the library (some are starting lines only). */
  const fromLibrary = card.slots.some((slot) => slot.fill === "LIBRARY");
  /** The typed words choose the library questions: a course is chosen and no topic of it. */
  const byWords = fromLibrary && !!courseId && topics.length > 0 && !standard;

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

  useEffect(() => {
    let stale = false;
    api<Course[]>("/api/v1/library/courses?grade=" + grade)
      .then((list) => { if (!stale) setCourses(list); })
      .catch(() => { if (!stale) setCourses([]); });
    return () => { stale = true; };
  }, [grade]);

  useEffect(() => {
    if (!courseId) {
      setTopics([]);
      return;
    }
    let stale = false;
    api<IdeaTopic[]>("/api/v1/ideas/topics?course=" + encodeURIComponent(courseId))
      .then((list) => { if (!stale) setTopics(list); })
      .catch(() => { if (!stale) setTopics([]); });
    return () => { stale = true; };
  }, [courseId]);

  // What the draft would hold, a moment after the choices settle.
  useEffect(() => {
    if (!ok) {
      setPreview(null);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      api<IdeaPreview>("/api/v1/ideas/" + encodeURIComponent(card.code) + "/preview",
        { method: "POST", body: ideaRequest(grade, courseId, standard, words, subject) })
        .then((p) => { if (!stale) setPreview(p); })
        .catch(() => { if (!stale) setPreview(null); });
    }, 350);
    return () => { stale = true; clearTimeout(timer); };
  }, [card.code, grade, courseId, standard, words, subject, ok]);

  function pickTopic(code: string) {
    setStandard(code);
    const topic = topics.find((t) => t.standard === code);
    // The topic's name becomes the words, unless the teacher has typed their own.
    if (topic && !typed) setWords(topicFromTitle(topic.title));
  }

  async function make() {
    setTried(true);
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      onMade(await api<IdeaMade>("/api/v1/ideas/" + encodeURIComponent(card.code) + "/draft",
        { method: "POST", body: ideaRequest(grade, courseId, standard, words, subject) }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not make the draft. Please try again.");
      setBusy(false);
    }
  }

  const invalid = tried && !ok;
  return (
    <dialog ref={dialog} className="email-dialog idea-dialog" aria-labelledby={titleId} onClose={onClose}
            {...({ closedby: "any" } as Record<string, string>)}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); make(); }} noValidate>
        <h2 id={titleId} style={{ margin: 0 }}>{say.known(card.name)}</h2>
        <p className="muted" style={{ margin: 0 }}>{say.known(card.when)}</p>
        <div>
          <strong>{say("How it runs")}</strong>
          <ol>{card.steps.map((s) => <li key={s}>{say.known(s)}</li>)}</ol>
        </div>
        {card.tip && <p className="hint" style={{ margin: 0 }}>{say.known(card.tip)}</p>}

        <div className="idea-fields">
          <div className="field">
            <label htmlFor={id + "-grade"}>{say("Grade")}</label>
            <select id={id + "-grade"} value={grade}
                    onChange={(e) => { setGrade(Number(e.target.value)); setCourseId(""); setStandard(""); }}>
              {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g, say)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={id + "-course"}>{say("Course")}</label>
            <select id={id + "-course"} value={courseId} onChange={(e) => { setCourseId(e.target.value); setStandard(""); }}>
              <option value="">{say("No course: I will write the questions")}</option>
              {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
            </select>
          </div>
          {courseId && topics.length > 0 && (
            <div className="field wide">
              <label htmlFor={id + "-topic"}>{say("Topic from the library")}</label>
              <select id={id + "-topic"} value={standard} onChange={(e) => pickTopic(e.target.value)}>
                <option value="">{say("Questions about the words I type")}</option>
                {topics.map((t) => <option key={t.standard} value={t.standard}>{t.title}</option>)}
                <option value={ANY_TOPIC}>{say("Any topic of this course")}</option>
              </select>
            </div>
          )}
          <div className="field wide">
            <label htmlFor={id + "-words"}>{say("What is the lesson about?")}</label>
            <input id={id + "-words"} type="text" value={words} maxLength={TOPIC_MAX} placeholder={say("e.g. fractions")}
                   aria-invalid={invalid} aria-describedby={id + "-words-hint"} autoComplete="off"
                   onChange={(e) => { setWords(e.target.value); setTyped(e.target.value.trim() !== ""); }} />
            <p className={invalid ? "hint hint-danger" : "hint"} id={id + "-words-hint"} role={invalid ? "alert" : undefined}>
              {invalid ? say("Type the topic in 2 to 50 characters, for example \"fractions\".")
                : byWords ? say("These words choose the library questions, and go into the quiz title and the starting lines.")
                : say("These words go into the quiz title and the starting lines.")}
            </p>
          </div>
        </div>

        <p className="idea-count" role="status">
          {!ok ? say("Type the topic to see what the draft will hold.")
            : !preview ? say("Counting the questions…")
            : preview.toWrite === 0 ? say("Ready from the library: {n}. Nothing is left for you to write.", { n: preview.ready })
            : preview.ready === 0 && !(courseId && fromLibrary) ? say("Starting lines for you to finish: {n}.", { n: preview.toWrite })
            : preview.ready === 0 && byWords ? say("Starting lines for you to finish: {n}. The library has no questions about these words in this course. Try fewer words, or choose a topic from the list.", { n: preview.toWrite })
            : preview.ready === 0 ? say("Starting lines for you to finish: {n}. The library has no questions for this choice.", { n: preview.toWrite })
            : say("Ready from the library: {ready}. Starting lines for you to finish: {write}.", { ready: preview.ready, write: preview.toWrite })}
        </p>
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={() => dialog.current?.close()} disabled={busy}>{say("Cancel")}</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Making the draft…") : say("Make the draft")}</button>
        </div>
      </form>
    </dialog>
  );
}
