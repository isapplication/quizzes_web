"use client";

import { useRouter } from "next/navigation";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { FormEvent, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { allowedSoloGames, cleanStandard } from "@/lib/goals";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import type { PracticeMade } from "@/lib/standardSets";

/**
 * Gap 35: solo arcade. A student picks a skill and a game and gets their own practice of up to ten questions on it, which
 * counts towards their skills but is not sent on as a mark.
 */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function SoloArcade({ heading = "Practise on my own" }: { heading?: string } = {}) {
  const say = useSay();
  const id = useId();
  const router = useRouter();
  const me = useMe();
  const games = allowedSoloGames(me.school.arcadeGames);
  const [standard, setStandard] = useState("");
  const [game, setGame] = useState<string>(games.some((g) => g.value === "OASIS") ? "OASIS" : games[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: FormEvent) {
    e.preventDefault();
    const code = cleanStandard(standard);
    if (!code) {
      setError("Type the skill you want to practise, for example 3.NF.A.1.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const made = await api<PracticeMade>("/api/v1/me/solo", { method: "POST", body: { standard: code, game } });
      router.push("/a/" + encodeURIComponent(made.code));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not start your practice. Try again.");
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={start} aria-labelledby={id}>
      <h2 id={id}>{say.known(heading)}</h2>
      <p className="muted">{say("Pick a skill and a game. You get up to 10 questions on it. It is just for you, and it counts towards My skills.")}</p>
      <FloatingInput id={id + "-s"} label={say("Skill (standard)")} type="text" value={standard} maxLength={30}
                     autoComplete="off"
                     onChange={(e) => { setStandard(e.target.value); setError(null); }} />
      <FloatingSelect id={id + "-g"} label={say("Game")} value={game} onChange={(e) => setGame(e.target.value)}>
        {games.map((g) => <option key={g.value} value={g.value}>{say(g.label)}</option>)}
      </FloatingSelect>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Starting…") : say("Start practice")}</button>
    </form>
  );
}
