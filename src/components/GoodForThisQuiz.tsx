"use client";

import "@/theme/game-fit.css";
import Link from "next/link";
import { useId } from "react";
import { Check } from "lucide-react";
import type { GameSuggestions } from "@/lib/gameFit";
import { useSay } from "@/lib/say";

/**
 * "Good for this quiz": two or three games that suit its grade and course, each with one line that says why. Pressing one
 * chooses it in the full list below, which always holds every game.
 */
export function GoodForThisQuiz({ suggestions, nameOf, isChosen, onChoose, editQuiz }: {
  suggestions: GameSuggestions; nameOf: (game: string) => string | undefined; isChosen: (game: string) => boolean;
  onChoose: (game: string) => void;
  /** The quiz's editor, when this teacher may add a course there. */
  editQuiz?: string;
}) {
  const say = useSay();
  const id = useId();
  // A game this page does not know yet (the API may be a release ahead) is left out.
  const games = suggestions.games.filter((g) => nameOf(g.game));
  if (games.length === 0) return null;
  return (
    <section className="good-games" aria-labelledby={id}>
      <h3 id={id}>{say("Good for this quiz")}</h3>
      <ul>
        {games.map((g) => (
          <li key={g.game}>
            <button type="button" className="good-game" aria-pressed={isChosen(g.game)} onClick={() => onChoose(g.game)}>
              <strong>{say.known(nameOf(g.game))}{isChosen(g.game) && <Check aria-hidden="true" />}</strong>
              <span>{say.known(g.why)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!suggestions.byCourse && editQuiz && (
        <p className="muted">{say.parts("{link} for better suggestions.", { link: <Link href={editQuiz}>{say("Add a course to this quiz")}</Link> })}</p>
      )}
    </section>
  );
}
