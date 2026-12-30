"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/lib/me";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { SUBJECT_AREAS, type MyCourses } from "@/lib/courses";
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
  const askedKind = useSearchParams().get("kind");
  const story = askedKind === "story" && me.stories === true;
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState(5);
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState<string>("Other");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<MyCourses | null>(null);

  useEffect(() => {
    api<MyCourses>("/api/v1/courses/mine").then(setMine).catch(() => setMine(null));
  }, []);

  const courses = mine?.grades.find((x) => x.grade === grade)?.courses.filter((c) => c.chosen) ?? [];

  function pickGrade(g: number) {
    setGrade(g);
    setCourseId("");
    setSubject("Other");
  }

  function pickCourse(id: string) {
    setCourseId(id);
    const c = courses.find((x) => x.courseId === id);
    setSubject(c?.subjectArea ?? "Other");
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ quizId: string }>("/api/v1/content/quizzes", { method: "POST", body: { title, subject, grade, courseId: courseId || null, kind: story ? "STORY" : "QUIZ" } });
      router.push("/teacher/quiz/" + r.quizId + "/edit");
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
        {courses.length > 0 ? (
          <FloatingSelect id="nq-course" label={say("Course")} value={courseId} onChange={(e) => pickCourse(e.target.value)}>
            <option value="">{say("Choose a course")}</option>
            {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
          </FloatingSelect>
        ) : (
          <FloatingSelect id="nq-subject" label={say("Subject")} value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECT_AREAS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
          </FloatingSelect>
        )}
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? say("Creating…") : say(story ? "Create and write the first page" : "Create and add questions")}
          </button>
          {story && <Link className="btn btn-light" href="/teacher/quiz/document">{say("Make it from a PDF")}</Link>}
          {!story && <Link className="btn btn-light" href="/teacher/quiz/import">{say("Import a PowerPoint deck")}</Link>}
          {!story && <Link className="btn btn-light" href="/teacher/quiz/import-sheet">{say("Import from a spreadsheet")}</Link>}
        </div>
      </form>
    </div>
  );
}
