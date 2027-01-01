"use client";

import { Gamepad2, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { LineChart } from "@/components/LineChart";
import { LevelBadge } from "@/components/MasteryViews";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { useMe } from "@/lib/me";
import { type ChildProgress, type ParentChild, type ParentChildren, PERIODS, practiceTime, progressAddress } from "@/lib/parents";
import { useSay } from "@/lib/say";
import "@/theme/parents.css";

const TIMELINE_STEP = 10;

/**
 * A parent's only page: their child's games and assignments, or one child at a time when the school linked several. The API
 * decides on every request whether the link still stands, so this page never remembers a child on its own.
 */
export function ParentHome() {
  const say = useSay();
  const me = useMe();
  const [family, setFamily] = useState<ParentChildren | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<ParentChildren>("/api/v1/parent/children").then(setFamily)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your children. Check your connection and try again."));
  }, []);
  useEffect(load, [load]);

  const child = family?.children.find((c) => c.id === chosen) ?? family?.children[0];
  return (
    <div className="stack parent-home">
      <PageHeader title={child ? child.name : say("Your child's progress")} icon={Users}
                  description={child ? [child.grade !== null && gradeLabel(child.grade, say), me.school.name].filter(Boolean).join(" · ") : me.school.name} />
      {error && <ErrorState message={error} onRetry={load} />}
      {!family && !error && <LoadingState label={say("Loading your children")} />}
      {family && !family.on && (
        <EmptyState icon={Users} title={say("Your school has switched parent accounts off")}>
          {say("You can see your child's progress here again when the school switches them on. Ask the school if you have a question.")}
        </EmptyState>
      )}
      {family?.on && !child && (
        <EmptyState icon={Users} title={say("No child is linked to your account")}>
          {say("Only the school can link a child to you. Ask the school to invite you from your child's record.")}
        </EmptyState>
      )}
      {family && child && family.children.length > 1 && <ChildPicker options={family.children} current={child.id} onPick={setChosen} />}
      {child && <Progress key={child.id} child={child} onNotLinked={load} />}
    </div>
  );
}

function ChildPicker({ options, current, onPick }: { options: ParentChild[]; current: string; onPick: (id: string) => void }) {
  const say = useSay();
  return (
    <div className="parent-children" role="group" aria-label={say("Your children")}>
      {options.map((c) => (
        <button key={c.id} type="button" className="btn btn-light" aria-pressed={c.id === current} onClick={() => onPick(c.id)}>
          <bdi>{c.name}</bdi>
        </button>
      ))}
    </div>
  );
}

/** One child's numbers, weeks, standards and timeline for the chosen period. */
function Progress({ child, onNotLinked }: { child: ParentChild; onNotLinked: () => void }) {
  const say = useSay();
  const [days, setDays] = useState(90);
  const [progress, setProgress] = useState<ChildProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    // An answer for a period the parent has since left must not replace the newer one.
    let isCurrent = true;
    setError(null);
    api<ChildProgress>(progressAddress(child.id, days)).then((p) => { if (isCurrent) setProgress(p); })
      .catch((e: unknown) => {
        if (!isCurrent) return;
        setProgress(null);
        setError(e instanceof ApiError ? e.message : "IS Quiz could not load this child's progress. Check your connection and try again.");
        // The school ended the link while the page was open: read the children again.
        if (e instanceof ApiError && e.status === 404) onNotLinked();
      });
    return () => { isCurrent = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child.id, days, tries]);

  return (
    <>
      <div className="parent-period">
        <label htmlFor="parent-period">{say("Show")}</label>
        <select id="parent-period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {PERIODS.map((p) => <option key={p.days} value={p.days}>{say(p.words)}</option>)}
        </select>
      </div>
      {error && <ErrorState message={error} onRetry={() => setTries((n) => n + 1)} />}
      {!progress && !error && <LoadingState label={say("Loading the progress")} />}
      {progress && progress.summary.sessions === 0 && (
        <EmptyState icon={Gamepad2} title={say("Nothing in this period yet")}>
          {say("Games and assignments show here once your child has answered questions in them.")}
        </EmptyState>
      )}
      {progress && progress.summary.sessions > 0 && (
        <>
          <Summary progress={progress} />
          <LineChartCard progress={progress} />
          <Timeline key={progress.from} sessions={progress.timeline} />
          <Standards standards={progress.standards} />
        </>
      )}
    </>
  );
}

