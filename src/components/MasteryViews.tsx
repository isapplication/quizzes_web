"use client";

/**
 * Mastery by standard (reports-over-time-plan.md, item B): a level badge that never relies on colour alone (an icon and
 * the word are always there), the class grid of students by standards, one standard's weekly line, and one student's list.
 */
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { CircleCheck, CircleDot, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { LineChart } from "@/components/LineChart";
import { Trend } from "@/components/Trend";
import { api, ApiError } from "@/lib/api";
import { lastYearText, onlyLastYear, previousRange } from "@/lib/lastYear";
import { rangeQuery, withQuery } from "@/lib/reports";
import { ClassLeagueCard } from "@/components/ClassLeagueCard";
import { ClassWorldCard } from "@/components/ClassWorldCard";
import { PracticeTestMaker } from "@/components/PracticeTestMaker";
import { ReviewDue } from "@/components/ReviewDue";
import { PRACTICE_MAX_STANDARDS, PracticeMade, practiceLine, sourceLine, StandardText } from "@/lib/standardSets";
import {
  ClassMastery, Level, LEVEL_LABEL, levelRule, sparkValues, StandardSummary, StudentStandards,
} from "@/lib/trends";

const ICON: Record<Level, LucideIcon> = { MASTERED: CircleCheck, DEVELOPING: CircleDot, NEEDS_HELP: TriangleAlert, NOT_ENOUGH_DATA: Minus };
const TONE: Record<Level, string> = { MASTERED: "chip-ok", DEVELOPING: "chip-warn", NEEDS_HELP: "chip-danger", NOT_ENOUGH_DATA: "" };

/** A level as icon + word (+ the percent when there is one). */
export function LevelBadge({ level, percent, answered, compact }: { level: Level; percent?: number; answered?: number; compact?: boolean }) {
  const say = useSay();
  const Icon = ICON[level];
  const has = percent !== undefined && (answered ?? 1) > 0;
  return (
    <span className={"chip level-badge " + TONE[level]}>
      <Icon aria-hidden="true" />
      {has && <span className="num">{percent}%</span>}
      {compact ? <span className="sr-only">{say(LEVEL_LABEL[level])}</span> : <span>{say(LEVEL_LABEL[level])}</span>}
    </span>
  );
}

export function LevelLegend({ rule }: { rule: string }) {
  const say = useSay();
  return (
    <div className="stack" style={{ gap: 6 }}>
      <ul className="level-legend" aria-label={say("What the levels mean")}>
        {(["MASTERED", "DEVELOPING", "NEEDS_HELP", "NOT_ENOUGH_DATA"] as Level[]).map((l) => <li key={l}><LevelBadge level={l} /></li>)}
      </ul>
      <p className="muted">{say.known(rule)}</p>
    </div>
  );
}

/** The class's mastery: loaded when the tab opens. */
export function ClassMasteryPanel({ classCode, from, to }: { classCode: string; from: string; to: string }) {
  const say = useSay();
  const [data, setData] = useState<ClassMastery | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    api<ClassMastery>(withQuery("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/mastery", rangeQuery({ from, to }))).then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the mastery for this class."));
  }, [classCode, from, to]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!data) return <LoadingState label={say("Loading mastery by standard")} />;
  if (data.standards.length === 0) {
    return (
      <div className="stack">
      <EmptyState title={say("No standards in these results yet")}>{say("Mastery follows the standard codes on questions. Add a standard code to your questions in the quiz editor (quizzes from the library already carry theirs), play them with this class, and each student's level appears here.")}</EmptyState>
      <ClassWorldCard classCode={classCode} townOnly />
      </div>
    );
  }
  const selected = data.standards.find((s) => s.standard === open) ?? null;
  return (
    <div className="stack">
      <LevelLegend rule={levelRule(data, say)} />
      <p className="muted">{say("The small grey number is the answers behind a level. On the \"Whole class\" row it is how many students mastered the standard, out of those who answered it. Select a standard to see it week by week.")}</p>
      <MasteryGrid data={data} open={open} onOpen={(s) => setOpen(open === s ? null : s)} />
      {selected && <StandardWeeks standard={selected} text={data.texts?.[selected.standard]} />}
      <PractiseWeak data={data} from={from} to={to} />
      <ReviewDue classCode={classCode} />
      <PracticeTestMaker classCode={classCode} standards={data.standards.map((x) => x.standard)} />
      <ClassLeagueCard classCode={classCode} />
      <ClassWorldCard classCode={classCode} />
      <WeeklyPractice classCode={classCode} />
    </div>
  );
}

