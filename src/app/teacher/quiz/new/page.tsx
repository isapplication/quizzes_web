"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, SUBJECTS } from "@/lib/content";
import type { MyCourses } from "@/lib/courses";
import { GRADES } from "@/lib/school";
import { PageHeader } from "@/components/ui/States";

export default function NewQuizPage() {
  return (
    <AppFrame>
      <NewQuiz />
    </AppFrame>
  );
}

/** "Create a quiz": a title, subject and grade, then the editor. */
function NewQuiz() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<string>("Other");
  const [grade, setGrade] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ quizId: string }>("/api/v1/content/quizzes", { method: "POST", body: { title, subject, grade } });
      router.push("/teacher/quiz/" + r.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not create the quiz. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title="Create a quiz" description="Give it a name; you add the questions next." />
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <FloatingInput id="nq-title" label="Title" type="text" required maxLength={120} value={title} autoFocus
                       onChange={(e) => setTitle(e.target.value)} />
        <div className="form-grid">
          <FloatingSelect id="nq-subject" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </FloatingSelect>
          <FloatingSelect id="nq-grade" label="Grade" value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
            {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? "Kindergarten" : "Grade " + g}</option>)}
          </FloatingSelect>
        </div>
        <CoursesNote grade={grade} />
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? "Creating…" : "Create and add questions"}
          </button>
          <Link className="btn btn-light" href="/teacher/quiz/import">Import a PowerPoint deck</Link>
        </div>
      </form>
          <Link className="btn btn-light" href="/teacher/quiz/import-sheet">Import from a spreadsheet</Link>
    </div>
  );
}
