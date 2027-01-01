"use client";

import { useId, useState } from "react";
import { GardenPairs } from "@/components/GardenPairs";
import { LanternEcho } from "@/components/LanternEcho";
import { SteppingStones } from "@/components/SteppingStones";
import { useSay } from "@/lib/say";
import { MINI_GAMES, MiniGameKey } from "@/lib/miniGames";

/**
 * Gap 36 and Part run P5: "Play while you wait" for a student who has finished early. Closed until they open it; then they
 * choose one of three small games of Quiz's own. Nothing is saved or sent. The teacher's mini-game switch hides it all.
 */
export function WhileYouWait() {
  const say = useSay();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<MiniGameKey | null>(null);
  const back = () => setGame(null);

  if (!open) {
    return <button type="button" className="btn" onClick={() => setOpen(true)}>{say("Play while you wait")}</button>;
  }
  if (game === "lanterns") return <LanternEcho onClose={back} />;
  if (game === "garden") return <GardenPairs onClose={back} />;
  if (game === "stones") return <SteppingStones onClose={back} />;
  return (
    <section className="stack" aria-labelledby={id}>
      <h3 id={id} style={{ color: "var(--sc-ink)" }}>{say("Play while you wait")}</h3>
      <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
        {MINI_GAMES.map((g) => (
          <li key={g.key}>
            <button type="button" className="btn" onClick={() => setGame(g.key)}>{say.known(g.name)}</button>{" "}
            <span className="pub-fb-small" style={{ color: "var(--sc-ink)" }}>{say.known(g.line)}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn" onClick={() => setOpen(false)}>{say("Close")}</button>
    </section>
  );
}
