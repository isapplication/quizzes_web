"use client";

import { useEffect, useRef } from "react";
import { HostQuestionPicture, type HostClosed, type HostQuestion } from "@/components/live/HostQuestion";
import { QuestionSolid } from "@/components/live/Solid";
import { MathText } from "@/components/MathText";
import { NEXT_KEY_HINT } from "@/lib/hostKeys";
import { keyText } from "@/lib/questionTypes";
import { useSay } from "@/lib/say";

/**
 * "Stop on the reason": after a question most of the class got wrong, the classroom screen shows only the right answer and
 * why, until the teacher clicks on to the results.
 */
export function ReasonStop({ question, closed, onNext }: { question: HostQuestion; closed: HostClosed; onNext: () => void }) {
  const say = useSay();
  const heading = useRef<HTMLHeadingElement>(null);
  // The results screen this stands in for has gone: a screen reader starts at the new heading.
  useEffect(() => heading.current?.focus(), []);
  // One typed answer is enough here; the results list every spelling that counts.
  const key = closed.key?.accept ? { ...closed.key, accept: closed.key.accept.slice(0, 1) } : closed.key;
  const right = keyText(closed.qtype ?? question.qtype ?? "QUIZ", key, question.choices,
    closed.correctIndexes ?? [closed.correctIndex], undefined, say);
  return (
    <section className="reason-stop gl-in" aria-labelledby="reason-stop-title">
      <div className="gl-row">
        <h1 id="reason-stop-title" ref={heading} tabIndex={-1} className="gl-title">{say("Let's look at why")}</h1>
        <span className="gl-spacer" />
        <button type="button" className="gl-btn gl-btn-big" data-host-next aria-keyshortcuts="N ArrowRight"
                title={say.known(NEXT_KEY_HINT)} onClick={onNext}>{say("Show the results")}</button>
      </div>
      <div className="gl-card reason-stop-card">
        <p className="reason-stop-question"><MathText text={question.text} /></p>
        {right && <p className="reason-stop-answer"><span>{say("Right answer")}</span> <strong><MathText text={right} /></strong></p>}
        <p className="reason-stop-why"><MathText text={closed.explanation ?? ""} /></p>
      </div>
      <HostQuestionPicture question={question} />
      <QuestionSolid key={"solid" + question.index} solid={question.solid} host />
    </section>
  );
}
