"use client";

import "@/theme/courses.css";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { StudentCourse } from "@/components/Courses";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { courseAddress, COURSES_ON_HOME } from "@/lib/courseBuilder";
import { asTried, type Course, type CourseStep } from "@/lib/courseSequence";
import { useSay } from "@/lib/say";

export default function TryCoursePage() {
  return <AppFrame><TryCourse /></AppFrame>;
}

/** The course as a student meets it, for its teacher: which steps are finished is known only to this page. */
function TryCourse() {
  const say = useSay();
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<Course | null>(null);
  const [finished, setFinished] = useState<ReadonlySet<string>>(new Set());
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<Course[]>("/api/v1/course-sequences/mine")
      .then((mine) => {
        const found = mine.find((c) => c.courseId === courseId);
        if (found) setCourse(found);
        else setError("That course was not found. It may have been deleted.");
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your courses."));
  }, [courseId]);
  useEffect(load, [load]);
  const tried = useMemo(() => (course ? asTried(course, finished) : null), [course, finished]);

  /** Through a practice link, so the teacher's try never counts for the class. */
  async function openStep(step: CourseStep) {
    // Opened before the link is made: a browser blocks a tab that opens later than the press.
    const tab = window.open("about:blank", "_blank");
    setOpening(true);
    setError(null);
    try {
      const { quizId, libraryQuizId } = step.forTeacher ?? {};
      const made = await api<{ code: string }>("/api/v1/assignments/practice-link", { method: "POST", body: libraryQuizId ? { libraryQuizId } : { quizId } });
      if (tab) tab.location.href = "/a/" + made.code;
      else setError("Your browser blocked the new tab. Allow pop-ups for this site, then open the step again.");
    } catch (e) {
      tab?.close();
      setError(e instanceof ApiError ? e.message : "IS Quiz could not open that step. Please try again.");
    }
    setOpening(false);
  }

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: COURSES_ON_HOME, label: "Assignments" }]} title={say("Try the course")}
                  description={say("Go through it as a student does. Nothing here is saved or counted for your class.")}
                  action={<Link className="btn btn-light" href={courseAddress(courseId)}>{say("Edit your course")}</Link>} />
      {error && <ErrorState message={say.known(error)} onRetry={course ? undefined : load} />}
      {!course && !error && <LoadingState label={say("Loading your courses")} />}
      {tried && (
        <div className="card stack">
          <StudentCourse course={tried} tryStep={(step) => (
            <span className="row">
              <button type="button" className="btn btn-light" disabled={opening} onClick={() => void openStep(step)}>
                {say("Open the step")}<ExternalLink aria-hidden="true" /><span className="sr-only"> {step.title} {say("(opens in a new tab)")}</span>
              </button>
              <button type="button" className="btn btn-light" onClick={() => setFinished(new Set([...finished, step.assignmentId]))}>
                {say("I finished it")}<span className="sr-only"> {step.title}</span>
              </button>
            </span>
          )} />
          {finished.size > 0 && <button type="button" className="btn btn-light" onClick={() => setFinished(new Set())}>{say("Start over")}</button>}
        </div>
      )}
    </div>
  );
}
