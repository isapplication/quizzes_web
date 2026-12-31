import { pageTag } from "@/lib/pageTag";
import { Check } from "lucide-react";
import { AnswerShape } from "@/components/AnswerShape";
import { MathText } from "@/components/MathText";
import { useSay } from "@/lib/say";
import { type AnswerKey, formatNumber, keyText, percent, QTYPE_LABEL, type QType } from "@/lib/questionTypes";

/**
 * One question's results, as a live game's report and an assignment's results both send them (API
 * {@code QuestionStats.Row}): every correct choice, whether it is scored (a poll isn't), its answer key and per-type
 * stats, and {@code questionId} (the question's own id).
 */
export interface ReportQuestion {
  number: number;
  questionId?: string | null;
  text: string;
  type: string | null;
  choices: string[];
  correctIndex: number;
  correctIndexes?: number[];
  counts: number[];
  answered: number;
  correct?: number;
  percentCorrect: number;
  counted?: boolean;
  key?: AnswerKey;
  /** A game played on the classroom screen: the answer tapped for the class, or each team's, in words. */
  classAnswer?: string | null;
  stats?: { answered?: number; exactlyRight?: number; fullyRight?: number; mean?: number | null; min?: number | null;
    max?: number | null; top?: { text: string; count: number }[]; knew?: number; catItemCorrect?: number[];
    /** Wave 2e: a scale's count per point and NPS; a word cloud's words. */
    counts?: number[]; nps?: number | null; words?: { text: string; count: number }[];
    /** Fill in the blanks: per gap, how many got it right and the most common texts. */
    gaps?: { right?: number; top: { text: string; count: number }[] }[];
    /** SKILL_GAME: how many solved it, and how often those who tried checked their work. */
    solved?: number; averageTries?: number | null;
    /** Part run P1: this question is part {part} of {of} of a multi-part question. */
    part?: number; of?: number };
  /** Wave 2e: an open-ended question's answers with each player's name (teacher only). */
  entries?: { name: string; text: string; votes?: number }[] | null;
  /** A scale's labels, when the report sends them. */
  scale?: { min: number; max: number } | null;
}

const CHOICE_REPORT_TYPES = ["QUIZ", "TRUE_FALSE", "MULTI_SELECT", "POLL"];
const num = (n: number) => n.toLocaleString(pageTag(), { maximumFractionDigits: 2 });
const withUnit = (n: number, unit?: string) => (unit ? num(n) + " " + unit : num(n));

/**
 * One question's results, by type: answer bars for choice questions (every right answer marked, none for a poll), the
 * most common texts for a typed answer, the spread for a slider and the share fully right for a puzzle.
 * {@code people}: how many could have answered, for "x of y answered"; {@code who}: what they are called there
 * ("players" in a live game, "students" in an assignment).
 */
