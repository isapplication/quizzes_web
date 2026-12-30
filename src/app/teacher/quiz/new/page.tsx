"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/lib/me";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { QuizCourseField } from "@/components/QuizCourseField";
import { api, ApiError } from "@/lib/api";
import { addToKeptCourse } from "@/lib/courseBuilder";
import { NO_QUIZ_COURSE, type QuizCourse } from "@/lib/courses";
import { GRADES } from "@/lib/school";
import { useSay } from "@/lib/say";
import { PageHeader } from "@/components/ui/States";

export default function NewQuizPage() {
  return (
    <AppFrame>
      <NewQuiz />
    </AppFrame>
  );
}

/** "Create a quiz", or a story with {@code ?kind=story}: grade first, then course (from teacher's chosen courses), then the editor. */
function NewQuiz() {
  const say = useSay();
  const router = useRouter();
  const me = useMe();
  const asked = useSearchParams();
  const story = asked.get("kind") === "story" && me.stories === true;
  // ?course=1: the story is a step of the course waiting in this tab.
  const forCourse = story && asked.get("course") === "1";
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState(5);
  const [filedUnder, setFiledUnder] = useState<QuizCourse>(NO_QUIZ_COURSE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickGrade(g: number) {
    setGrade(g);
    setFiledUnder(NO_QUIZ_COURSE);
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ quizId: string }>("/api/v1/content/quizzes", { method: "POST", body: { title, subject: filedUnder.subject, grade, courseId: filedUnder.courseId, kind: story ? "STORY" : "QUIZ" } });
      if (forCourse) addToKeptCourse({ quizId: r.quizId, title });
      router.push("/teacher/quiz/" + r.quizId + "/edit" + (forCourse ? "?course=1" : ""));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not create the quiz. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say(story ? "Write a story" : "Create a quiz")}
                  description={say(story ? "Give it a name; you write the first page next." : "Give it a name; you add the questions next.")} />
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <FloatingInput id="nq-title" label={say("Title")} type="text" required maxLength={120} value={title} autoFocus
                       onChange={(e) => setTitle(e.target.value)} />
        <FloatingSelect id="nq-grade" label={say("Grade")} value={grade} onChange={(e) => pickGrade(Number(e.target.value))}>
          {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
        </FloatingSelect>
        <QuizCourseField id="nq" grade={grade} value={filedUnder} onChange={setFiledUnder} />
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? say("Creating…") : say(story ? "Create and write the first page" : "Create and add questions")}
          </button>
          {story && <Link className="btn btn-light" href={"/teacher/quiz/document" + (forCourse ? "?course=1" : "")}>{say("Make it from a PDF")}</Link>}
          {!story && <Link className="btn btn-light" href="/teacher/quiz/import">{say("Import a PowerPoint deck")}</Link>}
          {!story && <Link className="btn btn-light" href="/teacher/quiz/import-sheet">{say("Import from a spreadsheet")}</Link>}
        </div>
      </form>
    </div>
  );
}
