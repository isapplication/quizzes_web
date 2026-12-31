"use client";

import { Play } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import { type GameChoice, type LevelView, loadSkillGames } from "@/lib/skillGames/ready";
import type { Level } from "./OwnLevel";
import { TryIt } from "./TryIt";
import "@/theme/skill-games.css";

/** Every way to play: a teacher plays the first level of any skill game, just as a student would. Nothing is kept. */
export function SkillGamesTry() {
  const say = useSay();
  const [games, setGames] = useState<GameChoice[] | null>(null);
  const [open, setOpen] = useState<{ game: GameChoice; shown: Level } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    loadSkillGames().then(setGames).catch((failed: unknown) => setProblem(failed instanceof ApiError ? failed.message : "The games could not be loaded. Check your connection and open this page again."));
  }, []);

  async function start(game: GameChoice) {
    setProblem(null);
    try {
      const view = await api<LevelView>("/api/v1/skill-games/level", { method: "POST", body: { game: game.game, level: game.levels[0].level } });
      if (view.shown) setOpen({ game, shown: view.shown });
    } catch (failed) {
      setProblem(failed instanceof ApiError ? failed.message : "The game could not be opened. Check your connection and try again.");
    }
  }

  return (
    <div className="stack con-stack-sm">
      <h4 style={{ margin: 0 }}>{say("Test it yourself: play the first level of any game. Nothing is saved.")}</h4>
      {problem && <p className="hint hint-danger" role="alert">{say.known(problem)}</p>}
      {!games && !problem && <p className="hint" aria-busy="true">{say("Loading the games…")}</p>}
      <div className="sk-choices">
        {games?.map((g) => (
          <button key={g.game} type="button" className="sk-choice" onClick={() => void start(g)}>
            <strong><Play aria-hidden="true" size={16} /> {say(SKILL_GAMES[g.game].title)}</strong>
            <span>{say(SKILL_GAMES[g.game].practises)}</span>
          </button>
        ))}
      </div>
      {open && <TryIt key={open.game.game} game={open.game} level={open.game.levels[0].level} shown={open.shown} question={open.game.levels[0].text} onClose={() => setOpen(null)} />}
    </div>
  );
}
