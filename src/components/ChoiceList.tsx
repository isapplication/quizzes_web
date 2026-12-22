import { type Choice, CHOICE_WORDS, STATE_WORDS } from "@/lib/choices";
import type { Key } from "@/lib/i18n";

/** Each kind of game or extra with its answer, and the one button that changes it. A student who cannot change it is told who can. */
export function ChoiceList({ choices, busy, t, onAnswer }: {
  choices: Choice[]; busy: boolean; t: (key: Key) => string; onAnswer: (c: Choice, yes: boolean) => void;
}) {
  return (
    <>
      {choices.map((c) => {
        const words = CHOICE_WORDS[c.category];
        const id = "choice-" + c.category;
        return (
          <section key={c.category} className="card stack" aria-labelledby={id}>
            <h2 id={id}>{t(words.name)}</h2>
            <p className="muted" style={{ margin: 0 }}>{t(words.about)}</p>
            <p id={id + "-state"} role="status" style={{ margin: 0 }}><strong>{t(STATE_WORDS[c.state])}</strong></p>
            {(c.state === "YES" || c.state === "CAN_SAY_YES") && (
              <div className="row">
                <button type="button" className={"btn " + (c.state === "YES" ? "btn-light" : "btn-primary")} aria-disabled={busy}
                        aria-describedby={id + " " + id + "-state"} onClick={() => { if (!busy) onAnswer(c, c.state !== "YES"); }}>
                  {t(c.state === "YES" ? "choiceTakeBack" : "choiceSayYes")}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
