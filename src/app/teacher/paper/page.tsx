"use client";

import { useId, useMemo, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { PageHeader } from "@/components/ui/States";
import { LETTERS, type Letter, MAX_CARDS, parseTally, summarize, summaryText } from "@/lib/paper";
import { encodeMark, GRID } from "@/lib/paperScan";
import { useSay } from "@/lib/say";
import { PaperScanner } from "@/components/PaperScanner";

export default function PaperPage() {
  return (
    <AppFrame>
      <Paper />
    </AppFrame>
  );
}

/** Part run P24: the camera mark, printed once per card in its default (letter A up) orientation; turning the
 *  whole card to choose a different letter turns the mark with it, which is what the camera reader expects. */
function CardMark({ card }: { card: number }) {
  const mark = encodeMark(card, "A");
  return (
    <div className="paper-mark" aria-hidden="true">
      {mark.map((row, r) => (
        <div key={r} className="paper-mark-row">
          {row.map((dark, c) => <span key={c} className={"paper-mark-cell" + (dark ? " is-dark" : "")} />)}
        </div>
      ))}
    </div>
  );
}

/**
 * Gap 50, paper mode: print numbered answer cards, ask a question aloud, and tally what the class holds up. No devices, no
 * accounts and nothing stored; a card is only a number.
 */
function Paper() {
  const say = useSay();
  const id = useId();
  const [cards, setCards] = useState(30);
  const [correct, setCorrect] = useState<Letter | "">("");
  const [text, setText] = useState("");
  const tally = useMemo(() => parseTally(text, cards), [text, cards]);
  const sum = useMemo(() => summarize(tally.seen, cards, correct || null), [tally, cards, correct]);
  return (
    <div className="stack paper-page">
      <style>{`
        .paper-sheet { display: none; }
        @media print {
          body * { visibility: hidden; }
          .paper-sheet, .paper-sheet * { visibility: visible; }
          .paper-sheet { position: absolute; left: 0; top: 0; width: 100%; display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
          .paper-card { break-inside: avoid; }
        }
        .paper-card { position: relative; aspect-ratio: 1; border: 2px solid currentColor; display: grid; place-items: center; }
        .paper-card .n { font-size: 2.2rem; font-weight: 800; }
        .paper-card .l { position: absolute; font-size: 1.6rem; font-weight: 700; }
        .paper-card .a { top: 6px; left: 50%; transform: translateX(-50%); }
        .paper-card .b { right: 8px; top: 50%; transform: translateY(-50%) rotate(90deg); }
        .paper-card .c { bottom: 6px; left: 50%; transform: translateX(-50%) rotate(180deg); }
        .paper-card .d { left: 8px; top: 50%; transform: translateY(-50%) rotate(-90deg); }
        .paper-mark { position: absolute; top: 4px; left: 4px; display: grid; grid-template-rows: repeat(${GRID}, 1fr); gap: 0.5px; width: 14%; aspect-ratio: 1; }
        .paper-mark-row { display: grid; grid-template-columns: repeat(${GRID}, 1fr); gap: 0.5px; }
        .paper-mark-cell { background: #fff; }
        .paper-mark-cell.is-dark { background: #000; }
      `}</style>
      <PageHeader title={say("Paper cards")} description={say("Print a numbered card for every student. Ask a question, they hold up the card with their letter on top, and you tally what you see.")} />
      <section className="card stack">
        <FloatingInput id={id + "-n"} label={say("Cards to print")} type="number" min={1} max={MAX_CARDS} value={cards}
                       onChange={(e) => setCards(Math.max(1, Math.min(MAX_CARDS, Number(e.target.value) || 1)))} />
        <button type="button" className="btn" onClick={() => window.print()}>{say("Print {cards} cards", { cards })}</button>
        <p className="muted">{say("Each card has its number in the middle and A, B, C and D round the edge. A student turns the card so the letter they choose is at the top.")}</p>
      </section>
      <section className="card stack" aria-labelledby={id + "-t"}>
        <h2 id={id + "-t"}>{say("Count the answers")}</h2>
        <FloatingSelect id={id + "-c"} label={say("Right answer (optional)")} value={correct}
                        onChange={(e) => setCorrect(e.target.value as Letter | "")}>
          <option value="">{say("Not set")}</option>
          {LETTERS.map((l) => <option key={l} value={l}>{say.known(l)}</option>)}
        </FloatingSelect>
        <PaperScanner onRead={(card, letter) => setText((t) => t + (t && !t.endsWith("\n") ? "\n" : "") + card + " " + letter + "\n")} />
        <label htmlFor={id + "-x"}>{say.parts("One line for each card: its number and the letter, like {example}, or scanned above", { example: <code>12 b</code> })}</label>
        <textarea id={id + "-x"} rows={8} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        {tally.problems.length > 0 && (
          <ul className="alert alert-danger" role="alert">{tally.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <p role="status"><strong>{say.known(summaryText(sum, cards, correct || null))}</strong></p>
        <ul className="row" style={{ gap: 16, flexWrap: "wrap", listStyle: "none", padding: 0 }}>
          {LETTERS.map((l) => <li key={l}><b>{say.known(l)}</b>: {sum.counts[l]}</li>)}
        </ul>
        {sum.missing.length > 0 && sum.answered > 0 && <p className="muted">{say("Not counted yet: {missing}", { missing: sum.missing.join(", ") })}</p>}
      </section>
      <div className="paper-sheet" aria-hidden="true">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="paper-card">
            <span className="l a">A</span><span className="l b">B</span><span className="l c">C</span><span className="l d">D</span>
            <span className="n">{i + 1}</span>
            <CardMark card={i + 1} />
          </div>
        ))}
      </div>
    </div>
  );
}