function Summary({ progress }: { progress: ChildProgress }) {
  const say = useSay();
  const s = progress.summary;
  const numbers: [string, string][] = [
    [say("Games and assignments"), String(s.sessions)],
    [say("Questions answered"), String(s.answers)],
    [say("Right answers"), s.percent + "%"],
    [say("Time answering"), practiceTime(s.minutes, s.answers, say)],
    [say("Days with work"), String(s.days)],
  ];
  return (
    <section className="card parent-summary" aria-labelledby="parent-summary">
      <h2 id="parent-summary">{say("In short")}</h2>
      <dl>
        {numbers.map(([words, number]) => <div key={words}><dt>{words}</dt><dd>{number}</dd></div>)}
      </dl>
      <p className="muted">{say("Time is counted between one answer and the next, so it is an estimate.")}</p>
    </section>
  );
}

function LineChartCard({ progress }: { progress: ChildProgress }) {
  const say = useSay();
  if (progress.weeks.every((w) => w.percent === null)) return null;
  return (
    <section className="card stack progress-chart" aria-label={say("Accuracy by week")}>
      <LineChart title={say("Accuracy by week")} weeks={progress.weeks.map((w) => w.weekStart)} percent
                 series={[{ name: progress.child.name, values: progress.weeks.map((w) => w.percent) }]} />
      <p className="muted">{say("A week with no games or assignments is a gap in the line, not a zero.")}</p>
    </section>
  );
}

function Timeline({ sessions }: { sessions: ChildProgress["timeline"] }) {
  const say = useSay();
  const [shown, setShown] = useState(TIMELINE_STEP);
  return (
    <section className="stack" aria-labelledby="parent-timeline">
      <h2 id="parent-timeline">{say("Timeline")}</h2>
      <ul className="result-list">
        {sessions.slice(0, shown).map((s, i) => (
          <li key={i} className="card">
            <div className="parent-session">
              <strong><bdi>{s.title}</bdi></strong>
              <div className="muted">
                {[s.source === "GAME" ? say("Game") : say("Assignment"), s.className, new Date(s.at).toLocaleDateString(say.tag)].filter(Boolean).join(" · ")}
              </div>
            </div>
            <div className="result-numbers"><span>{say("{n}% right", { n: s.percent })}</span></div>
          </li>
        ))}
      </ul>
      {sessions.length > shown && (
        <button type="button" className="btn btn-light parent-more" onClick={() => setShown((n) => n + TIMELINE_STEP)}>{say("Show more")}</button>
      )}
    </section>
  );
}

function Standards({ standards }: { standards: ChildProgress["standards"] }) {
  const say = useSay();
  if (standards.length === 0) return null;
  return (
    <section className="stack" aria-labelledby="parent-standards">
      <h2 id="parent-standards">{say("Standards practised")}</h2>
      <p className="muted">{say("A standard is one skill from the school's curriculum. A level shows only after enough answers.")}</p>
      <ul className="result-list">
        {standards.map((s) => (
          <li key={s.code} className="card">
            <div className="parent-session">
              <strong><bdi>{s.code}</bdi></strong>
              {s.text && <div>{s.text}</div>}
              <div className="muted">{say("Answers")}: {s.answered}</div>
            </div>
            <LevelBadge level={s.level} percent={s.percent} answered={s.answered} />
          </li>
        ))}
      </ul>
    </section>
  );
}
