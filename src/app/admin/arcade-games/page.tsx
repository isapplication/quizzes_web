"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { ARCADE_GAMES, GAME_WORDS } from "@/lib/arcade";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";

export default function ArcadeGamesPage() {
  return (
    <AppFrame>
      <ArcadeGames />
    </AppFrame>
  );
}

interface Allowed {
  games: string[];
}

/**
 * Part run P44: a school admin chooses which arcade games (Oasis, Pearl dive) assignments and solo practice may offer.
 * None (questions only) is always offered and is not a choice here.
 */
function ArcadeGames() {
  const me = useMe();
  const [data, setData] = useState<Allowed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<Allowed>("/api/v1/admin/arcade-games").then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load the arcade games."));
  }, [me]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">Arcade games are a choice for your school&apos;s Quizplayo admins.</div>;
  }

  async function toggle(game: string, on: boolean) {
    if (!data) return;
    const games = on ? [...data.games, game] : data.games.filter((g) => g !== game);
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      const next = await api<Allowed>("/api/v1/admin/arcade-games", { method: "PUT", body: { games } });
      setData(next);
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not save that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Arcade games" />
      <p className="muted">
        Switch an arcade game off to take it out of the game list for new assignments and for students&apos; own practice.
        &quot;None, questions only&quot; is always there, so the quiz still works with every game off.
      </p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {!data && !error && <LoadingState rows={2} label="Loading the arcade games" />}
      {data && (
        <div className="card stack">
          {ARCADE_GAMES.map((g) => (
            <label key={g} className="check">
              <input type="checkbox" checked={data.games.includes(g)} disabled={busy}
                     onChange={(e) => toggle(g, e.target.checked)} />
              <span>{GAME_WORDS[g].title}</span>
            </label>
          ))}
          {saved && <p className="muted" role="status">Saved.</p>}
        </div>
      )}
    </div>
  );
}
