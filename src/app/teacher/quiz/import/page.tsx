"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { DECK, deckProblem, importSlides } from "@/lib/content";
import { SUBJECT_AREAS, type MyCourses } from "@/lib/courses";
import { GRADES } from "@/lib/school";
import { PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { FileUp } from "lucide-react";

export default function ImportSlidesPage() {
  return (
    <AppFrame>
      <ImportSlides />
    </AppFrame>
  );
}

/**
 * "Import slides": a teacher chooses the PowerPoint deck they already teach from, and gets a quiz whose slides are
 * that deck — each slide as it looks, with its words — ready for them to add questions between. The file is checked
 * here for the wrong kind or size, in plain words, and again by the server. Nothing is published: the import opens
 * the editor on an unpublished draft.
 */
function ImportSlides() {
  const say = useSay();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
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

  function choose(chosen: File | undefined | null) {
    // A new choice clears the last complaint: nothing is said until there is something to say about this file.
    setError(null);
    if (!chosen) {
      setFile(null);
      return;
    }
    const problem = deckProblem(chosen);
    setFile(problem ? null : chosen);
    setError(problem);
  }

  async function send() {
    if (!file) {
      setError("Choose a PowerPoint .pptx file to import.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const made = await importSlides(file, subject, grade, courseId || null);
      router.push("/teacher/quiz/" + made.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message
        : "IS Quiz could not import that deck. Check your internet connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="stack narrow-page">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say("Import slides")}
                  description="Turn a PowerPoint deck you already teach from into a quiz. Every slide comes across as it
                               looks, with its words, and you add questions between them." />
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <div className="field">
          <span className="label" id="is-file-label">{say("PowerPoint file")}</span>
          <label className={file ? "file-drop chosen" : "file-drop"}>
            <FileUp aria-hidden="true" />
            <span className="file-drop-text">{file ? file.name : say("Choose a .pptx file")}</span>
            <span className="file-drop-sub">{file ? say("Choose another file") : say("or drop it here")}</span>
            <input id="is-file" type="file" accept={DECK.accept} required aria-labelledby="is-file-label"
                   aria-describedby="is-file-hint" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
          <p id="is-file-hint" className="hint">{say("A .pptx file up to 10 MB, with up to {maxSlides} slides. Google Slides and Keynote both save as .pptx (in Google Slides: File, Download, Microsoft PowerPoint).", { maxSlides: DECK.maxSlides })}</p>
        </div>
        <FloatingSelect id="is-grade" label={say("Grade")} value={grade} onChange={(e) => pickGrade(Number(e.target.value))}>
          {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
        </FloatingSelect>
        {courses.length > 0 ? (
          <FloatingSelect id="is-course" label={say("Course")} value={courseId} onChange={(e) => pickCourse(e.target.value)}>
            <option value="">{say("Choose a course")}</option>
            {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
          </FloatingSelect>
        ) : (
          <FloatingSelect id="is-subject" label={say("Subject")} value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECT_AREAS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
          </FloatingSelect>
        )}
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        <p className="hint" role="status">
          {busy
            ? say("Reading your slides and drawing each one. A long deck can take a minute; please keep this page open.")
            : say("Your deck is read once. IS Quiz does not keep the file itself, only the slides it made.")}
        </p>
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy || !file}>
            {busy ? say("Importing…") : say("Import and open the editor")}
          </button>
          <Link className="btn btn-light" href="/teacher/quiz/new">{say("Start from an empty quiz instead")}</Link>
        </div>
      </form>
    </div>
  );
}
