"use client";

import { BookOpen, HelpCircle } from "lucide-react";
import { useMe } from "@/lib/me";
import { QTYPE_HELP } from "@/lib/questionHelp";
import { useSay } from "@/lib/say";
import { QTYPE_LABEL, QTYPES, type QType } from "@/lib/questionTypes";

/** The body of one type's help: what players do, steps, rules, an example and how points work. */
function HelpBody({ type }: { type: QType }) {
  const say = useSay();
  const h = QTYPE_HELP[type];
  return (
    <div className="qhelp-body">
      <p>{say.known(h.does)}</p>
      <h4>{say("Steps")}</h4>
      <ol>{h.steps.map((s) => <li key={s}>{say.known(s)}</li>)}</ol>
      <h4>{say("Rules that stop you saving")}</h4>
      <ul>{h.rules.map((r) => <li key={r}>{say.known(r)}</li>)}</ul>
      <h4>{say("Example")}</h4>
      <p className="qhelp-example">{say.known(h.example)}</p>
      <h4>{say("Scoring")}</h4>
      <p><span className="chip">{say.known(h.scoring.label)}</span> {say.known(h.scoring.text)}</p>
    </div>
  );
}

/** Under the type picker: closed until the teacher opens it. */
export function QuestionHelp({ type }: { type: QType }) {
  const say = useSay();
  return (
    <details className="qhelp" key={type}>
      <summary><HelpCircle aria-hidden="true" />{say("How to write this question")}</summary>
      <HelpBody type={type} />
    </details>
  );
}

/** Beside "Add question": every type's help in a side panel, to compare types before choosing. */
export function QuestionGuide() {
  const say = useSay();
  const me = useMe();
  return (
    <>
      <button type="button" className="btn btn-sm btn-light qguide-open" popoverTarget="question-guide">
        <BookOpen aria-hidden="true" />{say("Question types guide")}</button>
      <div id="question-guide" popover="auto" className="popover-panel qguide" aria-label={say("Question types guide")}>
        <h3>{say("Question types")}</h3>
        {QTYPES.filter((t) => t !== "SKILL_GAME" || me.skillGames).map((t) => (
          <details key={t} className="qhelp">
            <summary>{say.known(QTYPE_LABEL[t])}<span className="muted qguide-score">{say.known(QTYPE_HELP[t].scoring.label)}</span></summary>
            <HelpBody type={t} />
          </details>
        ))}
      </div>
    </>
  );
}
