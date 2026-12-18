"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";

export default function CombatGamesPage() {
  return (
    <AppFrame>
      <CombatGames />
    </AppFrame>
  );
}

/** The school's switch for one game category (consent-gated-games-plan.md C1.1). */
interface Settings {
  enabled: boolean;
  minGrade: number;
  maxGrade: number;
  selfConsentGrade: number;
}

const GRADES = Array.from({ length: 13 }, (_, g) => g);

/** "Kindergarten", "Grade 7": the same words the API uses when it refuses a game. */
function gradeWord(grade: number): string {
  return grade === 0 ? "Kindergarten" : "Grade " + grade;
}

/**
 * Combat games (consent-gated-games-plan.md C1.1): a school admin decides whether Monster Brawl and Laser Tag may be
 * hosted at all, which grades may play them, and from which grade a student may say yes for themselves. Below that
 * grade a parent must, and a teacher records it.
 *
 * The switch is off for every school until someone here turns it on. Nothing a teacher does can turn it on.
 */
function CombatGames() {
  const me = useMe();
  const [data, setData] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<Settings>("/api/v1/admin/game-consent/COMBAT").then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the Combat game settings."));
  }, [me]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">Combat games are a choice for your school&apos;s Quiz admins.</div>;
  }

  async function save(next: Settings) {
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      setData(await api<Settings>("/api/v1/admin/game-consent/COMBAT", { method: "PUT", body: next }));
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Combat games" />
      <p className="muted">
        Monster Brawl and Laser Tag. In Monster Brawl the whole class works on one cartoon monster the game makes up; in
        Laser Tag teams light targets on their own boards. Neither game has a student play against a classmate, nobody is
        tagged or put out, and the pictures are flat cartoons: no weapons, no blood, no horror.
      </p>
      <p className="muted">
        With the switch off, no teacher at your school can host either game. With it on, a student sees the monster or
        the targets only once someone has said yes for them: the student themselves from the grade you choose below, a
        parent through a teacher under it. A student without a yes still plays every question and scores as usual; their
        own device shows the ordinary quiz, and the class is never told whose device it is.
      </p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {!data && !error && <LoadingState rows={2} label="Loading the Combat game settings" />}
      {data && (
        <div className="card stack">
          <label className="check">
            <input type="checkbox" checked={data.enabled} disabled={busy}
                   onChange={(e) => save({ ...data, enabled: e.target.checked })} />
            <span>Teachers at {me.school.name} may host Combat games</span>
          </label>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="min-grade">Grades that may play: from</label>
            <select id="min-grade" value={data.minGrade} disabled={busy}
                    onChange={(e) => save({ ...data, minGrade: Number(e.target.value) })}>
              {GRADES.map((g) => <option key={g} value={g}>{gradeWord(g)}</option>)}
            </select>
            <label htmlFor="max-grade">to</label>
            <select id="max-grade" value={data.maxGrade} disabled={busy}
                    onChange={(e) => save({ ...data, maxGrade: Number(e.target.value) })}>
              {GRADES.map((g) => <option key={g} value={g}>{gradeWord(g)}</option>)}
            </select>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="self-grade">A student may say yes for themselves from</label>
            <select id="self-grade" value={data.selfConsentGrade} disabled={busy}
                    onChange={(e) => save({ ...data, selfConsentGrade: Number(e.target.value) })}
                    aria-describedby="self-grade-hint">
              {GRADES.map((g) => <option key={g} value={g}>{gradeWord(g)}</option>)}
              <option value={13}>Never: a parent always says yes</option>
            </select>
            <span id="self-grade-hint" className="muted">Below this grade a parent says yes, and a teacher records it.</span>
          </div>
          {saved && <p className="muted" role="status">Saved.</p>}
        </div>
      )}
    </div>
  );
}
