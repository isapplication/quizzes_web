"use client";

/**
 * Usage and adoption for the school admin (reports-over-time-plan.md, item C): how many teachers and students are
 * registered and active, how that moves week by week, which teachers have made Quiz a habit, and the quizzes used
 * most. Counts and teacher names only; a student's name never appears here.
 */
import { useEffect, useId, useState } from "react";
import { CircleCheck, CircleDot, CircleOff, type LucideIcon } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { LineChart } from "@/components/LineChart";
import { api, ApiError } from "@/lib/api";
import { rangeQuery, withQuery } from "@/lib/reports";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { activeWeeksText, Adoption, ADOPTION_LABEL, shareOf, Usage, weekLabel } from "@/lib/trends";

const ICON: Record<Adoption, LucideIcon> = { ADOPTED: CircleCheck, OCCASIONAL: CircleDot, NEVER: CircleOff };
const TONE: Record<Adoption, string> = { ADOPTED: "chip-ok", OCCASIONAL: "chip-warn", NEVER: "chip-danger" };

export function UsagePanel({ from, to }: { from: string; to: string }) {
  const say = useSay();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setUsage(null);
    setError(null);
    api<Usage>(withQuery("/api/v1/reports/school/usage", rangeQuery({ from, to }))).then(setUsage)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the usage report."));
  }, [from, to]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!usage) return <LoadingState label={say("Loading usage and adoption")} />;
  const k = usage.kpis;
  const weeks = usage.weekly.map((w) => w.weekStart);
  const quiet = usage.weekly.every((w) => w.games + w.assignments + w.activeStudents === 0);
  return (
    <div className="stack">
      <div className="report-cards" role="group" aria-label={say("Who uses IS Quiz")}>
        <div className="card"><span className="muted">{say("Teachers active")}</span><strong className="num">{say("{n} of {m}", { n: k.teachersActive, m: k.teachersRegistered })}</strong>
          <span className="muted">{say("{n}% hosted a game or made an assignment in these days", { n: shareOf(k.teachersActive, k.teachersRegistered) })}</span></div>
        <div className="card"><span className="muted">{say("Teachers using it regularly")}</span><strong className="num">{k.teachersAdopted}</strong>
          <span className="muted">{say("active in {n} of the last {m} weeks ({percent}%)", { n: usage.adoptedWeeks, m: usage.windowWeeks, percent: shareOf(k.teachersAdopted, k.teachersRegistered) })}</span></div>
        <div className="card"><span className="muted">{say("Teachers who never used it")}</span><strong className="num">{k.teachersNeverUsed}</strong>
          <span className="muted">{say("no game or assignment yet")}</span></div>
        <div className="card"><span className="muted">{say("Students active")}</span><strong className="num">{say("{n} of {m}", { n: k.studentsActive, m: k.studentsRegistered })}</strong>
          <span className="muted">{say("{n}% answered while signed in", { n: shareOf(k.studentsActive, k.studentsRegistered) })}</span></div>
        <div className="card"><span className="muted">{say("Quizzes created")}</span><strong className="num">{k.quizzesCreated}</strong>
          <span className="muted">{say("{n} published, {m} not published yet", { n: k.quizzesPublished, m: k.quizzesCreated - k.quizzesPublished })}</span></div>
      </div>

      {quiet ? (
        <EmptyState title={say("No activity in these days")}>{say("Nobody hosted a game, made an assignment or answered a question in this range. Try a longer range, or ask teachers to host a first game from the library.")}</EmptyState>
      ) : (
        <div className="usage-charts">
          <section className="card"><LineChart title={say("Active people by week")} weeks={weeks}
            series={[{ name: "Teachers", values: usage.weekly.map((w) => w.activeTeachers) },
              { name: "Students", values: usage.weekly.map((w) => w.activeStudents), dashed: true }]} people /></section>
          <section className="card"><LineChart title={say("Games and assignments by week")} weeks={weeks}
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
  const say = useSay();
  const cap = useId();
  if (usage.teachers.length === 0) return <EmptyState title={say("No teachers yet")}>{say("Teachers appear here when your school's system adds them or they sign up.")}</EmptyState>;
  return (
    <section className="card stack" aria-labelledby={cap}>
      <div>
        <h2 id={cap}>{say("Teachers")}</h2>
        <p className="muted">{say("Teachers who never used it come first. \"Uses it regularly\" means active in {adoptedWeeks} of the {windowWeeks} weeks from {adoptionFrom} to {to}.", { adoptedWeeks: usage.adoptedWeeks, windowWeeks: usage.windowWeeks, adoptionFrom: weekLabel(usage.adoptionFrom, say), to: weekLabel(usage.to, say) })}</p>
        <p className="muted">{say("Quizzes created are the ones staff wrote, made with AI or copied, not the practice sets IS Quiz makes. The school total also counts school admins and teachers who have left, and it falls when a quiz is deleted for good.")}</p>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={cap}>
        <table className="sticky-head adm-table">
          <caption className="sr-only">{say("Teachers and how often they use IS Quiz")}</caption>
          <thead>
            <tr><th scope="col">{say("Teacher")}</th><th scope="col">{say("Use")}</th><th scope="col" className="num">{say("Quizzes created")}</th><th scope="col" className="num">{say("Games")}</th><th scope="col" className="num">{say("Assignments")}</th>
              <th scope="col">{say("Active weeks")}</th><th scope="col">{say("Last active")}</th><th scope="col">{say("Last signed in")}</th></tr>
          </thead>
          <tbody>
            {usage.teachers.map((t) => {
              const Icon = ICON[t.status];
              return (
                <tr key={t.userId}>
                  <th scope="row">{t.name}</th>
                  <td><span className={"chip level-badge " + TONE[t.status]}><Icon aria-hidden="true" />{say.known(ADOPTION_LABEL[t.status])}</span></td>
                  <td className="num">{t.quizzesCreated}</td>
                  <td className="num">{t.games}</td>
                  <td className="num">{t.assignments}</td>
                  <td>{say.known(activeWeeksText(t.activeWeeks, usage.windowWeeks))}</td>
                  <td>{t.lastActiveAt ? new Date(t.lastActiveAt).toLocaleDateString(pageTag()) : say("Never")}</td>
                  <td>{t.lastSignInAt ? new Date(t.lastSignInAt).toLocaleDateString(pageTag()) : say("Never")}</td>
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
  const say = useSay();
  const cap = useId();
  if (usage.topQuizzes.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={cap}>
      <div>
        <h2 id={cap}>{say("Most used quizzes")}</h2>
        <p className="muted">{say("Games hosted plus assignments made in these days.")}</p>
      </div>
      <ol className="top-quizzes">
        {usage.topQuizzes.map((q, i) => (
          <li key={i}><span>{q.title}</span><span className="chip">{q.source === "LIBRARY" ? say("Library") : say("Your school")}</span><strong className="num">{q.uses}</strong></li>
        ))}
      </ol>
    </section>
  );
}
