"use client";

import "@/theme/houses.css";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
import { dayName, type HouseStandings, myHouseLine } from "@/lib/houses";
import { useSay } from "@/lib/say";
import { HouseBadge } from "./HouseBadge";

/** A student's own house on their home, with the way to all of them. Shown only at a school that has switched houses on. */
export function MyHouseCard({ heading }: { heading: string }) {
  const say = useSay();
  const id = useId();
  const [standings, setStandings] = useState<HouseStandings | null>(null);
  // Home works without this card, so a failed load leaves it out; the houses' own page says what went wrong.
  useEffect(() => { api<HouseStandings>("/api/v1/houses/standings").then(setStandings).catch(() => undefined); }, []);
  if (!standings?.on) return null;
  const mine = standings.houses.find((house) => house.id === standings.mine);
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      {mine ? <div><HouseBadge house={mine} /></div>
        : <p>{say("You are not in a house yet. Your school will choose one for you; until then, see how the houses are doing.")}</p>}
      {mine && standings.year && <p>{myHouseLine(standings, standings.year, say)}</p>}
      {!standings.year && standings.yearStart && <p>{say("The house year starts on {date}. Questions answered from that day on count.", { date: dayName(standings.yearStart, say) })}</p>}
      <Link className="house-link" href="/houses">{say("See all the houses")}</Link>
    </section>
  );
}
