"use client";

/**
 * Usage and adoption for the school admin (reports-over-time-plan.md, item C): how many teachers and students are
 * registered and active, how that moves week by week, which teachers have made Quizplayo a habit, and the quizzes used
 * most. Counts and teacher names only; a student's name never appears here.
 */
import { useEffect, useId, useState } from "react";
import { CircleCheck, CircleDot, CircleOff, type LucideIcon } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { LineChart } from "@/components/LineChart";
import { api, ApiError } from "@/lib/api";
import { rangeQuery, withQuery } from "@/lib/reports";
import { activeWeeksText, Adoption, ADOPTION_LABEL, shareOf, Usage, weekLabel } from "@/lib/trends";

const ICON: Record<Adoption, LucideIcon> = { ADOPTED: CircleCheck, OCCASIONAL: CircleDot, NEVER: CircleOff };
const TONE: Record<Adoption, string> = { ADOPTED: "chip-ok", OCCASIONAL: "chip-warn", NEVER: "chip-danger" };

export function UsagePanel({ from, to }: { from: string; to: string }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setUsage(null);
    setError(null);
    api<Usage>(withQuery("/api/v1/reports/school/usage", rangeQuery({ from, to }))).then(setUsage)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the usage report."));
  }, [from, to]);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!usage) return <LoadingState rows={5} label="Loading usage and adoption" />;
  const k = usage.kpis;
  const weeks = usage.weekly.map((w) => w.weekStart);
  const quiet = usage.weekly.every((w) => w.games + w.assignments + w.activeStudents === 0);
  return (
    <div className="stack">
      <div className="report-cards" role="group" aria-label="Who uses IS Quiz">
        <div className="card"><span className="muted">Teachers active</span><strong className="num">{k.teachersActive} of {k.teachersRegistered}</strong>
          <span className="muted">{shareOf(k.teachersActive, k.teachersRegistered)}% hosted a game or made an assignment in these days</span></div>
        <div className="card"><span className="muted">Teachers using it regularly</span><strong className="num">{k.teachersAdopted}</strong>
          <span className="muted">active in {usage.adoptedWeeks} of the last {usage.windowWeeks} weeks ({shareOf(k.teachersAdopted, k.teachersRegistered)}%)</span></div>
        <div className="card"><span className="muted">Teachers who never used it</span><strong className="num">{k.teachersNeverUsed}</strong>
          <span className="muted">no game or assignment yet</span></div>
        <div className="card"><span className="muted">Students active</span><strong className="num">{k.studentsActive} of {k.studentsRegistered}</strong>
          <span className="muted">{shareOf(k.studentsActive, k.studentsRegistered)}% answered while signed in</span></div>
      </div>

      {quiet ? (
        <EmptyState title="No activity in these days">
          Nobody hosted a game, made an assignment or answered a question in this range. Try a longer range, or ask teachers to host a first game from the library.
        </EmptyState>
      ) : (
        <div className="usage-charts">
          <section className="card"><LineChart title="Active people by week" weeks={weeks}
            series={[{ name: "Teachers", values: usage.weekly.map((w) => w.activeTeachers) },
              { name: "Students", values: usage.weekly.map((w) => w.activeStudents), dashed: true }]} unit="people" /></section>
          <section className="card"><LineChart title="Games and assignments by week" weeks={weeks}
            series={[{ name: "Games", values: usage.weekly.map((w) => w.games) },
              { name: "Assignments", values: usage.weekly.map((w) => w.assignments), dashed: true }]} /></section>
        </div>
      )}
      <TeacherTable usage={usage} />
      <TopQuizzes usage={usage} />
    </div>
  );
}

function TeacherTable({ usage }: { usage: Usage }) {
  const cap = useId();
  if (usage.teachers.length === 0) return <EmptyState title="No teachers yet">Teachers appear here when your school&apos;s system adds them or they sign up.</EmptyState>;
  return (
    <section className="card stack" aria-labelledby={cap}>
      <div>
        <h2 id={cap}>Teachers</h2>
        <p className="muted">Teachers who never used it come first. &quot;Uses it regularly&quot; means active in {usage.adoptedWeeks} of the {usage.windowWeeks} weeks from {weekLabel(usage.adoptionFrom)} to {weekLabel(usage.to)}.</p>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={cap}>
        <table className="sticky-head adm-table">
          <caption className="sr-only">Teachers and how often they use IS Quiz</caption>
          <thead>
            <tr><th scope="col">Teacher</th><th scope="col">Use</th><th scope="col" className="num">Games</th><th scope="col" className="num">Assignments</th>
              <th scope="col">Active weeks</th><th scope="col">Last active</th><th scope="col">Last signed in</th></tr>
          </thead>
          <tbody>
            {usage.teachers.map((t) => {
              const Icon = ICON[t.status];
              return (
                <tr key={t.userId}>
                  <th scope="row">{t.name}</th>
                  <td><span className={"chip level-badge " + TONE[t.status]}><Icon aria-hidden="true" />{ADOPTION_LABEL[t.status]}</span></td>
                  <td className="num">{t.games}</td>
                  <td className="num">{t.assignments}</td>
                  <td>{activeWeeksText(t.activeWeeks, usage.windowWeeks)}</td>
                  <td>{t.lastActiveAt ? new Date(t.lastActiveAt).toLocaleDateString() : "Never"}</td>
                  <td>{t.lastSignInAt ? new Date(t.lastSignInAt).toLocaleDateString() : "Never"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function TopQuizzes({ usage }: { usage: Usage }) {
  const cap = useId();
  if (usage.topQuizzes.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={cap}>
      <div>
        <h2 id={cap}>Most used quizzes</h2>
        <p className="muted">Games hosted plus assignments made in these days.</p>
      </div>
      <ol className="top-quizzes">
        {usage.topQuizzes.map((q, i) => (
          <li key={i}><span>{q.title}</span><span className="chip">{q.source === "LIBRARY" ? "Library" : "Your school"}</span><strong className="num">{q.uses}</strong></li>
        ))}
      </ol>
    </section>
  );
}
