"use client";

import { useEffect, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { api } from "@/lib/api";
import { chosenCourses, courseOfQuiz, SUBJECT_AREAS, type MyCourses, type QuizCourse } from "@/lib/courses";
import { useSay } from "@/lib/say";

const ANOTHER_SUBJECT = "another";
const KEPT_COURSE = "kept";

/**
 * The course a quiz is for, from the ones the teacher chose for the grade, or "Another subject" and its subject. A teacher
 * with no courses in the grade picks the subject only. Everything that suggests a game or a question type reads this choice.
 */
export function QuizCourseField({ id, grade, value, onChange }: {
  id: string; grade: number; value: QuizCourse; onChange: (next: QuizCourse) => void;
}) {
  const say = useSay();
  const [mine, setMine] = useState<MyCourses | null>(null);
  const [anotherSubject, setAnotherSubject] = useState(false);

  useEffect(() => {
    api<MyCourses>("/api/v1/courses/mine").then(setMine).catch(() => setMine(null));
  }, []);
  useEffect(() => setAnotherSubject(false), [grade]);

  const courses = chosenCourses(mine, grade);
  const chosen = courseOfQuiz(courses, value);
  // A course the teacher no longer has in their list, or never had: it is still the quiz's own.
  const keptCourse = !chosen && value.course ? value.course : null;
  const selected = chosen ? chosen.courseId : keptCourse ? KEPT_COURSE : anotherSubject || value.subject !== "Other" ? ANOTHER_SUBJECT : "";
  const picksCourse = courses.length > 0 || keptCourse !== null;

  function pickCourse(picked: string) {
    const course = courses.find((c) => c.courseId === picked);
    setAnotherSubject(picked === ANOTHER_SUBJECT);
    onChange({ subject: course?.subjectArea ?? "Other", course: course?.name ?? null, courseId: course?.courseId ?? null });
  }

  return (
    <div className="quiz-course">
      {picksCourse && (
        <FloatingSelect id={id + "-course"} label={say("Course")} value={selected} onChange={(e) => pickCourse(e.target.value)}>
          <option value="">{say("Choose a course")}</option>
          {keptCourse && <option value={KEPT_COURSE}>{keptCourse}</option>}
          {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
          <option value={ANOTHER_SUBJECT}>{say("Another subject")}</option>
        </FloatingSelect>
      )}
      {(!picksCourse || selected === ANOTHER_SUBJECT) && (
        <FloatingSelect id={id + "-subject"} label={say("Subject")} value={value.subject}
                        onChange={(e) => onChange({ subject: e.target.value, course: null, courseId: null })}>
          {SUBJECT_AREAS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
        </FloatingSelect>
      )}
    </div>
  );
}
