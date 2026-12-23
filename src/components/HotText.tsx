"use client";

import { useId, useState } from "react";
import { MathText } from "@/components/MathText";
import { useSay } from "@/lib/say";
import { hotTextParts, hotWords, LIMITS, toggle } from "@/lib/questionTypes";

/**
 * Gap 12, hot text: the teacher writes a passage and marks 2 to 6 words hot (one asterisk each, *word*); the editor's
 * checkboxes to mark which are right, and the player's form (tap every hot word you think is right, inline in the
 * passage). Judged, answered and checked exactly as multi-select; only the words come from the passage, not a typed list.
 */

type Variant = "game" | "stage";
const submitClass = (v: Variant) => (v === "game" ? "gl-btn gl-btn-big" : "btn btn-primary activity-check");

/** The passage with each hot word a button: picked ones marked, the rest plain. Shared by the player and host views. */
export function HotTextPassage({ text, words, picked, onToggle, disabled }: {
  text: string;
  words: string[];
  picked?: number[];
  onToggle?: (i: number) => void;
  disabled?: boolean;
}) {
  const parts = hotTextParts(text);
  return (
    <p className="blanks-sentence ht-passage">
      {words.map((word, i) => (
        <span key={i}>
          <MathText text={parts[i] ?? ""} />
          {onToggle ? (
            <button type="button" disabled={disabled}
                    className={"ht-word" + (picked?.includes(i) ? " picked" : "")}
                    aria-pressed={picked?.includes(i) ?? false}
                    onClick={() => onToggle(i)}>
              {word}
            </button>
          ) : (
            <span className={"ht-word" + (picked?.includes(i) ? " picked" : "")}>{word}</span>
          )}
        </span>
      ))}
      <MathText text={parts[words.length] ?? ""} />
    </p>
  );
}

/** The player's form: tap every word in the passage you think is right, then submit. */
export function HotTextForm({ passage, choices, onSubmit, busy = false, variant }: {
  passage: string;
  choices: string[];
  onSubmit: (choices: number[]) => void;
  busy?: boolean;
  variant: Variant;
}) {
  const say = useSay();
  const id = useId();
  const [picked, setPicked] = useState<number[]>([]);
  return (
    <form className={variant === "game" ? "gl-form gl-card gl-answer-form ht-form" : "activity-panel stack ht-form"}
          aria-describedby={id + "-how"}
          onSubmit={(e) => { e.preventDefault(); if (picked.length > 0) onSubmit(picked); }}>
      <p id={id + "-how"} className={variant === "game" ? "gl-sub gl-hint" : "hint"} style={{ margin: 0 }}>{say("Tap every word you think is right.")}</p>
      <HotTextPassage text={passage} words={choices} picked={picked} disabled={busy}
                      onToggle={(i) => setPicked(toggle(picked, i))} />
      <button type="submit" className={submitClass(variant)} disabled={busy || picked.length === 0}>
        {busy ? say("Sending…") : picked.length === 0 ? say("Tap a word") : say("Submit")}
      </button>
    </form>
  );
}

/** The editor: a checkbox per hot word found in the passage, in the order they appear, to mark which are right. */
export function HotTextFields({ text, correctIndexes, onChange }: {
  text: string;
  correctIndexes: number[];
  onChange: (correctIndexes: number[]) => void;
}) {
  const say = useSay();
  const id = useId();
  const words = hotWords(text);
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>{say("Which words are right")}</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        {words.length === 0
          ? say("Mark {minChoices} to {maxChoices} words hot in the passage above by wrapping each in one asterisk: *word*", { minChoices: LIMITS.minChoices, maxChoices: LIMITS.maxChoices })
          : say("Tick every word that is a right answer. Leave at least one unticked.")}
      </p>
      {words.length > 0 && (
        <ul className="edit-rows">
          {words.map((w, i) => (
            <li key={i}>
              <label className="dw-edit-label">
                <input type="checkbox" checked={correctIndexes.includes(i)}
                       onChange={() => onChange(toggle(correctIndexes, i))} />
                {" "}<MathText text={w} />
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
