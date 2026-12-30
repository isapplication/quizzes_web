"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { ARCADE_GAMES, type Game, gameTitle } from "@/lib/arcade";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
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
  /** The games there are to switch, in order; an older API does not say. */
  offered?: Game[];
}

/**
 * Part run P44: a school admin chooses which arcade games assignments and solo practice may offer.
 * None (questions only) is always offered and is not a choice here.
 */
function ArcadeGames() {
  const say = useSay();
  const me = useMe();
  const [data, setData] = useState<Allowed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<Allowed>("/api/v1/admin/arcade-games").then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the arcade games."));
  }, [me]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Arcade games are a choice for your school's Quiz admins.")}</div>;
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
      setError(e instanceof ApiError ? e.message : "Quiz could not save that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader title={say("Arcade games")} />
      <p className="muted">{say("Switch an arcade game off to take it out of the game list for new assignments and for students' own practice. \"None, questions only\" is always there, so the quiz still works with every game off.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!data && !error && <LoadingState label={say("Loading the arcade games")} />}
      {data && (
        <div className="card stack">
          {(data.offered ?? ARCADE_GAMES).map((g) => (
            <label key={g} className="check">
              <input type="checkbox" checked={data.games.includes(g)} disabled={busy}
                     onChange={(e) => toggle(g, e.target.checked)} />
              <span>{say.known(gameTitle(g))}</span>
            </label>
          ))}
          {saved && <p className="muted" role="status">{say("Saved.")}</p>}
        </div>
      )}
    </div>
  );
}
