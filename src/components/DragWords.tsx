"use client";

import { type DragEvent, useId, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { bankOf, clearGap, filledCount, noneFilled, placeWord } from "@/lib/dragWords";
import { LIMITS, sentenceParts } from "@/lib/questionTypes";
import { useSay } from "@/lib/say";

/**
 * Gap 8, drag words: the teacher's words for each gap and the extra words, and the player's form (put words from the
 * list into the gaps of the passage). Every action is a button in reading order: choose a word, then its gap; a
 * pointer can also drag a word onto a gap. The server takes only words from the list, each once.
 */

type Variant = "game" | "stage";
const submitClass = (v: Variant) => (v === "game" ? "gl-btn gl-btn-big" : "btn btn-primary activity-check");

/** What players get: how many gaps, and the list of words (alphabetical, the same for everyone). */
export interface DragWordsShown {
  count: number;
  words: string[];
}

export function DragWordsForm({ passage, data, onSubmit, busy = false, variant }: {
  passage: string;
  data: DragWordsShown;
  onSubmit: (words: string[]) => void;
  busy?: boolean;
  variant: Variant;
}) {
  const say = useSay();
  const id = useId();
  const parts = sentenceParts(passage);
  const count = Math.max(0, Math.min(data.count, parts.length - 1));
  const [filled, setFilled] = useState<string[]>(() => noneFilled(count));
  const [chosen, setChosen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const dragged = useRef<string | null>(null);
  const bank = bankOf(data.words, filled);
  const done = filledCount(filled);

  function announce(text: string) {
    // Cleared first, so the same words twice in a row are still read out.
    setSaid("");
    window.setTimeout(() => setSaid(text), 50);
  }
  function chooseWord(word: string) {
    if (busy) return;
    if (chosen === word) { setChosen(null); announce(say("{word} put down.", { word })); return; }
    setChosen(word);
    announce(say("{word} chosen. Now choose its gap.", { word }));
  }
  function chooseGap(gap: number) {
    if (busy) return;
    const there = filled[gap];
    if (chosen === null) {
      if (!there) { announce(say("Gap {n} is empty. Choose a word first.", { n: gap + 1 })); return; }
      setChosen(there);
      announce(say("{word} picked up from gap {n}. Choose another gap, or gap {n} again to send it back.", { word: there, n: gap + 1 }));
      return;
    }
    if (there === chosen) {
      setFilled(clearGap(filled, gap));
      announce(say("{word} sent back to the list.", { word: chosen }));
    } else {
      const from = filled.indexOf(chosen);
      setFilled(placeWord(filled, gap, chosen));
      announce(say("{word} in gap {n}.", { word: chosen, n: gap + 1 })
        + (there ? " " + (from >= 0 ? say("{word} moved to gap {n}.", { word: there, n: from + 1 }) : say("{word} back in the list.", { word: there })) : ""));
    }
    setChosen(null);
  }
  function drop(e: DragEvent, gap: number) {
    e.preventDefault();
    const word = dragged.current;
    dragged.current = null;
    if (word === null || busy) return;
    const there = filled[gap];
    setFilled(placeWord(filled, gap, word));
    setChosen(null);
    announce(say("{word} in gap {n}.", { word, n: gap + 1 }) + (there && there !== word ? " " + say("{word} back in the list.", { word: there }) : ""));
  }

  return (
    <form className={variant === "game" ? "gl-form gl-card gl-answer-form dw-form" : "activity-panel stack dw-form"}
          aria-describedby={id + "-how"}
          onSubmit={(e) => { e.preventDefault(); if (done > 0) onSubmit(filled); }}>
      <p id={id + "-how"} className={variant === "game" ? "gl-sub gl-hint" : "hint"} style={{ margin: 0 }}>{say("Choose a word, then the gap it goes in.")}</p>
      <p className="blanks-sentence dw-passage">
        {parts.map((part, i) => (
          <span key={i}>
            <MathText text={part} />
            {i < count && (
              <button type="button" disabled={busy}
                      className={"dw-gap" + (filled[i] ? " filled" : "") + (chosen !== null ? " target" : "") + (filled[i] && filled[i] === chosen ? " chosen" : "")}
                      aria-label={say("Gap {n}: {word}", { n: i + 1, word: filled[i] || say("empty") })}
                      onClick={() => chooseGap(i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, i)}>
                {filled[i] || <span className="dw-gap-num" aria-hidden="true">{i + 1}</span>}
              </button>
            )}
          </span>
        ))}
      </p>
      {bank.length > 0 && (
        <div className="cat-items dw-bank" role="group" aria-label={say("Words to place")}>
          {bank.map((word) => (
            <button key={word} type="button" draggable disabled={busy} aria-pressed={chosen === word}
                    className={"cat-chip" + (chosen === word ? " cat-chip-selected" : "")}
                    onClick={() => chooseWord(word)}
                    onDragStart={(e) => { dragged.current = word; e.dataTransfer.setData("text/plain", word); }}>
              {word}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" role="status">{say.known(said)}</p>
      <button type="submit" className={submitClass(variant)} disabled={busy || done === 0}>
        {busy ? say("Sending…") : done === 0 ? say("Fill in a gap") : done < count ? say("Submit ({n} empty)", { n: count - done }) : say("Submit")}
      </button>
    </form>
  );
}

/** The editor: one word for each gap in the passage, then up to 4 extra words that fit no gap. */
export function DragWordsFields({ blanks, extras, onChange }: {
  blanks: string[][];
  extras: string[];
  onChange: (patch: { blanks?: string[][]; extras?: string[] }) => void;
}) {
  const say = useSay();
  const id = useId();
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>{say("Words for the list")}</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        {blanks.length === 0
          ? say("Add a gap to the passage first: type ___ where a word goes.")
          : say("Each gap's word, then up to {maxExtras} extra words that fit no gap. Players see all of them in alphabetical order. Every word must be different.", { maxExtras: LIMITS.maxExtras })}
      </p>
      {blanks.length > 0 && (
        <ul className="edit-rows">
          {blanks.map((gap, i) => (
            <li key={i}>
              <label className="dw-edit-label" htmlFor={id + "-gap-" + i}>{say("Gap {n}", { n: i + 1 })}</label>
              <input id={id + "-gap-" + i} type="text" maxLength={LIMITS.blank} value={gap[0] ?? ""} placeholder={say("The word")}
                     onChange={(e) => onChange({ blanks: blanks.map((g, k) => (k === i ? [e.target.value] : g)) })} />
              <span className="hint edit-count" aria-hidden="true">{(gap[0] ?? "").length}/{LIMITS.blank}</span>
            </li>
          ))}
        </ul>
      )}
      {blanks.length > 0 && (
        <div className="field">
          <span className="field-label">{say("Extra words (optional)")}</span>
          {extras.length > 0 && (
            <ul className="edit-rows">
              {extras.map((w, j) => (
                <li key={j}>
                  <input type="text" maxLength={LIMITS.blank} value={w} aria-label={say("Extra word {j}", { j: j + 1 })} placeholder={say("A word that fits no gap")}
                         onChange={(e) => onChange({ extras: extras.map((x, k) => (k === j ? e.target.value : x)) })} />
                  <span className="hint edit-count" aria-hidden="true">{w.length}/{LIMITS.blank}</span>
                  <button type="button" className="btn btn-light edit-icon" aria-label={say("Remove extra word {j}", { j: j + 1 })}
                          onClick={() => onChange({ extras: extras.filter((_, k) => k !== j) })}>×</button>
                </li>
              ))}
            </ul>
          )}
          {extras.length < LIMITS.maxExtras && (
            <button type="button" className="btn btn-light" onClick={() => onChange({ extras: [...extras, ""] })}>{say("+ Extra word")}</button>
          )}
        </div>
      )}
    </fieldset>
  );
}

/** The class screen while the question is open: the list of words. */
export function DragWordsBank({ words }: { words: string[] }) {
  const say = useSay();
  return (
    <ul className="cat-items dw-bank dw-bank-host" aria-label={say("Words to place")}>
      {words.map((w) => <li key={w} className="cat-chip">{w}</li>)}
    </ul>
  );
}