export function QuestionResult({ q, people, who = "players", note, byTeam = false }: { q: ReportQuestion; people: number; who?: string;
  /** A game played on the classroom screen by teams: the answers are each team's, not one class answer. */
  byTeam?: boolean;
  /** A line under the results, e.g. a practice assignment's first tries and "right by the third try". */
  note?: string }) {
  const say = useSay();
  const type = (q.type ?? "QUIZ") as QType;
  const counted = q.counted !== false;
  const right = q.correctIndexes ?? (q.correctIndex >= 0 ? [q.correctIndex] : []);
  const stats = q.stats ?? {};
  const answered = stats.answered ?? q.answered;
  const answer = keyText(type, q.key, q.choices, right, undefined, say);
  const most = Math.max(1, ...q.counts);
  const label = QTYPE_LABEL[type] ?? ACTIVITY_LABEL[type as string] ?? type;
  return (
    // Its own number: a question nobody was asked is left out of the list, and the ones after it keep theirs.
    <li value={q.number} className="card stack" style={{ gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <strong><MathText text={q.text} /></strong>
        <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {stats.part && stats.of ? <span className="chip">{say("Part {part} of {of}", { part: stats.part, of: stats.of })}</span> : null}
          <span className="chip">{say.known(label)}</span>
          {!counted ? (type as string) !== "CARD" && <span className="chip">{say("No right answer")}</span> : answered > 0 && (
            <span className={"chip " + (q.percentCorrect >= 70 ? "chip-ok" : q.percentCorrect >= 40 ? "chip-warn" : "chip-danger")}>
              {say("{percentCorrect}% correct", { percentCorrect: q.percentCorrect })}</span>
          )}
        </span>
      </div>

      {CHOICE_REPORT_TYPES.includes(type) && (
        <ul className="report-answers">
          {q.choices.map((c, i) => {
            const isRight = counted && right.includes(i);
            return (
              <li key={i} className={isRight ? "correct" : ""}>
                <AnswerShape index={i} size={16} />
                <span className="report-answer-text">{c}{isRight && <strong> <Check className="inline-icon" aria-hidden="true" /><span className="sr-only">{" "}{say("right answer")}</span></strong>}</span>
                <span className="report-bar" aria-hidden="true">
                  <span style={{ width: (100 * (q.counts[i] ?? 0)) / most + "%", background: `var(--a${(i % 6) + 1})` }} />
                </span>
                <span className="report-count">{q.counts[i] ?? 0}</span>
              </li>
            );
          })}
        </ul>
      )}
      {type === "MULTI_SELECT" && stats.exactlyRight != null && (
        <div>{say("{exactlyRight} of {answered} picked exactly the right answers ({answered2}%)", { exactlyRight: stats.exactlyRight, answered, answered2: percent(stats.exactlyRight, answered) })}</div>
      )}

      {type === "TYPE_ANSWER" && (
        <>
          {answer && <div>{say.parts("Accepted: {answer}", { answer: <strong>{answer}</strong> })}</div>}
          {stats.top && stats.top.length > 0 && (
            <ul className="report-answers" aria-label={say("Most common answers")}>
              {stats.top.map((t) => (
                <li key={t.text} className="report-typed">
                  <span className="report-answer-text">{t.text}</span>
                  <span className="report-bar" aria-hidden="true">
                    <span style={{ width: (100 * t.count) / Math.max(1, stats.top![0].count) + "%", background: "var(--a1)" }} />
                  </span>
                  <span className="report-count">{t.count}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {type === "SLIDER" && (
        <>
          {answer && <div>{say.parts("The answer: {answer}", { answer: <strong>{answer}</strong> })}</div>}
          {stats.mean != null && answered > 0 && (
            <div>{say("Average {unit} · lowest {unit2} · highest {unit3}", { unit: formatNumber(stats.mean, 0.1, q.key?.unit ?? ""), unit2: withUnit(stats.min ?? 0, q.key?.unit), unit3: withUnit(stats.max ?? 0, q.key?.unit) })}</div>
          )}
        </>
      )}

      {type === "PUZZLE" && (
        <>
          {answer && <div>{say.parts("The right order: {answer}", { answer: <strong>{answer}</strong> })}</div>}
          {stats.fullyRight != null && (
            <div>{say("{fullyRight} of {answered} got the whole order right ({answered2}%)", { fullyRight: stats.fullyRight, answered, answered2: percent(stats.fullyRight, answered) })}</div>
          )}
        </>
      )}

      {type === "CATEGORISE" && q.key?.categories && q.key?.catItems && (
        <>
          <div className="cat-result-grid">
            {q.key.categories.map((cat, ci) => {
              const here = q.key!.catItems!.filter((it) => it.category === ci);
              return (
                <div key={ci} className="cat-result-col">
                  <strong>{cat}</strong>
                  {here.map((it, j) => <span key={j} className="chip">{it.text}</span>)}
                </div>
              );
            })}
          </div>
          {stats.fullyRight != null && (
            <div>{say("{fullyRight} of {answered} sorted everything right ({answered2}%)", { fullyRight: stats.fullyRight, answered, answered2: percent(stats.fullyRight, answered) })}</div>
          )}
        </>
      )}

      {type === "SKILL_GAME" && stats.solved != null && (
        <div>
          {answered > 0
            ? say("Solved by {solved} of {answered} who tried ({share}%)", { solved: stats.solved, answered, share: percent(stats.solved, answered) })
            : say("Nobody tried this one.")}
          {stats.averageTries != null && <> · {say("Tries on average: {n}", { n: stats.averageTries.toLocaleString(pageTag(), { maximumFractionDigits: 1 }) })}</>}
        </div>
      )}

      {type === "LABEL_DIAGRAM" && (q.key?.labels?.length ?? 0) > 0 && (
        <>
          {stats.fullyRight != null && (
            <div>{say("{fullyRight} of {answered} labelled every spot right ({answered2}%)", { fullyRight: stats.fullyRight, answered, answered2: percent(stats.fullyRight, answered) })}</div>
          )}
          <ol className="dg-key">
            {q.key!.labels!.map((l, i) => {
              const here = (stats as { placements?: number[][] }).placements?.[i]?.[i];
              return (
                <li key={i}><span className="dg-num" aria-hidden="true">{i + 1}</span> <strong>{l.text}</strong>
                  {here != null && <span className="muted">{" "}{say("· {here} of {answered} put it on spot {n}", { here, answered, n: i + 1 })}</span>}</li>
              );
            })}
          </ol>
        </>
      )}

      {(type === "FILL_BLANKS" || type === "DRAG_WORDS") && (
        <>
          {stats.fullyRight != null && (
            <div>{say("{fullyRight} of {answered} filled every gap right ({answered2}%)", { fullyRight: stats.fullyRight, answered, answered2: percent(stats.fullyRight, answered) })}</div>
          )}
          {(q.key?.blanks ?? []).map((accepted, g) => {
            const gap = stats.gaps?.[g];
            return (
              <div key={g} className="stack" style={{ gap: 4 }}>
                <div>{say.parts("Gap {n}: {answers}", { n: g + 1, answers: <strong>{accepted.join(" / ")}</strong> })}
                  {gap?.right != null && <> · {say("{right} of {answered} right ({percent}%)", { right: gap.right, answered, percent: percent(gap.right, answered) })}</>}</div>
                {gap && gap.top.length > 0 && (
                  <ul className="report-answers" aria-label={say("Most common answers in gap {g}", { g: (g + 1) })}>
                    {gap.top.map((t) => (
                      <li key={t.text} className="report-typed">
                        <span className="report-answer-text">{t.text}</span>
                        <span className="report-bar" aria-hidden="true">
                          <span style={{ width: (100 * t.count) / Math.max(1, gap.top[0].count) + "%", background: "var(--a1)" }} />
                        </span>
                        <span className="report-count">{t.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {type === "DRAG_WORDS" && (q.key?.extras?.length ?? 0) > 0 && (
            <div className="muted">{say("Extra words in the list: {extras}", { extras: q.key!.extras!.join(", ") })}</div>
          )}
        </>
      )}

      {type === "PIN_ANSWER" && (stats as { inside?: number }).inside != null && (
        <div>{say("{inside} of {answered} pinned inside the right area ({answered2}%)", { inside: (stats as { inside?: number }).inside ?? 0, answered, answered2: percent((stats as { inside?: number }).inside ?? 0, answered) })}</div>
      )}
      {type === "DROP_PIN" && <div>{answered === 1 ? say("1 pin dropped") : say("{n} pins dropped", { n: answered })}</div>}

      {type === "SCALE" && stats.counts && (
        <>
          {stats.mean != null && answered > 0 && (
            <div>{say.parts("Average {n}", { n: <strong>{num(stats.mean)}</strong> })}{stats.nps != null && <> · {say.parts("Net Promoter Score {n}", { n: <strong>{stats.nps}</strong> })}</>}</div>
          )}
          <ul className="report-answers" aria-label={say("Answers per point")}>
            {stats.counts.map((c, i) => (
              <li key={i} className="report-typed">
                <span className="report-answer-text">{(typeof (q.key as Record<string, unknown> | undefined)?.min === "number"
                  ? (q.key as Record<string, number>).min : stats.counts!.length === 11 ? 0 : 1) + i}</span>
                <span className="report-bar" aria-hidden="true">
                  <span style={{ width: (100 * c) / Math.max(1, ...stats.counts!) + "%", background: "var(--a1)" }} />
                </span>
                <span className="report-count">{c}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {type === "WORD_CLOUD" && stats.words && stats.words.length > 0 && (
        <ul className="report-answers" aria-label={say("Words sent")}>
          {stats.words.map((w) => (
            <li key={w.text} className="report-typed">
              <span className="report-answer-text">{w.text}</span>
              <span className="report-bar" aria-hidden="true">
                <span style={{ width: (100 * w.count) / Math.max(1, stats.words![0].count) + "%", background: "var(--a2)" }} />
              </span>
              <span className="report-count">{w.count}</span>
            </li>
          ))}
        </ul>
      )}

      {type === "BRAINSTORM" && (q.entries ?? []).length > 0 && (
        <ol className="report-entries">
          {q.entries!.map((e, i) => (
            <li key={i}><strong>{e.text}</strong> · {e.votes ?? 0} {e.votes === 1 ? say("vote") : say("votes")}{e.name && <span className="muted"> · {e.name}</span>}</li>
          ))}
        </ol>
      )}
      {type === "BRAINSTORM" && !(q.entries ?? []).length && (stats as { ideas?: { text: string }[] }).ideas && (
        <ul className="report-entries">{(stats as { ideas: { text: string }[] }).ideas.map((i, k) => <li key={k}>{i.text}</li>)}</ul>
      )}
      {type === "OPEN_ENDED" && (q.entries ?? []).length > 0 && (
        <ul className="report-entries">
          {q.entries!.map((e, i) => <li key={i}><strong>{e.name}:</strong> {e.text}</li>)}
        </ul>
      )}

      {(type as string) === "CARD" && stats.knew != null && (
        <div>{say("{knew} of {answered} knew this card ({answered2}%)", { knew: stats.knew, answered, answered2: percent(stats.knew, answered) })}</div>
      )}

      {q.classAnswer != null
        ? <div>{say.parts(byTeam ? "The teams answered: {answer}" : "The class answered: {answer}", { answer: <strong>{q.classAnswer}</strong> })}</div>
        : <div className="muted">{say("{answered} of {people} {who} answered", { answered: q.answered, people, who: say.known(who) })}</div>}
      {note && <p className="hint" style={{ margin: 0 }}>{say.known(note)}</p>}
    </li>
  );
}

/** Assignments may also hold activity rounds, which aren't question types. */
const ACTIVITY_LABEL: Record<string, string> = { MATCH: "Matching", CARD: "Flashcard" };
