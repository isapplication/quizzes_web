import { Fragment, useEffect, useRef } from "react";
import { useSay } from "@/lib/say";
import { hasMath, MATH_SNIPPETS, mathProblem, mathSpeech, renderMath, splitMath } from "@/lib/math";

/**
 * Question text, an answer or a slide, with any maths a teacher wrote between `\(` and `\)` drawn as maths. The words
 * around it are plain React text, so only the MathML KaTeX built — already filtered down to MathML elements — is set
 * as HTML. The maths carries its own spoken form, so a screen reader reads "one over two", not the LaTeX.
 * {@code <bdi>} keeps an English question's question mark at its end on an Arabic page, and the other way round.
 */
export function MathText({ text }: { text: string }) {
  if (!hasMath(text)) return <bdi>{text}</bdi>;
  return (
    <bdi>
      {splitMath(text).map((part, i) =>
        part.math ? (
          // mathSpeech, not textSpeech: splitMath has already stripped the \( \), so this is bare LaTeX.
          <span key={i} className="math" role="math" aria-label={mathSpeech(part.text)}>
            <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: renderMath(part.text) }} />
          </span>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </bdi>
  );
}

/**
 * The maths buttons under a question or answer field: each writes a piece of LaTeX where the cursor is, and what the
 * class will see is shown underneath as soon as the field holds any maths.
 */
export function MathTools({ fieldId, value, onChange, label }: {
  fieldId: string;
  value: string;
  onChange: (text: string) => void;
  /** What this field is, for the buttons' screen-reader names ("Insert a fraction into the question"). */
  label: string;
}) {
  const say = useSay();
  const problem = mathProblem(value);
  const caret = useRef<number | null>(null);

  // The field is controlled, so React rewrites its value (and the cursor) after onChange. The cursor is put back
  // afterwards, here, where the snippet's `|` was — so the teacher types the numerator straight away.
  useEffect(() => {
    if (caret.current === null) return;
    const field = document.getElementById(fieldId) as HTMLInputElement | HTMLTextAreaElement | null;
    field?.focus();
    field?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value, fieldId]);

  function insert(latex: string) {
    const field = document.getElementById(fieldId) as HTMLInputElement | HTMLTextAreaElement | null;
    const at = field?.selectionStart ?? value.length;
    const to = field?.selectionEnd ?? at;
    const chosen = value.slice(at, to);
    const body = "\\(" + latex.replace("|", chosen) + "\\)";
    caret.current = at + 2 + latex.indexOf("|") + chosen.length;
    onChange(value.slice(0, at) + body + value.slice(to));
  }

  return (
    <>
      <div className="math-tools">
        <span className="math-tools-label">{say("Maths")}</span>
        {MATH_SNIPPETS.map((s) => (
          <button key={s.title} type="button" className="math-key" title={say.known(s.title)}
                  aria-label={say("Insert {title} into {label}", { title: say.known(s.title).toLowerCase(), label: say.known(label) })} onClick={() => insert(s.latex)}>
            {say.known(s.label)}
          </button>
        ))}
      </div>
      {hasMath(value) && (problem ? (
        <p className="hint math-preview math-problem">{say("This maths will not draw: {problem}", { problem: say.known(problem) })}</p>
      ) : (
        <p className="hint math-preview">{say("The class sees:")}{" "}<MathText text={value} /></p>
      ))}
    </>
  );
}
