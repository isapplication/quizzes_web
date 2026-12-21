"use client";

import { BookOpen, HelpCircle } from "lucide-react";
import { QTYPE_HELP } from "@/lib/questionHelp";
import { QTYPE_LABEL, QTYPES, type QType } from "@/lib/questionTypes";

/** The body of one type's help: what players do, steps, rules, an example and how points work. */
function HelpBody({ type }: { type: QType }) {
  const h = QTYPE_HELP[type];
  return (
    <div className="qhelp-body">
      <p>{h.does}</p>
      <h4>Steps</h4>
      <ol>{h.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <h4>Rules that stop you saving</h4>
      <ul>{h.rules.map((r) => <li key={r}>{r}</li>)}</ul>
      <h4>Example</h4>
      <p className="qhelp-example">{h.example}</p>
      <h4>Scoring</h4>
      <p><span className="chip">{h.scoring.label}</span> {h.scoring.text}</p>
    </div>
  );
}

/** Under the type picker: closed until the teacher opens it. */
export function QuestionHelp({ type }: { type: QType }) {
  return (
    <details className="qhelp" key={type}>
      <summary><HelpCircle aria-hidden="true" />How to write this question</summary>
      <HelpBody type={type} />
    </details>
  );
}

/** Beside "Add question": every type's help in a side panel, to compare types before choosing. */
export function QuestionGuide() {
  return (
    <>
      <button type="button" className="btn btn-sm btn-light qguide-open" popoverTarget="question-guide">
        <BookOpen aria-hidden="true" />Question types guide
      </button>
      <div id="question-guide" popover="auto" className="popover-panel qguide" aria-label="Question types guide">
        <h3>Question types</h3>
        {QTYPES.map((t) => (
          <details key={t} className="qhelp">
            <summary>{QTYPE_LABEL[t]}<span className="muted qguide-score">{QTYPE_HELP[t].scoring.label}</span></summary>
            <HelpBody type={t} />
          </details>
        ))}
      </div>
    </>
  );
}
