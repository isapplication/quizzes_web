"use client";

import { Suspense, useEffect, useId, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { myGroups } from "@/lib/classGroups";
import { useMe } from "@/lib/me";
import { GradeCourses, MyCourses } from "@/lib/courses";
import { PRACTICE_MAX_STANDARDS, PracticeMade, TEST_SIZES, testLine } from "@/lib/standardSets";
import { useSay } from "@/lib/say";
import { TEST_MINUTES } from "@/lib/timeLimit";

export default function PracticeTestRoute() {
  return (
    <AppFrame>
      <Suspense>
        <PracticeTestPage />
      </Suspense>
    </AppFrame>
  );
}

function PracticeTestPage() {
  const say = useSay();
  const me = useMe();
  const id = useId();

  // Step 1: class + course
  const [classCode, setClassCode] = useState(myGroups(me)[0]?.code ?? "");
  const [courseId, setCourseId] = useState("");
  const [grades, setGrades] = useState<GradeCourses[]>([]);
  const [gradesLoading, setGradesLoading] = useState(true);

  // Step 2: standards from selected course
  const [standards, setStandards] = useState<string[]>([]);
  const [standardsLoading, setStandardsLoading] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);

  // Step 3: size + time
  const [count, setCount] = useState<number>(20);
  const [minutes, setMinutes] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<PracticeMade | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load teacher's courses
  useEffect(() => {
    setGradesLoading(true);
    api<MyCourses>("/api/v1/courses/mine")
      .then((m) => { setGrades(m.grades); })
      .catch(() => setGrades([]))
      .finally(() => setGradesLoading(false));
  }, []);

  // Load testable standards when course changes
  useEffect(() => {
    if (!courseId) { setStandards([]); setChosen([]); return; }
    setStandardsLoading(true);
    setStandards([]);
    setChosen([]);
    setMade(null);
    api<string[]>("/api/v1/courses/" + encodeURIComponent(courseId) + "/testable-standards")
      .then(setStandards)
      .catch(() => setStandards([]))
      .finally(() => setStandardsLoading(false));
  }, [courseId]);

  function toggle(code: string) {
    setMade(null);
    setChosen((c) => c.includes(code) ? c.filter((x) => x !== code) : [...c, code]);
  }

  async function make() {
    setBusy(true);
    setError(null);
    setMade(null);
    try {
      setMade(await api<PracticeMade>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/practice-test",
        { method: "POST", body: { standards: chosen, count, minutes: minutes || null } }));
      setChosen([]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not make the test. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const full = chosen.length >= PRACTICE_MAX_STANDARDS;

  return (
    <>
      <PageHeader title={say("Practice test")} />
      <div className="page-body stack">
        <section className="card stack" aria-labelledby={id + "-class"}>
          <h2 id={id + "-class"} className="h4">{say("Group and course")}</h2>
          <p className="muted">{say("The practice test goes to the whole class. Pick a course to see which standards have published library questions to draw from.")}</p>
          <FloatingSelect id={id + "-cc"} label={say("Group")} value={classCode}
                          onChange={(e) => { setClassCode(e.target.value); setMade(null); }}>
            {me.classes.length === 0
              ? <option value="">{say("No classes")}</option>
              : myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
          </FloatingSelect>
          <FloatingSelect id={id + "-co"} label={say("Course")} value={courseId}
                          onChange={(e) => setCourseId(e.target.value)}>
            <option value="">{say("— choose a course —")}</option>
            {gradesLoading && <option disabled>{say("Loading courses…")}</option>}
            {grades.map((g) => (
              <optgroup key={g.grade} label={say("Grade {grade}", { grade: g.grade })}>
                {g.courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
              </optgroup>
            ))}
          </FloatingSelect>
        </section>

        {courseId && (
          <section className="card stack" aria-labelledby={id + "-stds"}>
            <h2 id={id + "-stds"} className="h4">{say("Standards")}</h2>
            <p className="muted">{say("Choose up to {practice_max_standards} standards to test. Only standards that have published library questions in this course are listed.", { practice_max_standards: PRACTICE_MAX_STANDARDS })}</p>
            {standardsLoading && <LoadingState label={say("Loading standards…")} />}
            {!standardsLoading && standards.length === 0 && (
              <p className="muted">{say("No published standards found in this course yet.")}</p>
            )}
            {!standardsLoading && standards.length > 0 && (
              <fieldset className="practice-choices">
                <legend className="sr-only">{say("Standards to test")}</legend>
                {standards.map((code) => (
                  <label key={code} className="check">
                    <input type="checkbox" checked={chosen.includes(code)}
                           disabled={!chosen.includes(code) && full}
                           onChange={() => toggle(code)} />
                    <span><strong>{code}</strong></span>
                  </label>
                ))}
              </fieldset>
            )}
          </section>
        )}

        {chosen.length > 0 && (
          <section className="card stack" aria-labelledby={id + "-opts"}>
            <h2 id={id + "-opts"} className="h4">{say("Size and time limit")}</h2>
            <FloatingSelect id={id + "-n"} label={say("Questions")} value={count}
                            onChange={(e) => setCount(Number(e.target.value))}>
              {TEST_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </FloatingSelect>
            <FloatingSelect id={id + "-t"} label={say("Time limit")} value={minutes}
                            onChange={(e) => setMinutes(Number(e.target.value))}>
              <option value={0}>{say("No time limit")}</option>
              {TEST_MINUTES.map((m) => <option key={m} value={m}>{say("{m} minutes", { m })}</option>)}
            </FloatingSelect>
            {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
            {made && <div className="alert alert-success" role="status">{say.known(testLine(made))}</div>}
            <div className="row">
              <button type="button" className="btn btn-primary" disabled={busy || me.classes.length === 0}
                      onClick={() => void make()}>
                {busy ? say("Making the test…") : say("Make practice test")}
              </button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
