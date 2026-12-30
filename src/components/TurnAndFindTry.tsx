"use client";

import { useState } from "react";
import { QuestionSolid } from "@/components/live/Solid";
import { useSay } from "@/lib/say";
import type { PlainSolid } from "@/lib/solids";

/** A cube to try on Every way to play: A is on a face, B on a corner, C on an edge and D on a corner that is hidden at first. */
const CUBE: PlainSolid = {
  kind: "SOLID", shape: "CUBE",
  marks: [{ letter: "A", at: [0, 0, 0.8] }, { letter: "B", at: [0.8, 0.8, 0.8] }, { letter: "C", at: [0, 0.8, 0.8] }, { letter: "D", at: [-0.8, -0.8, -0.8] }],
};
const CORNERS = ["B", "D"];
const LETTERS = ["A", "B", "C", "D"];

/** One question a teacher answers on the spot. It is marked here because it is only a try; a class's answers are marked by the server. */
export function TurnAndFindTry() {
  const say = useSay();
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <div className="stack con-stack-sm">
      <h4 style={{ margin: 0 }}>{say("Try one here: which letters are on a corner? Tap one.")}</h4>
      <QuestionSolid solid={CUBE} letters={LETTERS} onAnswer={setAnswer} />
      <div className="so-row">
        {LETTERS.map((letter) => (
          <button key={letter} type="button" className="btn btn-light" aria-pressed={answer === letter} onClick={() => setAnswer(letter)}>{letter}</button>
        ))}
      </div>
      <p role="status" className="so-note">
        {answer === null ? "" : CORNERS.includes(answer) ? say("Yes, {letter} is on a corner. There is one more: turn the cube to find it.", { letter: answer })
          : say("Not this one: {letter} is on a face or an edge. Turn the cube and try again.", { letter: answer })}
      </p>
    </div>
  );
}
