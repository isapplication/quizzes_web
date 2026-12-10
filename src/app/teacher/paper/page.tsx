"use client";

import { useId, useMemo, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageHeader } from "@/components/ui/States";
import { LETTERS, type Letter, MAX_CARDS, parseTally, summarize, summaryText } from "@/lib/paper";

export default function PaperPage() {
  return (
    <AppFrame>
      <Paper />
    </AppFrame>
  );
}

/**
 * Gap 50, paper mode: print numbered answer cards, ask a question aloud, and tally what the class holds up. No devices, no
 * accounts and nothing stored; a card is only a number.
 */
function Paper() {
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
      `}</style>
      <PageHeader title="Paper cards" description="Print a numbered card for every student. Ask a question, they hold up the card with their letter on top, and you tally what you see." />
      <section className="card stack">
        <label htmlFor={id + "-n"}>Cards to print</label>
        <input id={id + "-n"} type="number" min={1} max={MAX_CARDS} value={cards}
               onChange={(e) => setCards(Math.max(1, Math.min(MAX_CARDS, Number(e.target.value) || 1)))} />
        <button type="button" className="btn" onClick={() => window.print()}>Print {cards} cards</button>
        <p className="muted">Each card has its number in the middle and A, B, C and D round the edge. A student turns the card so the letter they choose is at the top.</p>
      </section>
      <section className="card stack" aria-labelledby={id + "-t"}>
        <h2 id={id + "-t"}>Count the answers</h2>
        <label htmlFor={id + "-c"}>Right answer (optional)</label>
        <select id={id + "-c"} value={correct} onChange={(e) => setCorrect(e.target.value as Letter | "")}>
          <option value="">Not set</option>
          {LETTERS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <label htmlFor={id + "-x"}>One line for each card: its number and the letter, like <code>12 b</code></label>
        <textarea id={id + "-x"} rows={8} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        {tally.problems.length > 0 && (
          <ul className="alert alert-danger" role="alert">{tally.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <p role="status"><strong>{summaryText(sum, cards, correct || null)}</strong></p>
        <ul className="row" style={{ gap: 16, flexWrap: "wrap", listStyle: "none", padding: 0 }}>
          {LETTERS.map((l) => <li key={l}><b>{l}</b>: {sum.counts[l]}</li>)}
        </ul>
        {sum.missing.length > 0 && sum.answered > 0 && <p className="muted">Not counted yet: {sum.missing.join(", ")}</p>}
      </section>
      <div className="paper-sheet" aria-hidden="true">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="paper-card">
            <span className="l a">A</span><span className="l b">B</span><span className="l c">C</span><span className="l d">D</span>
            <span className="n">{i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
