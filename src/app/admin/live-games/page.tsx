"use client";

import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { Activity } from "lucide-react";

interface ActiveGame {
  gameId: string;
  pin: string;
  quizTitle: string;
  status: string;
  mode: string;
  classCode: string | null;
  hostUserId: string;
  hostName: string;
  playerCount: number;
  questionCount: number;
  gameServerId: string;
  createdAt: string;
  startedAt: string | null;
}

export default function LiveGamesPage() {
  return (
    <AppFrame>
      <LiveGames />
    </AppFrame>
  );
}

function LiveGames() {
  const say = useSay();
  const me = useMe();
  const [games, setGames] = useState<ActiveGame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<ActiveGame[]>("/api/v1/admin/live-games")
      .then(setGames)
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : "Could not load live games."),
      );
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 10_000);
    return () => clearInterval(interval);
  }, [load]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Live games are visible to your school's Quiz admins.")}</div>;
  }

  return (
    <div className="stack">
      <PageHeader title={say("Live games")} description={say("Games running right now at your school.")} />
      <p className="muted">{say("Every game in the lobby or running for your school is listed here. If a game is stuck or forgotten, you can force-end it — this disconnects everyone playing and finishes the game immediately.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!games && !error && <LoadingState rows={3} label={say("Loading live games")} />}
      {games && games.length === 0 && (
        <EmptyState title={say("No live games")} icon={Activity}>
          <p>{say("No games are running at your school right now. This page refreshes automatically.")}</p>
        </EmptyState>
      )}
      {games && games.length > 0 && (
        <div className="stack" style={{ gap: 12 }}>
          {games.map((g) => <GameCard key={g.gameId} game={g} onEnded={load} />)}
        </div>
      )}
    </div>
  );
}

function GameCard({ game, onEnded }: { game: ActiveGame; onEnded: () => void }) {
  const say = useSay();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);

  async function forceEnd() {
    setBusy(true);
    setError(null);
    try {
      await api<{ status: string }>(`/api/v1/admin/live-games/${game.gameId}/force-end`, { method: "POST" });
      setEnded(true);
      setConfirming(false);
      setTimeout(onEnded, 1500);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not end this game. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const started = game.startedAt ? new Date(game.startedAt) : null;
  const created = new Date(game.createdAt);
  const statusLabel = game.status === "RUNNING" ? "Running" : "In lobby";
  const duration = started
    ? formatDuration(Date.now() - started.getTime())
    : formatDuration(Date.now() - created.getTime());

  return (
    <section className="card stack" style={{ padding: 16, gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>{game.quizTitle || say("Untitled quiz")}</h3>
          <p className="muted" style={{ margin: 0, fontSize: "0.875rem" }}>
            PIN: <strong>{game.pin}</strong>
            {game.classCode && <>{" · "}{say("Class: {classCode}", { classCode: game.classCode })}</>}
            {game.mode && <> · {say.known(formatMode(game.mode))}</>}
          </p>
        </div>
        <span className={`badge ${game.status === "RUNNING" ? "badge-warning" : "badge-info"}`} style={{
          padding: "2px 8px", borderRadius: 4, fontSize: "0.75rem", fontWeight: 600,
          background: game.status === "RUNNING" ? "var(--warning, #f59e0b)" : "var(--info, #3b82f6)",
          color: "#fff",
        }}>
          {say.known(statusLabel)}
        </span>
      </div>
      <div className="row" style={{ gap: 16, flexWrap: "wrap", fontSize: "0.875rem" }}>
        <span>{say("Host:")}{" "}<strong>{game.hostName}</strong></span>
        <span>{say("Players:")}{" "}<strong>{game.playerCount}</strong></span>
        <span>{say("Questions:")}{" "}<strong>{game.questionCount}</strong></span>
        <span>{started ? say("Running for:") : say("Waiting for:")}{" "}<strong>{say.known(duration)}</strong></span>
      </div>
      {error && <div className="alert alert-danger" role="alert" style={{ fontSize: "0.875rem" }}>{say.known(error)}</div>}
      {ended && <div className="alert alert-success" role="status" style={{ fontSize: "0.875rem" }}>{say("Game ended.")}</div>}
      {!ended && !confirming && (
        <div>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirming(true)}>{say("Force end")}</button>
        </div>
      )}
      {!ended && confirming && (
        <div className="stack" style={{ gap: 8, padding: 12, background: "var(--danger-bg, #fef2f2)", borderRadius: 8 }}>
          <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: 500 }}>{say("End this game now? Every connected student will be disconnected immediately.")}</p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-danger btn-sm" onClick={forceEnd} disabled={busy}>
              {busy ? say("Ending…") : say("Yes, end this game")}
            </button>
            <button className="btn btn-sm" onClick={() => setConfirming(false)} disabled={busy}>{say("Cancel")}</button>
          </div>
        </div>
      )}
    </section>
  );
}

function formatMode(mode: string): string {
  const modes: Record<string, string> = {
    CLASSIC: "Classic", TEAM: "Team", ACCURACY: "Accuracy", LECTURE: "Lecture",
    UNPLUGGED: "Unplugged", BUILD: "Build Together", BRAINSTORM: "Brainstorm",
    MONSTER_BRAWL: "Monster Brawl", LASER_TAG: "Laser Tag", FOSSIL_HUNT: "Fossil Hunt", TRUST_NO_ONE: "Trust No One",
    STRIKE_SHIELD: "Strike and Shield", CHEST_QUEST: "Chest Quest", CODE_BREAKER: "Code Breaker", GEM_RUSH: "Gem Rush",
    RELAY: "Team relay", EXPLORE: "2D World",
  };
  return modes[mode] ?? mode;
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "less than a minute";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
