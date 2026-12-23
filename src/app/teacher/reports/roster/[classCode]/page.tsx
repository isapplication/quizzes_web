"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { api, ApiError } from "@/lib/api";

interface RosterStudent {
  userId: string;
  name: string;
  character: number | null;
  item: string | null;
}

interface Roster {
  classCode: string;
  className: string;
  students: RosterStudent[];
}

/** New gaps run N35: a printable roster card for a class — names and avatars, for a seating chart. */
export default function ClassRosterRoute() {
  return (
    <AppFrame>
      <RosterCard />
    </AppFrame>
  );
}

function RosterCard() {
  const say = useSay();
  const { classCode } = useParams<{ classCode: string }>();
  const [roster, setRoster] = useState<Roster | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Roster>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/roster").then(setRoster)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the roster."));
  }, [classCode]);

  if (error) return <ErrorState message={say.known(error)} />;
  if (!roster) return <LoadingState rows={3} label={say("Loading the roster")} />;
  if (roster.students.length === 0) return <EmptyState title={say("No students yet")}>{say("This class has no students yet.")}</EmptyState>;

  return (
    <div className="stack roster-card">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }]} title={say("Roster: {className}", { className: roster.className })}
                  description={say(roster.students.length === 1 ? "{n} student, for a seating chart." : "{n} students, for a seating chart.", { n: roster.students.length })}
                  action={<div className="row no-print" style={{ gap: 8 }}>
                    <Link className="btn btn-light" href={"/teacher/reports/roster/" + encodeURIComponent(classCode) + "/seating"}>{say("Seating chart")}</Link>
                    <button type="button" className="btn btn-primary" onClick={() => window.print()}>{say("Print")}</button>
                  </div>} />
      <div className="roster-grid">
        {roster.students.map((s) => (
          <div key={s.userId} className="roster-tile">
            {s.character !== null ? <CharacterAvatar character={s.character} item={s.item} size={64} /> : (
              <span className="roster-initial" aria-hidden="true">{s.name.trim().charAt(0).toUpperCase()}</span>
            )}
            <Link className="roster-name" href={"/profile/" + s.userId} prefetch={false}>{s.name}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
