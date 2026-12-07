"use client";

/**
 * Mastery by standard (reports-over-time-plan.md, item B): a level badge that never relies on colour alone (an icon and
 * the word are always there), the class grid of students by standards, one standard's weekly line, and one student's list.
 */
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { CircleCheck, CircleDot, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { LineChart } from "@/components/LineChart";
import { Trend } from "@/components/Trend";
import { api, ApiError } from "@/lib/api";
import { rangeQuery, withQuery } from "@/lib/reports";
import {
  ClassMastery, Level, LEVEL_LABEL, levelRule, sparkValues, StandardSummary, StudentStandards,
} from "@/lib/trends";

const ICON: Record<Level, LucideIcon> = { MASTERED: CircleCheck, DEVELOPING: CircleDot, NEEDS_HELP: TriangleAlert, NOT_ENOUGH_DATA: Minus };
const TONE: Record<Level, string> = { MASTERED: "chip-ok", DEVELOPING: "chip-warn", NEEDS_HELP: "chip-danger", NOT_ENOUGH_DATA: "" };

/** A level as icon + word (+ the percent when there is one). */
export function LevelBadge({ level, percent, answered, compact }: { level: Level; percent?: number; answered?: number; compact?: boolean }) {
  const Icon = ICON[level];
  const has = percent !== undefined && (answered ?? 1) > 0;
  return (
    <span className={"chip level-badge " + TONE[level]}>
      <Icon aria-hidden="true" />
      {has && <span className="num">{percent}%</span>}
      {compact ? <span className="sr-only">{LEVEL_LABEL[level]}</span> : <span>{LEVEL_LABEL[level]}</span>}
    </span>
  );
}

export function LevelLegend({ rule }: { rule: string }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <ul className="level-legend" aria-label="What the levels mean">
        {(["MASTERED", "DEVELOPING", "NEEDS_HELP", "NOT_ENOUGH_DATA"] as Level[]).map((l) => <li key={l}><LevelBadge level={l} /></li>)}
      </ul>
      <p className="muted">{rule}</p>
    </div>
  );
}

/** The class's mastery: loaded when the tab opens. */
export function ClassMasteryPanel({ classCode, from, to }: { classCode: string; from: string; to: string }) {
  const [data, setData] = useState<ClassMastery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    api<ClassMastery>(withQuery("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/mastery", rangeQuery({ from, to }))).then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the mastery for this class."));
  }, [classCode, from, to]);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!data) return <LoadingState rows={4} label="Loading mastery by standard" />;
  if (data.standards.length === 0) {
    return (
      <EmptyState title="No standards in these results yet">
        Mastery follows the standard codes on questions. Add a standard code to your questions in the quiz editor (quizzes from the library already carry theirs), play them with this class, and each student&apos;s level appears here.
      </EmptyState>
    );
  }
  const selected = data.standards.find((s) => s.standard === open) ?? null;
  return (
    <div className="stack">
      <LevelLegend rule={levelRule(data)} />
      <p className="muted">The small grey number is the answers behind a level. On the &quot;Whole class&quot; row it is how many students mastered the standard, out of those who answered it. Select a standard to see it week by week.</p>
      <MasteryGrid data={data} open={open} onOpen={(s) => setOpen(open === s ? null : s)} />
      {selected && <StandardWeeks standard={selected} />}
    </div>
  );
}

function MasteryGrid({ data, open, onOpen }: { data: ClassMastery; open: string | null; onOpen: (standard: string) => void }) {
  const cap = useId();
  return (
    <div className="table-scroll mastery-grid" tabIndex={0} role="region" aria-labelledby={cap}>
      <table className="sticky-head">
        <caption id={cap} className="sr-only">Each student&apos;s level on each standard, weakest standards first. Select a standard heading to see its weekly line.</caption>
        <thead>
          <tr>
            <th scope="col">Student</th>
            {data.standards.map((s) => (
              <th key={s.standard} scope="col" className="num">
                <button type="button" className="linklike" aria-pressed={open === s.standard} onClick={() => onOpen(s.standard)}>{s.standard}</button>
              </th>
            ))}
          </tr>
          <tr className="mastery-summary">
            <th scope="row">Whole class</th>
            {data.standards.map((s) => (
              <td key={s.standard}><LevelBadge level={s.level} percent={s.percent} answered={s.answered} compact />
                <span className="muted mastery-count" title={s.mastered + " of " + s.students + " students mastered it"}>{s.mastered}/{s.students}</span></td>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.students.map((m) => (
            <tr key={m.userId}>
              <th scope="row"><Link href={"/teacher/reports/students/" + m.userId}>{m.name}</Link></th>
              {m.cells.map((c) => (
                <td key={c.standard}><LevelBadge level={c.level} percent={c.percent} answered={c.answered} compact />
                  {c.answered > 0 && <span className="muted mastery-count" title={c.answered + " answers"}>{c.answered}</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One standard across the class, week by week. */
function StandardWeeks({ standard }: { standard: StandardSummary }) {
  const weeks = standard.weekly.map((w) => w.weekStart);
  const any = standard.weekly.some((w) => w.percent !== null);
  return (
    <section className="card stack" aria-label={"Standard " + standard.standard + " by week"}>
      <h3>{standard.standard}</h3>
      <p className="muted">{standard.answered} answers from {standard.students} students: {standard.mastered} mastered, {standard.developing} developing, {standard.needsHelp} need help.</p>
      {any ? (
        <LineChart title={"Class: fully right on " + standard.standard} weeks={weeks} percent guide={50} guideLabel="Needs help line"
                   series={[{ name: "Fully right", values: standard.weekly.map((w) => w.percent) }]} />
      ) : <p className="muted">No answers on this standard in these weeks.</p>}
    </section>
  );
}

/** One student's standards, needs help first, each with a small weekly trend. */
export function StudentStandardsList({ studentId, from, to, own }: { studentId?: string; from: string; to: string; own?: boolean }) {
  const [data, setData] = useState<StudentStandards | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    const path = own ? "/api/v1/reports/me/mastery" : "/api/v1/reports/students/" + studentId + "/mastery";
    api<StudentStandards>(withQuery(path, rangeQuery({ from, to }))).then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the standards."));
  }, [studentId, own, from, to]);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!data) return <LoadingState rows={2} label="Loading standards" />;
  if (data.standards.length === 0) {
    return <p className="muted">No standard codes in these results yet, so there is nothing to show by standard.</p>;
  }
  return (
    <div className="stack">
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Standards">
        <table>
          <caption className="sr-only">Standards, needs help first</caption>
          <thead><tr><th scope="col">Standard</th><th scope="col">Level</th><th scope="col" className="num">Answers</th><th scope="col">By week</th></tr></thead>
          <tbody>
            {data.standards.map((s) => (
              <tr key={s.standard}>
                <th scope="row">{s.standard}</th>
                <td><LevelBadge level={s.level} percent={s.percent} answered={s.answered} /></td>
                <td className="num">{s.answered}</td>
                <td><Trend values={sparkValues(s.weekly)} label={"Fully right on " + s.standard} width={120} height={30} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{levelRule(data)}</p>
    </div>
  );
}
