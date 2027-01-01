import { MathText } from "@/components/MathText";
import { Picture } from "@/components/Picture";
import type { PaperQuestion } from "@/lib/paperSheets";
import { useSay } from "@/lib/say";
import { letter } from "@/lib/worksheet";

/** The questions to hand out, or to show, with the answer sheets: their numbers and letters are the ones on the sheet. */
export function PaperQuestions({ title, batch, questions }: { title: string; batch: string; questions: PaperQuestion[] }) {
  const say = useSay();
  return (
    <section>
      <header className="worksheet-head">
        <h2 className="worksheet-title">{title}</h2>
        <p className="worksheet-facts">{batch}</p>
        <p className="worksheet-facts">{say("Write nothing here. Fill in the circle with the same number and letter on your answer sheet.")}</p>
      </header>
      <ol className="worksheet-list">
        {questions.map((q, i) => (
          <li key={q.number} className="worksheet-q">
            {q.passage && q.passage.text !== questions[i - 1]?.passage?.text && (
              <div className="worksheet-passage">
                {q.passage.title && <strong>{q.passage.title}</strong>}
                <p>{q.passage.text}</p>
              </div>
            )}
            <p className="worksheet-q-text">
              <span className="worksheet-num">{q.number}.</span>{" "}{q.visual && <span aria-hidden="true">{q.visual} </span>}<MathText text={q.text} />
            </p>
            <Picture picture={q.image} className="worksheet-picture" />
            {q.many && <p className="worksheet-instruction">{say("There can be more than one answer.")}</p>}
            <ul className="worksheet-choices">
              {q.choices.map((choice, c) => (
                <li key={c}><strong>{letter(c)}.</strong><span><MathText text={choice} /><Picture picture={q.choiceImages[c]} className="worksheet-picture" /></span></li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
