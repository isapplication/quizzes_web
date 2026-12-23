"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { toast } from "@/components/ui/Toast";

interface RosterStudent {
  userId: string;
  name: string;
}

interface Roster {
  classCode: string;
  className: string;
  students: RosterStudent[];
}

interface Chart {
  groups: { userId: string }[][];
}

const MAX_GROUPS = 8;

/**
 * New gaps run N39: a teacher groups a class's students into named table/seating groups, saved for the live-game
 * host screen's "Use seating chart" team picker (one team per group) instead of random or manual picks.
 */
export default function SeatingChartRoute() {
  return (
    <AppFrame>
      <SeatingEditor />
    </AppFrame>
  );
}

function SeatingEditor() {
  const say = useSay();
  const { classCode } = useParams<{ classCode: string }>();
  const [roster, setRoster] = useState<Roster | null>(null);
  const [groupOf, setGroupOf] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api<Roster>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/roster"),
      api<Chart>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/seating"),
    ]).then(([r, c]) => {
      setRoster(r);
      const assigned: Record<string, number> = {};
      c.groups.forEach((group, i) => { group.forEach((seat) => { assigned[seat.userId] = i + 1; }); });
      setGroupOf(assigned);
    }).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load this class's seating chart."));
  }, [classCode]);

  function setGroup(userId: string, group: number) {
    setGroupOf((cur) => ({ ...cur, [userId]: group }));
  }

  async function save() {
    if (!roster) return;
    setSaving(true);
    setError(null);
    const groupCount = Math.max(0, ...Object.values(groupOf));
    const groups: string[][] = Array.from({ length: groupCount }, () => []);
    for (const s of roster.students) {
      const g = groupOf[s.userId] ?? 0;
      if (g > 0) groups[g - 1].push(s.userId);
    }
    try {
      await api("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/seating", { method: "PUT", body: { groups } });
      toast(say("Seating chart saved."));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save this seating chart.");
    }
    setSaving(false);
  }

  if (error && !roster) return <ErrorState message={say.known(error)} />;
  if (!roster) return <LoadingState rows={4} label={say("Loading the class")} />;
  if (roster.students.length === 0) return <EmptyState title={say("No students yet")}>{say("This class has no students yet.")}</EmptyState>;

  const groupCount = Math.max(1, ...Object.values(groupOf));

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }, { href: "/teacher/reports/roster/" + encodeURIComponent(classCode), label: "Roster" }]}
                  title={say("Seating chart: {className}", { className: roster.className })}
                  description={say("Group students by table or seat. The live-game host screen can build teams from these groups instead of random or manual picks.")}
                  action={<button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? say("Saving…") : say("Save")}</button>} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <table className="table">
        <thead><tr><th>{say("Student")}</th><th>{say("Group")}</th></tr></thead>
        <tbody>
          {roster.students.map((s) => (
            <tr key={s.userId}>
              <td>{s.name}</td>
              <td>
                <select aria-label={say("Group for {name}", { name: s.name })} value={groupOf[s.userId] ?? 0}
                        onChange={(e) => setGroup(s.userId, Number(e.target.value))}>
                  <option value={0}>{say("Ungrouped")}</option>
                  {Array.from({ length: Math.min(MAX_GROUPS, groupCount + 1) }, (_, i) => i + 1).map((g) => (
                    <option key={g} value={g}>{say("Group {g}", { g })}</option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
