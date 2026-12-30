"use client";

import "@/theme/courses.css";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { courseAddress, COURSE_LIST_ID } from "@/lib/courseBuilder";
import { type Course, orderText } from "@/lib/courseSequence";
import { isIndependent, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";

/** The teacher's courses, with who finished each step; made and changed in the course builder. */
export function TeacherCourseList() {
  const say = useSay();
  const me = useMe();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(() => {
    setError(null);
    api<Course[]>("/api/v1/course-sequences/mine").then(setCourses)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your courses."));
  }, []);
  useEffect(load, [load]);

  // From the builder ("Save course", "Assignments"): this list is far down the home page, so bring the teacher to it.
  const heading = useRef<HTMLHeadingElement>(null);
  const loaded = courses !== null;
  useEffect(() => {
    if (loaded && window.location.hash === "#" + COURSE_LIST_ID) heading.current?.focus();
  }, [loaded]);

  async function remove(course: Course) {
    const sure = await confirm({
      title: "Delete this course?", confirmLabel: "Delete course", danger: true,
      message: "Its steps stay as ordinary assignments, with their results.",
    });
    if (!sure) return;
    try {
      await api("/api/v1/course-sequences/" + course.courseId, { method: "DELETE" });
      toast(say("The course is deleted."));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not delete that course.");
    }
  }

  const make = <Link className="btn btn-primary" href="/teacher/courses/new"><Plus aria-hidden="true" />{say("Make a course")}</Link>;
  if (isIndependent(me)) {
    return <p className="card muted">{say("Courses are for signed-in students, and a personal workspace has no student accounts. Share your stories one by one with a link instead.")}</p>;
  }
  return (
    <section className="stack" aria-labelledby={COURSE_LIST_ID}>
      <div className="row course-list-head">
        <h2 id={COURSE_LIST_ID} ref={heading} tabIndex={-1} style={{ scrollMarginBlockStart: "6rem" }}>{say("Courses")}</h2>
        {courses && courses.length > 0 && make}
      </div>
      {error && <ErrorState message={say.known(error)} onRetry={load} />}
      {!courses && !error && (
        <div className="course-steps" role="status">
          <span className="sr-only">{say("Loading your courses")}</span>
          <span className="course-shape" /><span className="course-shape" />
        </div>
      )}
      {courses?.length === 0 && (
        <EmptyState title={say("Make your first course")} action={make}>
          {say("Put stories, videos, documents and quizzes in order. Your class does them step by step.")}
        </EmptyState>
      )}
      {courses?.map((c) => (
        <article key={c.courseId} className="card stack con-stack-sm" aria-labelledby={"course-" + c.courseId}>
          <div className="row course-list-head">
            <div>
              <h3 id={"course-" + c.courseId}><Link href={courseAddress(c.courseId)}>{c.title}</Link></h3>
              <p className="hint">{say.known(orderText(c))}</p>
            </div>
            <span className="row">
              <Link className="btn btn-light" href={courseAddress(c.courseId)}>{say("Edit")}<span className="sr-only"> {c.title}</span></Link>
              <MoreMenu label={say("More for {title}", { title: c.title })}>
                <Link href={courseAddress(c.courseId) + "/try"}>{say("Try the course")}</Link>
                <button type="button" onClick={() => void remove(c)}>{say("Delete course")}</button>
              </MoreMenu>
            </span>
          </div>
          <ol className="course-steps">
            {c.steps.map((s, i) => (
              <li key={s.assignmentId} className="course-step">
                <span className="course-mark" aria-hidden="true">{i + 1}</span>
                <span className="course-words">
                  <Link href={"/teacher/assignments/" + s.assignmentId}>{s.title}</Link>
                  <StepFacts step={s} />
                </span>
              </li>
            ))}
          </ol>
        </article>
      ))}
      {confirmDialog}
    </section>
  );
}

/** What a teacher should know of a step: how many finished it, and anything about it that needs them. */
export function StepFacts({ step }: { step: Course["steps"][number] }) {
  const say = useSay();
  const facts = step.forTeacher;
  if (!facts) return null;
  return (
    <span className="course-chips">
      {step.story && <span className="chip">{say("Story")}</span>}
      <span className="hint">{facts.classSize ? say("{n} of {total} finished", { n: facts.finished, total: facts.classSize }) : say("{n} finished", { n: facts.finished })}</span>
      {facts.inTrash && <span className="chip chip-warn">{say("In your trash")}</span>}
      {facts.newVersion && <span className="chip chip-new">{say("New version")}</span>}
      {facts.closed && <span className="chip">{say("Closed")}</span>}
    </span>
  );
}