function MasteryGrid({ data, open, onOpen }: { data: ClassMastery; open: string | null; onOpen: (standard: string) => void }) {
  const say = useSay();
  const cap = useId();
  return (
    <div className="table-scroll mastery-grid" tabIndex={0} role="region" aria-labelledby={cap}>
      <table className="sticky-head">
        <caption id={cap} className="sr-only">{say("Each student's level on each standard, weakest standards first. Select a standard heading to see its weekly line.")}</caption>
        <thead>
          <tr>
            <th scope="col">{say("Student")}</th>
            {data.standards.map((s) => (
              <th key={s.standard} scope="col" className="num">
                <button type="button" className="linklike" aria-pressed={open === s.standard} onClick={() => onOpen(s.standard)}
                        title={data.texts?.[s.standard]?.text}>{s.standard}</button>
              </th>
            ))}
          </tr>
          <tr className="mastery-summary">
            <th scope="row">{say("Whole class")}</th>
            {data.standards.map((s) => (
              <td key={s.standard}><LevelBadge level={s.level} percent={s.percent} answered={s.answered} compact />
                <span className="muted mastery-count" title={say("{mastered} of {students} students mastered it", { mastered: s.mastered, students: s.students })}>{s.mastered}/{s.students}</span></td>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.students.map((m) => (
            <tr key={m.userId}>
              <th scope="row"><Link href={"/teacher/reports/students/" + m.userId}>{m.name}</Link></th>
              {m.cells.map((c) => (
                <td key={c.standard}><LevelBadge level={c.level} percent={c.percent} answered={c.answered} compact />
                  {c.answered > 0 && <span className="muted mastery-count" title={say("{answered} answers", { answered: c.answered })}>{c.answered}</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One standard across the class, week by week. */
function StandardWeeks({ standard, text }: { standard: StandardSummary; text?: StandardText }) {
  const say = useSay();
  const weeks = standard.weekly.map((w) => w.weekStart);
  const any = standard.weekly.some((w) => w.percent !== null);
  return (
    <section className="card stack" aria-label={say("Standard {standard} by week", { standard: standard.standard })}>
      <h3>{standard.standard}</h3>
      {text && <StandardWords text={text} />}
      <p className="muted">{say("{answered} answers from {students} students: {mastered} mastered, {developing} developing, {needsHelp} need help.", { answered: standard.answered, students: standard.students, mastered: standard.mastered, developing: standard.developing, needsHelp: standard.needsHelp })}</p>
      {any ? (
        <LineChart title={say("Class: fully right on {standard}", { standard: standard.standard })} weeks={weeks} percent guide={50} guideLabel={say("Needs help line")}
                   series={[{ name: "Fully right", values: standard.weekly.map((w) => w.percent) }]} />
      ) : <p className="muted">{say("No answers on this standard in these weeks.")}</p>}
    </section>
  );
}

/**
 * One student's standards, needs help first, each with a small weekly trend. Part run P12: with {@code compare}, each
 * standard also shows its level in the period just before (last year, for a year's view), and the standards answered
 * only then are listed, so nothing mastered is lost in a new year.
 */
export function StudentStandardsList({ studentId, from, to, own, hideWhenEmpty, heading, compare }: {
  studentId?: string; from: string; to: string; own?: boolean; hideWhenEmpty?: boolean; heading?: string; compare?: boolean }) {
  const say = useSay();
  const [data, setData] = useState<StudentStandards | null>(null);
  const [before, setBefore] = useState<StudentStandards | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setBefore(null);
    setError(null);
    const path = own ? "/api/v1/reports/me/mastery" : "/api/v1/reports/students/" + studentId + "/mastery";
    api<StudentStandards>(withQuery(path, rangeQuery({ from, to }))).then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the standards."));
    const prev = compare ? previousRange(from, to) : null;
    // Last year's levels are extra: if they cannot be loaded, the column simply stays empty.
    if (prev) api<StudentStandards>(withQuery(path, rangeQuery(prev))).then(setBefore).catch(() => setBefore(null));
  }, [studentId, own, from, to, compare]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!data) return <LoadingState label={say("Loading standards")} />;
  const earlier = before ? new Map(before.standards.map((s) => [s.standard, s])) : null;
  const gone = before ? onlyLastYear(data.standards, before.standards) : [];
  const lastList = gone.map((s) => s.standard + " (" + lastYearText(s, say) + ")").join(", ");
  if (data.standards.length === 0 && gone.length === 0 && hideWhenEmpty) return null;
  if (data.standards.length === 0) {
    return (
      <div className="stack">
        {heading && gone.length > 0 && <h2>{say.known(heading)}</h2>}
        <p className="muted">{say("No standard codes in these results yet, so there is nothing to show by standard.")}</p>
        {gone.length > 0 && <p className="muted">{say("From last year: {list}.", { list: lastList })}</p>}
      </div>
    );
  }
  return (
    <div className="stack">
      {heading && <h2>{say.known(heading)}</h2>}
      <div className="table-scroll" tabIndex={0} role="region" aria-label={say("Standards")}>
        <table>
          <caption className="sr-only">{say("Standards, needs help first")}</caption>
          <thead><tr><th scope="col">{say("Standard")}</th><th scope="col">{say("Level")}</th>{earlier && <th scope="col">{say("Last year")}</th>}<th scope="col" className="num">{say("Answers")}</th><th scope="col">{say("By week")}</th></tr></thead>
          <tbody>
            {data.standards.map((s) => (
              <tr key={s.standard}>
                <th scope="row">{s.standard}{data.texts?.[s.standard] && <StandardWords text={data.texts[s.standard]} />}
                  {s.due && <span className="chip chip-warn" title={say("One of this skill's questions is due for review")}>{say("Review soon")}</span>}</th>
                <td><LevelBadge level={s.level} percent={s.percent} answered={s.answered} /></td>
                {earlier && <td className="muted">{lastYearText(earlier.get(s.standard), say)}</td>}
                <td className="num">{s.answered}</td>
                <td><Trend values={sparkValues(s.weekly)} label={say("Fully right on {standard}", { standard: s.standard })} width={120} height={30} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {gone.length > 0 && (
        <p className="muted">{say("From last year, not answered yet this year: {list}.", { list: lastList })}</p>
      )}
      <p className="muted">{levelRule(data, say)}</p>
    </div>
  );
}

/** A standard's text, with the set it comes from (and that set's licence note) in small print. */
function StandardWords({ text }: { text: StandardText }) {
  const say = useSay();
  return (
    <span className="standard-words">
      <span>{text.text}</span>
      <span className="muted">{say.known(sourceLine(text))}</span>
    </span>
  );
}

/**
 * "Practise weak standards" (differentiators-wave1-plan.md, F6): the teacher picks up to five standards, and the students
 * who need help on any of them get a short practice quiz as an assignment only they see.
 */
function PractiseWeak({ data, from, to }: { data: ClassMastery; from: string; to: string }) {
  const say = useSay();
  const weak = data.standards.filter((s) => s.needsHelp > 0);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<PracticeMade | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  if (weak.length === 0) return null;

  function toggle(code: string) {
    setMade(null);
    setChosen((c) => c.includes(code) ? c.filter((x) => x !== code) : [...c, code]);
  }

  async function make() {
    setBusy(true);
    setError(null);
    setMade(null);
    try {
      const m = await api<PracticeMade>("/api/v1/reports/classes/" + encodeURIComponent(data.classCode) + "/practice",
        { method: "POST", body: { standards: chosen, from, to } });
      setMade(m);
      setChosen([]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not make the practice. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const full = chosen.length >= PRACTICE_MAX_STANDARDS;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h3 id={id}>{say("Practise weak standards")}</h3>
      <p className="muted">{say("Choose up to {practice_max_standards} standards. Students who need help on any of them get a short practice quiz from your school's quizzes and the library. Only they see it.", { practice_max_standards: PRACTICE_MAX_STANDARDS })}</p>
      <fieldset className="practice-choices">
        <legend className="sr-only">{say("Standards to practise")}</legend>
        {weak.map((s) => (
          <label key={s.standard} className="check">
            <input type="checkbox" checked={chosen.includes(s.standard)} disabled={!chosen.includes(s.standard) && full}
                   onChange={() => toggle(s.standard)} />
            <span><strong>{s.standard}</strong>{" "}<span className="muted">{say("{needsHelp} need help", { needsHelp: s.needsHelp })}</span>
              {data.texts?.[s.standard] && <span className="muted"> · {data.texts[s.standard].text}</span>}</span>
          </label>
        ))}
      </fieldset>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {made && <div className="alert alert-success" role="status">{say.known(practiceLine(made))}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || chosen.length === 0} onClick={make}>
          {busy ? say("Making the practice…") : say("Make practice")}
        </button>
      </div>
    </section>
  );
}

/** Every Monday morning, a practice for each group of students who share the same two weakest standards. */
function WeeklyPractice({ classCode }: { classCode: string }) {
  const say = useSay();
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const path = "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/weekly-practice";
  useEffect(() => {
    setOn(null);
    setError(null);
    api<{ on: boolean }>(path).then((w) => setOn(w.on))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the weekly practice setting."));
  }, [path]);

  async function change(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      const w = await api<{ on: boolean }>(path, { method: "PUT", body: { on: next } });
      setOn(w.on);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not change the weekly practice. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h3 id={id}>{say("Weekly practice")}</h3>
      <label className="check">
        <input type="checkbox" checked={on === true} disabled={on === null || busy} onChange={(e) => change(e.target.checked)}
               aria-describedby={id + "-hint"} />
        <span>{say("Make practice for weak standards every Monday")}</span>
      </label>
      <p className="muted" id={id + "-hint"}>{say("Students who need help get a practice on their two weakest standards, assigned to them only. You see each one in your assignments.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
    </section>
  );
}
