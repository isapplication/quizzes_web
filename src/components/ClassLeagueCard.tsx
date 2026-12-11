"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { League, LEAGUE_RULE, pastSeasons, periodText, placeLine, seasonName, streakLine } from "@/lib/league";

/**
 * Gap 40: a league between the school's classes of one grade. A teacher sees every class's name and score; a student sees only
 * how their own class stands, and never any other class's name. It ranks effort (answers per student), never marks or people.
 */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function ClassLeagueCard({ classCode, heading = "Class league" }: { classCode?: string; heading?: string }) {
  const id = useId();
  const [leagues, setLeagues] = useState<League[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [season, setSeason] = useState("");
  const [months] = useState(() => pastSeasons(new Date()));
  useEffect(() => {
    const done = (l: League | League[]) => setLeagues(Array.isArray(l) ? l : [l]);
    const path = classCode ? "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/league" : "/api/v1/me/league";
    setError(null);
    api<League | League[]>(path + (season ? "?season=" + season : "")).then(done)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load the league."));
  }, [classCode, season]);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!leagues || leagues.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      <p className="muted">{LEAGUE_RULE}</p>
      <div className="field">
        <label htmlFor={id + "-season"}>Season</label>
        <select id={id + "-season"} value={season} onChange={(e) => setSeason(e.target.value)}>
          {months.map((m, i) => <option key={m} value={i === 0 ? "" : m}>{i === 0 ? "This month" : seasonName(m)}</option>)}
        </select>
      </div>
      {leagues.map((l, i) => (
        <div key={i} className="stack">
          <p role="status">{classCode ? (l.mine ? "This class is " + l.mine.rank + " of " + l.standings.length + "." : l.note) : placeLine(l)}</p>
          {streakLine(l) && <p className="chip chip-ok">{streakLine(l)}</p>}
          {l.standings.length > 0 && (
            <table className="table">
              <caption className="sr-only">Classes of grade {l.grade}, by questions answered per student {periodText(l)}</caption>
              <thead><tr><th scope="col">Place</th><th scope="col">Class</th><th scope="col">Students</th><th scope="col">Per student</th></tr></thead>
              <tbody>
                {l.standings.map((r) => (
                  <tr key={r.code} aria-current={l.mine?.code === r.code ? "true" : undefined}>
                    <td>{r.rank}</td><td>{r.name}{l.mine?.code === r.code ? " (this class)" : ""}</td><td>{r.students}</td><td>{r.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </section>
  );
}
