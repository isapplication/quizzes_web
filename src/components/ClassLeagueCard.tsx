"use client";

import { useEffect, useId, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { League, LEAGUE_RULE, pastSeasons, periodText, placeLine, seasonName, streakLine } from "@/lib/league";

/**
 * Gap 40: a league between the school's classes of one grade. A teacher sees every class's name and score; a student sees only
 * how their own class stands, and never any other class's name. It ranks effort (answers per student), never marks or people.
 */
/**
 * {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language.
 * {@code only}: a student's one class, for a page about it; the card then shows only when that class has a place.
 */
export function ClassLeagueCard({ classCode, only, heading = "Class league" }: { classCode?: string; only?: string; heading?: string }) {
  const say = useSay();
  const id = useId();
  const [leagues, setLeagues] = useState<League[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [season, setSeason] = useState("");
  const [months] = useState(() => pastSeasons(new Date()));
  useEffect(() => {
    const done = (l: League | League[]) => setLeagues((Array.isArray(l) ? l : [l]).filter((league) => !only || league.mine?.code === only));
    const path = classCode ? "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/league" : "/api/v1/me/league";
    setError(null);
    api<League | League[]>(path + (season ? "?season=" + season : "")).then(done)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the league."));
  }, [classCode, only, season]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!leagues || leagues.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say.known(heading)}</h2>
      <p className="muted">{say(LEAGUE_RULE)}</p>
      <FloatingSelect id={id + "-season"} label={say("Season")} value={season} onChange={(e) => setSeason(e.target.value)}>
        {months.map((m, i) => <option key={m} value={i === 0 ? "" : m}>{i === 0 ? say("This month") : seasonName(m, say)}</option>)}
      </FloatingSelect>
      {leagues.map((l, i) => (
        <div key={i} className="stack">
          <p role="status">{classCode ? (l.mine ? say("This class is {rank} of {total}.", { rank: l.mine.rank, total: l.standings.length }) : say.known(l.note ?? "")) : placeLine(l, undefined, say)}</p>
          {streakLine(l, say) && <p className="chip chip-ok">{streakLine(l, say)}</p>}
          {l.standings.length > 0 && (
            <div className="table-scroll is-small">
              <table className="table">
                <caption className="sr-only">{say("Classes of grade {grade}, by questions answered per student {period}", { grade: String(l.grade), period: periodText(l, say) })}</caption>
                <thead><tr><th scope="col">{say("Place")}</th><th scope="col">{say("Class")}</th><th scope="col">{say("Students")}</th><th scope="col">{say("Per student")}</th></tr></thead>
                <tbody>
                  {l.standings.map((r) => (
                    <tr key={r.code} aria-current={l.mine?.code === r.code ? "true" : undefined}>
                      <td>{r.rank}</td><td>{r.name}{l.mine?.code === r.code ? " " + say("(this class)") : ""}</td><td>{r.students}</td><td>{r.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
