"use client";

import { useEffect, useId, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { CHALLENGE_THEMES, monthLabel, monthProblem, type SchoolMonth, type SchoolMonths, themeMark } from "@/lib/challenge";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { LoadingState, PageHeader } from "@/components/ui/States";

export default function ChallengesPage() {
  return (
    <AppFrame>
      <Challenges />
    </AppFrame>
  );
}

/**
 * Part run P11: the school admin names each month's challenge for every student: its name, how many questions to answer
 * and a picture theme. A month left alone keeps its built-in name and the goal of 50. A month that is over cannot change.
 */
function Challenges() {
  const say = useSay();
  const me = useMe();
  const [data, setData] = useState<SchoolMonths | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<SchoolMonths>("/api/v1/school/challenges").then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the monthly challenges."));
  }, [me]);

  if (!isSchoolAdmin(me)) return <div className="alert alert-danger">{say("Monthly challenges are for your school's Quiz admins.")}</div>;
  return (
    <div className="stack">
      <PageHeader title={say("Monthly challenges")} />
      <p className="muted">{say("Every student gets one challenge a month: answer a number of questions. Give a month your school's own name, goal and picture, for example for a reading week. Months you leave alone keep their built-in name and a goal of 50.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!data && !error && <LoadingState rows={4} label={say("Loading the months")} />}
      {data && data.months.map((m) => (
        <MonthRow key={m.month} month={m} min={data.minGoal} max={data.maxGoal}
                  onSaved={(next) => setData((d) => d && { ...d, months: d.months.map((x) => (x.month === next.month ? next : x)) })} />
      ))}
    </div>
  );
}

function MonthRow({ month, min, max, onSaved }: { month: SchoolMonth; min: number; max: number; onSaved: (m: SchoolMonth) => void }) {
  const say = useSay();
  const id = useId();
  const [name, setName] = useState(month.name);
  const [goal, setGoal] = useState(String(month.goal));
  const [theme, setTheme] = useState(month.theme);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(reset: boolean) {
    const bad = reset ? null : monthProblem(name, Number(goal), min, max);
    if (bad) { setProblem(bad); return; }
    setBusy(true);
    setProblem(null);
    setSaved(false);
    try {
      const path = "/api/v1/school/challenges/" + month.month;
      const next = reset ? await api<SchoolMonth>(path, { method: "DELETE" })
        : await api<SchoolMonth>(path, { method: "PUT", body: { name: name.trim(), goal: Number(goal), theme } });
      setName(next.name); setGoal(String(next.goal)); setTheme(next.theme);
      setSaved(true);
      onSaved(next);
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save that month. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="card stack">
      <summary><strong>{monthLabel(month.month, say)}</strong> <span className="muted">· {say.known(month.name)} · {say("{n} questions", { n: month.goal })}{month.custom ? " · " + say("your school's") : ""}</span> <span aria-hidden="true">{themeMark(month.theme)}</span></summary>
      <FloatingInput id={id + "-n"} label={say("Name")} type="text" maxLength={40} value={name}
                     onChange={(e) => { setName(e.target.value); setSaved(false); }} />
      <FloatingInput id={id + "-g"} label={say("Questions to answer ({min} to {max})", { min, max })} type="number"
                     inputMode="numeric" min={min} max={max} value={goal}
                     onChange={(e) => { setGoal(e.target.value); setSaved(false); }} />
      <FloatingSelect id={id + "-t"} label={say("Picture")} value={theme}
                      onChange={(e) => { setTheme(e.target.value); setSaved(false); }}>
        {CHALLENGE_THEMES.map((t) => <option key={t.value} value={t.value}>{say.known(t.label)} {t.mark}</option>)}
      </FloatingSelect>
      {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
      {saved && <p className="hint" role="status">{say("Saved.")}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save(false)}>{say("Save")}</button>
        {month.custom && <button type="button" className="btn btn-light" disabled={busy} onClick={() => void save(true)}>{say("Use the built-in month")}</button>}
      </div>
    </details>
  );
}
