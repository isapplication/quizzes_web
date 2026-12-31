"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useSay } from "@/lib/say";
import type { GameChoice } from "@/lib/skillGames/ready";
import { FULL_MARKS, type SkillChecked } from "@/lib/skillGames/round";
import type { Level } from "./OwnLevel";
import { SkillRoundLazy } from "./SkillRoundLazy";
import "@/theme/skill-games.css";

/** The game as a student gets it. Nothing is kept, so it can be played again and again. */
export function TryIt({ game, level, shown, question, onClose }: { game: GameChoice; level: Level; shown: Level; question: string; onClose: () => void }) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLElement>(null);
  const mistakes = useRef(0);
  const [turn, setTurn] = useState(1);
  const [marks, setMarks] = useState<number | null>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function ask(work: Record<string, unknown>): Promise<SkillChecked> {
    const checked = await api<SkillChecked>("/api/v1/skill-games/try", { method: "POST", body: { game: game.game, level, work, mistakes: mistakes.current } });
    mistakes.current = checked.mistakes;
    return checked;
  }

  function playAgain() {
    mistakes.current = 0;
    setMarks(null);
    setTurn((n) => n + 1);
    // Its button goes away, and a keyboard reader starts again from the top.
    heading.current?.focus();
  }

  return (
    <dialog ref={dialog} className="sk-try" aria-label={say("Try it")}
            // React passes on the close of a dialog inside this one ("How to play") too.
            onClose={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sk-try-head">
        <strong ref={heading} tabIndex={-1}>{question}</strong>
        <button type="button" className="btn btn-light" onClick={() => dialog.current?.close()}>{say("Close")}</button>
      </div>
      <SkillRoundLazy key={turn} game={{ name: game.game, level: shown, freeMistakes: game.freeMistakes }} ask={ask} onSolved={(checked) => setMarks(checked.marks ?? null)} />
      {marks !== null && (
        <p className="sk-try-end" role="status">
          <span>{say("A student would get {n} of {total} marks.", { n: marks, total: FULL_MARKS })}</span>
          <button type="button" className="btn btn-primary" autoFocus onClick={playAgain}>{say("Play again")}</button>
        </p>
      )}
    </dialog>
  );
}
