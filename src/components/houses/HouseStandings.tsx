"use client";

import { useEffect, useId, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { LoadingState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { dayName, hasPoints, HOUSE_RULE, type HouseStandings as Standings, myHouseLine, periodName } from "@/lib/houses";
import { isStaff, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { HouseBadge } from "./HouseBadge";

/** The houses' standings, loaded; {@code changes} goes up when an admin changed something, to load them again. */
export function HouseStandingsCard({ changes = 0 }: { changes?: number }) {
  const say = useSay();
  const me = useMe();
  const [standings, setStandings] = useState<Standings | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    api<Standings>("/api/v1/houses/standings").then((loaded) => { if (current) { setStandings(loaded); setError(null); } })
      .catch((e: unknown) => { if (current) setError(e instanceof ApiError ? e.message : "IS Quiz could not load the houses."); });
    return () => { current = false; };
  }, [changes]);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!standings) return <LoadingState label={say("Loading the houses")} />;
  return <HouseTable standings={standings} forStudent={!isStaff(me)} />;
}

/** The whole year, or one of its months. Houses are ranked, never people: no student is named. */
export function HouseTable({ standings, forStudent }: { standings: Standings; forStudent: boolean }) {
  const say = useSay();
  const id = useId();
  const [month, setMonth] = useState("");
  const { houses, mine, minStudents, yearStart } = standings;
  if (!standings.on) return <section className="card"><p>{say("Your school has no house standings at the moment.")}</p></section>;
  const noHouse = forStudent && mine === null && <p>{say("You are not in a house yet. Your school will choose one for you; until then, see how the houses are doing.")}</p>;
  if (!standings.year) {
    return (
      <section className="card stack">
        {noHouse}
        <p>{say("The house year starts on {date}. Questions answered from that day on count.", { date: yearStart ? dayName(yearStart, say) : "" })}</p>
        <div className="house-actions">{houses.map((house) => <HouseBadge key={house.id} house={house} />)}</div>
      </section>
    );
  }
  const period = standings.months.find((one) => one.month === month) ?? standings.year;
  const points = hasPoints(period);
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say("House standings")}</h2>
      {noHouse}
      <FloatingSelect label={say("School year or month")} value={month} onChange={(e) => setMonth(e.target.value)}>
        <option value="">{say("This school year")}</option>
        {standings.months.map((one) => <option key={one.month} value={one.month ?? ""}>{periodName(one, say)}</option>)}
      </FloatingSelect>
      <p role="status">{mine !== null ? myHouseLine(standings, period, say) : points ? "" : say("No house has points in this time yet.")}</p>
      <table className="house-table">
        <caption className="sr-only">{say("House standings")}: {periodName(period, say)}</caption>
        <thead>
          <tr><th scope="col" className="num">{say("Place")}</th><th scope="col">{say("House")}</th><th scope="col" className="num">{say("Students")}</th><th scope="col" className="num">{say("Per student")}</th></tr>
        </thead>
        <tbody>
          {period.rows.map((row) => {
            const house = houses.find((one) => one.id === row.houseId);
            if (!house) return null;
            return (
              <tr key={row.houseId} aria-current={row.houseId === mine ? "true" : undefined}>
                <td className="num">{points && row.rank !== null ? row.rank : "–"}</td>
                <th scope="row"><HouseBadge house={house} />{row.houseId === mine && <span className="house-yours">{say("Your house")}</span>}</th>
                <td className="num">{row.students}</td>
                <td className="num">{row.score ?? "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {period.rows.some((row) => row.rank === null) && <p className="muted">{say("A house takes part once it has {n} students.", { n: minStudents })}</p>}
      <p className="muted">{say(HOUSE_RULE, { most: standings.mostAnswersAMonth })}</p>
    </section>
  );
}
