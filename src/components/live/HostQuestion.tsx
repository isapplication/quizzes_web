"use client";

import { pageTag } from "@/lib/pageTag";
import { QuestionSound } from "@/components/AudioField";
import type { QuestionAudio } from "@/lib/media";
import type { CSSProperties } from "react";
import { MathText } from "@/components/MathText";
import { Picture } from "@/components/Picture";
import { SlideMedia, ReactionWall } from "@/components/live/SlideExtras";
import { GameTile } from "@/components/Stage";
import { NO_REACTIONS, type ReactionCounts, type ShownPicture } from "@/lib/media";
import { type AnswerKey, formatNumber, keyText, normaliseTyped, percent, type PinArea, type Pick, pickOf, position } from "@/lib/questionTypes";
import { PinResults, QuestionImageView } from "@/components/ImageQuestion";
import { DiagramResults, DiagramSpots, type DiagramShown } from "@/components/LabelDiagram";
import { DragWordsBank, type DragWordsShown } from "@/components/DragWords";
import { useSay } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import type { SkillGameShown } from "@/lib/skillGames/round";
import { HotTextPassage } from "@/components/HotText";
import "@/theme/skill-games.css";

/**
 * The classroom screen's view of one question, per type (Wave 1b): what players are answering while it is open, the
 * results once it closes (bars, top typed answers, the slider spread, the puzzle's share fully right), and a slide.
 */
export interface HostQuestion {
  index: number;
  text: string;
  choices: string[];
  qtype?: string;
  pick?: Pick;
  /** SKILL_GAME: the game and its level, without the secret. */
  game?: SkillGameShown;
  slider?: { min: number; max: number; step: number; unit?: string };
  categorise?: { categories: string[]; items: string[] };
  /** FILL_BLANKS: how many gaps, and the longest answer per gap. */
  blanks?: { count: number; maxLength: number };
  /** LABEL_DIAGRAM (gap 7): the numbered spots and the labels in the game's shuffle. */
  diagram?: DiagramShown;
  /** DRAG_WORDS (gap 8): how many gaps and the list of words. */
  dragWords?: DragWordsShown;
  title?: string;
  /** SCALE (Wave 2e). */
  scale?: { min: number; max: number; lowLabel?: string; highLabel?: string };
  maxLength?: number;
  /** Wave 2f: the question's picture (pin questions draw on it) and each answer's picture (null where an answer has none). */
  image?: ShownPicture;
  choiceImages?: (ShownPicture | null)[];
  /** Wave 2h: image reveal. */
  reveal?: boolean;
  /** Wave 2g: a slide's YouTube clip. */
  video?: { id: string; start?: number | null; end?: number | null } | null;
  /** Gap 5: the question's sound clip, played from the classroom screen. */
  audio?: QuestionAudio | null;
  /** Gap 11: a passage of text beside the question (any type). */
  passage?: { title?: string; text: string } | null;
  /** Turn and find: the 3D object beside the question (lib/solids.ts). */
  solid?: unknown;
}

/** The question's picture above its text on the classroom screen (and nothing when there is none). */
export function HostQuestionPicture({ question }: { question: { image?: ShownPicture } }) {
  return question.image ? <Picture picture={question.image} className="gl-q-picture" main /> : null;
}

export interface HostStats {
  answered?: number;
  top?: { text: string; count: number }[];
  mean?: number;
  min?: number;
  max?: number;
  fullyRight?: number;
  exactlyRight?: number;
  /** SCALE: a count per point from min to max; nps on a 0–10 scale. */
  counts?: number[];
  nps?: number | null;
  /** WORD_CLOUD: words merged after normalising, most common first. */
  words?: { text: string; count: number }[];
  /** OPEN_ENDED: each shown answer with its id (for hiding). */
  texts?: { id: string; text: string }[];
  /** PIN_ANSWER: how many pinned inside; DROP_PIN: every pin. */
  inside?: number;
  points?: number[][];
  /** FILL_BLANKS: per gap, how many got it right and the most common texts. */
  gaps?: { right?: number; top: { text: string; count: number }[] }[];
  /** SKILL_GAME: how many solved it, and how often those who tried checked their work. */
  solved?: number;
  averageTries?: number | null;
  /** CATEGORISE and LABEL_DIAGRAM: per item (label), how many put it in each category (on each spot). */
  placements?: number[][];
}

export interface HostClosed {
  index: number;
  correctIndex: number;
  explanation: string | null;
  counts: number[];
  qtype?: string;
  correctIndexes?: number[];
  key?: AnswerKey;
  stats?: HostStats;
  /** Free text (W10): false until the teacher shows the answers on this screen. */
  shown?: boolean;
}

/** The teacher's moderation of free-text answers (W10). */
export interface Moderation {
  onHide: (id: string) => void;
  onShow: () => void;
}

const typeOf = (q: HostQuestion, c?: HostClosed) => c?.qtype ?? q.qtype ?? "QUIZ";

/** While the question is open: the answer tiles, or what players are doing for the other kinds. */
export function HostOpenAnswers({ question }: { question: HostQuestion }) {
  const say = useSay();
  const pick = question.pick ?? pickOf(question.qtype);
  if (pick === "one" || pick === "many") {
    return (
      <>
        {pick === "many" && <p className="gl-host-note"><span className="gl-pill">{say("Pick every right answer")}</span></p>}
        <div className="gl-tiles gl-in" data-count={question.choices.length}>
          {question.choices.map((c, i) => <GameTile key={i} index={i} text={c} picture={question.choiceImages?.[i]} />)}
        </div>
      </>
    );
  }
  if (pick === "text") {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Type your answer on your device")}</div>
        <div>{say("Up to 20 characters. Capital letters don't matter.")}</div>
      </div>
    );
  }
  if (pick === "number" && question.slider) {
    const s = question.slider;
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Slide to your answer")}</div>
        <div className="gl-scale" aria-hidden="true"><span /></div>
        <div className="gl-scale-ends">
          <span>{formatNumber(s.min, s.step, s.unit ?? "")}</span>
          <span>{formatNumber(s.max, s.step, s.unit ?? "")}</span>
        </div>
        <span className="sr-only">{say("From {unit} to {unit2}", { unit: formatNumber(s.min, s.step, s.unit ?? ""), unit2: formatNumber(s.max, s.step, s.unit ?? "") })}</span>
      </div>
    );
  }
  if (pick === "order") {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Put these in the right order")}</div>
        <ul className="gl-order-chips">
          {question.choices.map((c, i) => <li key={i} style={{ "--i": i } as CSSProperties}><MathText text={c} /></li>)}
        </ul>
      </div>
    );
  }
  if (pick === "label" && question.image && question.diagram) {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Put each label on its numbered spot")}</div>
        <DiagramSpots image={question.image} data={question.diagram} />
      </div>
    );
  }
  if (pick === "point" && question.image) {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{question.qtype === "DROP_PIN" ? say("Drop your pin on the picture") : say("Tap the right place on the picture")}</div>
        <QuestionImageView image={question.image} />
      </div>
    );
  }
  if (pick === "scale" && question.scale) {
    const sc = question.scale;
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Pick a number from {min} to {max} on your device", { min: sc.min, max: sc.max })}</div>
        <div className="gl-scale-ends"><span>{sc.min}: {sc.lowLabel}</span><span>{sc.max}: {sc.highLabel}</span></div>
      </div>
    );
  }
  if (pick === "word" || pick === "long") {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{pick === "word" ? say("Send one word or short phrase on your device") : say("Write your answer on your device")}</div>
        <div>{say("Up to {pick} characters. Your teacher chooses what the class sees.", { pick: question.maxLength ?? (pick === "word" ? 20 : 250) })}</div>
      </div>
    );
  }
  if (pick === "words") {
    const n = question.dragWords?.count ?? 0;
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say(n === 1 ? "Put a word in the gap on your device" : "Put a word in each of the {n} gaps on your device", { n })}</div>
        <DragWordsBank words={question.dragWords?.words ?? []} />
      </div>
    );
  }
  if (pick === "blanks") {
    const n = question.blanks?.count ?? 0;
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say(n === 1 ? "Fill in the gap on your device" : "Fill in the {n} gaps on your device", { n })}</div>
        <div>{say("Up to {maxLength} characters each. Capital letters don't matter.", { maxLength: question.blanks?.maxLength ?? 30 })}</div>
      </div>
    );
  }
  if (pick === "hot") {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Tap every word you think is right, on your device")}</div>
        <HotTextPassage text={question.text} words={question.choices} />
      </div>
    );
  }
  if (pick === "skill" && question.game) {
    const game = SKILL_GAMES[question.game.name];
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Play on your device: {game}", { game: say(game.title) })}</div>
        <ol className="sk-class-steps">{game.steps.map((step) => <li key={step}>{say(step)}</li>)}</ol>
        <div>{say("The count goes up each time somebody solves it.")}</div>
      </div>
    );
  }
  if (pick === "categorise" && question.categorise) {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Sort items into the right categories")}</div>
        <div className="gl-cat-zones">
          {question.categorise.categories.map((cat, i) => (
            <div key={i} className="gl-cat-zone">
              <div className="gl-cat-zone-label">{cat}</div>
            </div>
          ))}
        </div>
        <ul className="gl-order-chips">
          {question.categorise.items.map((item, i) => <li key={i} style={{ "--i": i } as CSSProperties}><MathText text={item} /></li>)}
        </ul>
      </div>
    );
  }
  return null;
}

/** After the question closes: the results for its type. */
export function HostResults({ question, closed, moderation }: { question: HostQuestion; closed: HostClosed; moderation?: Moderation }) {
  const say = useSay();
  const qtype = typeOf(question, closed);
  const correct = closed.correctIndexes ?? (closed.correctIndex >= 0 ? [closed.correctIndex] : []);
  const stats = closed.stats ?? {};
  const pick = pickOf(qtype);

  if (pick === "one" || pick === "many" || pick === "hot") {
    const counts = closed.counts ?? [];
    const most = Math.max(1, ...counts);
    const answered = stats.answered ?? counts.reduce((a, b) => a + b, 0);
    if (pick === "hot") {
      return (
        <>
          {stats.exactlyRight !== undefined && (
            <p className="gl-host-note">
              <span className="gl-pill">{say("{exactlyRight} of {answered} picked exactly the right words ({answered2}%)", { exactlyRight: stats.exactlyRight, answered, answered2: percent(stats.exactlyRight, answered) })}</span>
            </p>
          )}
          <HotTextPassage text={question.text} words={question.choices} picked={question.choices.map((_, i) => i).filter((i) => correct.includes(i))} />
        </>
      );
    }
    return (
      <>
        {qtype === "POLL" && <p className="gl-host-note"><span className="gl-pill">{say("Poll · no right answer · {answered} voted", { answered })}</span></p>}
        {qtype === "MULTI_SELECT" && stats.exactlyRight !== undefined && (
          <p className="gl-host-note">
            <span className="gl-pill">{say("{exactlyRight} of {answered} picked exactly the right answers ({answered2}%)", { exactlyRight: stats.exactlyRight, answered, answered2: percent(stats.exactlyRight, answered) })}</span>
          </p>
        )}
        <div className="gl-tiles gl-in" data-count={question.choices.length}>
          {question.choices.map((c, i) => (
            <GameTile key={i} index={i} text={c} picture={question.choiceImages?.[i]} count={counts[i] ?? 0} share={percent(counts[i] ?? 0, most)}
                      state={qtype === "POLL" ? undefined : correct.includes(i) ? "correct" : "dim"} />
          ))}
        </div>
      </>
    );
  }

  if (qtype === "TYPE_ANSWER") {
    const accepted = new Set((closed.key?.accept ?? []).map(normaliseTyped));
    const top = stats.top ?? [];
    const most = Math.max(1, ...top.map((t) => t.count));
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("Accepted: {key}", { key: keyText(qtype, closed.key, [], [], undefined, say) ?? "—" })}</div>
        <div>{say("{answered} answered", { answered: stats.answered ?? 0 })}</div>
        {top.length > 0 ? (
          <ol className="gl-bars" aria-label={say("Most common answers")}>
            {top.map((t, i) => {
              const ok = accepted.has(normaliseTyped(t.text));
              return (
                <li key={i} className={ok ? "ok" : ""}>
                  <span className="gl-bars-text">{t.text}{ok && <span className="gl-bars-mark"> ✓<span className="sr-only">{" "}{say("accepted")}</span></span>}</span>
                  <span className="gl-bars-bar" aria-hidden="true"><span style={{ width: percent(t.count, most) + "%" }} /></span>
                  <span className="gl-bars-count">{t.count}</span>
                </li>
              );
            })}
          </ol>
        ) : <div>{say("Nobody answered this one.")}</div>}
      </div>
    );
  }

  if (qtype === "SKILL_GAME") {
    const answered = stats.answered ?? 0;
    const solved = stats.solved ?? 0;
    const share = percent(solved, answered);
    const way = keyText(qtype, closed.key, [], [], undefined, say);
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{answered > 0 ? say("Solved by {solved} of {answered} who tried ({share}%)", { solved, answered, share }) : say("Nobody tried this one.")}</div>
        <div className="gl-share" aria-hidden="true"><span style={{ width: share + "%" }} /></div>
        {stats.averageTries != null && <div>{say("Tries on average: {n}", { n: stats.averageTries.toLocaleString(pageTag(), { maximumFractionDigits: 1 }) })}</div>}
        {way && <div>{say("One way to solve it: {way}", { way })}</div>}
      </div>
    );
  }

  if (qtype === "SLIDER") {
    return <SliderSpread question={question} closed={closed} />;
  }

  if (qtype === "PUZZLE") {
    const answered = stats.answered ?? 0;
    const right = stats.fullyRight ?? 0;
    const share = percent(right, answered);
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("{right} of {answered} got the whole order right ({share}%)", { right, answered, share })}</div>
        <div className="gl-share" aria-hidden="true"><span style={{ width: share + "%" }} /></div>
        <ol className="gl-order-key">
          {(closed.key?.order ?? []).map((item, i) => <li key={i}><MathText text={item} /></li>)}
        </ol>
      </div>
    );
  }

  if (qtype === "SCALE") {
    const counts = stats.counts ?? [];
    const min = question.scale?.min ?? 0;
    const most = Math.max(1, ...counts);
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">
          {stats.mean != null ? <>{say("Average {maximumFractionDigits}", { maximumFractionDigits: stats.mean.toLocaleString(pageTag(), { maximumFractionDigits: 1 }) })}</> : say("Nobody answered")}
          {stats.nps != null && <>{" "}{say("· Net Promoter Score {nps}", { nps: stats.nps })}</>}
        </div>
        <ol className="gl-bars" aria-label={say("Answers per point")}>
          {counts.map((c, i) => (
            <li key={i}>
              <span className="gl-bars-text">{min + i}</span>
              <span className="gl-bars-bar" aria-hidden="true"><span style={{ width: percent(c, most) + "%" }} /></span>
              <span className="gl-bars-count">{c}</span>
            </li>
          ))}
        </ol>
        {question.scale && <div className="gl-scale-ends"><span>{question.scale.min}: {question.scale.lowLabel}</span>
          <span>{question.scale.max}: {question.scale.highLabel}</span></div>}
      </div>
    );
  }

  if ((qtype === "PIN_ANSWER" || qtype === "DROP_PIN") && question.image) {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <PinResults image={question.image} areas={(closed.key as { areas?: PinArea[] } | undefined)?.areas ?? []}
                    points={stats.points ?? []} answered={stats.answered ?? 0}
                    inside={qtype === "PIN_ANSWER" ? stats.inside ?? 0 : undefined} />
      </div>
    );
  }

  if (qtype === "LABEL_DIAGRAM" && question.image) {
    const answered = stats.answered ?? 0;
    const right = stats.fullyRight ?? 0;
    const share = percent(right, answered);
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("{right} of {answered} labelled every spot right ({share}%)", { right, answered, share })}</div>
        <div className="gl-share" aria-hidden="true"><span style={{ width: share + "%" }} /></div>
        <DiagramResults image={question.image} labels={closed.key?.labels ?? []} placements={stats.placements} answered={answered} />
      </div>
    );
  }

  if (qtype === "WORD_CLOUD" || qtype === "OPEN_ENDED") {
    return <FreeTextResults qtype={qtype} closed={closed} moderation={moderation} />;
  }

  if (qtype === "FILL_BLANKS" || qtype === "DRAG_WORDS") {
    const answered = stats.answered ?? 0;
    const right = stats.fullyRight ?? 0;
    const share = percent(right, answered);
    const key = closed.key?.blanks ?? [];
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("{right} of {answered} filled every gap right ({share}%)", { right, answered, share })}</div>
        <div className="gl-share" aria-hidden="true"><span style={{ width: share + "%" }} /></div>
        {(stats.gaps ?? []).map((gap, g) => {
          const accepted = new Set((key[g] ?? []).map(normaliseTyped));
          const most = Math.max(1, ...gap.top.map((t) => t.count));
          return (
            <div key={g} className="stack" style={{ gap: 4 }}>
              <div><strong>{say("Gap {g}", { g: g + 1 })}</strong>: {(key[g] ?? []).join(" / ") || "—"}
                {gap.right != null && <>{" "}{say("· {right} of {answered} right", { right: gap.right, answered })}</>}</div>
              {gap.top.length > 0 && (
                <ol className="gl-bars" aria-label={say("Most common answers in gap {g}", { g: (g + 1) })}>
                  {gap.top.map((t, i) => {
                    const ok = accepted.has(normaliseTyped(t.text));
                    return (
                      <li key={i} className={ok ? "ok" : ""}>
                        <span className="gl-bars-text">{t.text}{ok && <span className="gl-bars-mark"> ✓<span className="sr-only">{" "}{say("accepted")}</span></span>}</span>
                        <span className="gl-bars-bar" aria-hidden="true"><span style={{ width: percent(t.count, most) + "%" }} /></span>
                        <span className="gl-bars-count">{t.count}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (qtype === "CATEGORISE") {
    const answered = stats.answered ?? 0;
    const right = stats.fullyRight ?? 0;
    const share = percent(right, answered);
    const cats = closed.key?.categories ?? [];
    const items = closed.key?.catItems ?? [];
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{say("{right} of {answered} sorted everything right ({share}%)", { right, answered, share })}</div>
        <div className="gl-share" aria-hidden="true"><span style={{ width: share + "%" }} /></div>
        <div className="gl-cat-results">
          {cats.map((cat, ci) => {
            const here = items.filter((it) => it.category === ci);
            return (
              <div key={ci} className="gl-cat-result">
                <div className="gl-cat-zone-label">{cat}</div>
                {here.map((it, j) => <span key={j} className="gl-cat-item"><MathText text={it.text} /></span>)}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
}

/**
 * Word cloud and open-ended results (W10): only the count until the teacher shows the answers; then the cloud (sized
 * by count, with a table for screen readers) or a wall of answers, each with Hide.
 */
function FreeTextResults({ qtype, closed, moderation }: { qtype: string; closed: HostClosed; moderation?: Moderation }) {
  const say = useSay();
  const stats = closed.stats ?? {};
  const answered = stats.answered ?? 0;
  if (closed.shown === false) {
    return (
      <div className="gl-card gl-host-panel gl-in">
        <div className="gl-host-panel-big">{answered === 1 ? say("1 answer in") : say("{n} answers in", { n: answered })}</div>
        <p style={{ margin: 0 }}>{say("The answers stay hidden until you show them. You can hide any answer afterwards.")}</p>
        {moderation && answered > 0 && <button type="button" className="gl-btn gl-btn-big" onClick={moderation.onShow}>{say("Show answers")}</button>}
      </div>
    );
  }
  if (qtype === "WORD_CLOUD") {
    const words = stats.words ?? [];
    const most = Math.max(1, ...words.map((w) => w.count));
    return (
      <div className="gl-card gl-host-panel gl-in">
        <ul className="gl-cloud" aria-hidden="true">
          {words.map((w) => <li key={w.text} style={{ "--w": w.count / most } as CSSProperties}>{w.text}</li>)}
        </ul>
        <table className="gl-cloud-table">
          <caption className="sr-only">{say("Every word and how many sent it")}</caption>
          <thead className="sr-only"><tr><th scope="col">{say("Word")}</th><th scope="col">{say("Count")}</th>{moderation && <th scope="col">{say("Hide")}</th>}</tr></thead>
          <tbody>
            {words.map((w) => (
              <tr key={w.text}>
                <td className="sr-only">{w.text}</td>
                <td className="sr-only">{w.count}</td>
                {moderation && <td><button type="button" className="gl-quiet gl-hide" onClick={() => moderation.onHide(w.text)}>{say("Hide “{text}”", { text: w.text })}</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
        {words.length === 0 && <div>{say("No answers to show.")}</div>}
      </div>
    );
  }
  const texts = stats.texts ?? [];
  return (
    <div className="gl-in stack">
      <ul className="gl-wall">
        {texts.map((t) => (
          <li key={t.id}>
            <span>{t.text}</span>
            {moderation && <button type="button" className="gl-quiet gl-hide" aria-label={say("Hide the answer: {text}", { text: t.text })}
                                   onClick={() => moderation.onHide(t.id)}>{say("Hide")}</button>}
          </li>
        ))}
      </ul>
      {texts.length === 0 && <div className="gl-card gl-host-panel">{say("No answers to show.")}</div>}
    </div>
  );
}

/** The slider's spread: the scale, the right band (answer ± tolerance), the players' lowest to highest, and the mean. */
function SliderSpread({ question, closed }: { question: HostQuestion; closed: HostClosed }) {
  const say = useSay();
  const s = question.slider;
  const stats = closed.stats ?? {};
  const key = closed.key ?? {};
  const step = s?.step ?? 1;
  const unit = key.unit ?? s?.unit ?? "";
  const f = (v: number) => formatNumber(v, step, unit);
  const answered = stats.answered ?? 0;
  const has = answered > 0 && stats.mean !== undefined && stats.min !== undefined && stats.max !== undefined;
  return (
    <div className="gl-card gl-host-panel gl-in">
      <div className="gl-host-panel-big">{say("The answer: {step}", { step: keyText("SLIDER", key, [], [], step, say) ?? "—" })}</div>
      {s && key.answer !== undefined && (
        <div className="gl-spread" aria-hidden="true">
          <span className="band" style={{
            left: position(key.answer - (key.tol ?? 0), s.min, s.max) + "%",
            width: Math.max(0.8, position(key.answer + (key.tol ?? 0), s.min, s.max) - position(key.answer - (key.tol ?? 0), s.min, s.max)) + "%",
          }} />
          {has && (
            <>
              <span className="range" style={{ left: position(stats.min!, s.min, s.max) + "%",
                width: Math.max(0.8, position(stats.max!, s.min, s.max) - position(stats.min!, s.min, s.max)) + "%" }} />
              <span className="mean" style={{ left: position(stats.mean!, s.min, s.max) + "%" }}><b>{say("Average")}</b></span>
            </>
          )}
          <span className="answer" style={{ left: position(key.answer, s.min, s.max) + "%" }}><b>{say("Answer")}</b></span>
        </div>
      )}
      {s && <div className="gl-scale-ends"><span>{f(s.min)}</span><span>{f(s.max)}</span></div>}
      <div className="gl-spread-facts">
        <span>{say("{answered} answered", { answered })}</span>
        {has && (
          <>
            <span>{say.parts("Average {n}", { n: <b>{formatNumber(stats.mean!, step / 10, unit)}</b> })}</span>
            <span>{say.parts("Lowest {n}", { n: <b>{f(stats.min!)}</b> })}</span>
            <span>{say.parts("Highest {n}", { n: <b>{f(stats.max!)}</b> })}</span>
          </>
        )}
      </div>
    </div>
  );
}

/** A content slide on the classroom screen: title and text large, no timer; Next moves on. */
export function HostSlide({ question, last, lastLabel = "Show podium", onNext, reactions = NO_REACTIONS }: {
  question: HostQuestion;
  last: boolean;
  /** The button's words on the last slide: "Show podium", or the game's own ending (finishLabel). */
  lastLabel?: string;
  onNext: () => void;
  /** How the class is reacting (part 2g), updated about every 300 ms. */
  reactions?: ReactionCounts;
}) {
  const say = useSay();
  return (
    <>
      <div className="gl-row">
        <span className="gl-pill">{say("Slide")}</span>
        <span className="gl-spacer" />
        <button type="button" className="gl-btn gl-btn-big" onClick={onNext}>{last ? say.known(lastLabel) : say("Next")}</button>
      </div>
      <article className="gl-card gl-slide gl-in">
        <h1 className="gl-slide-title"><MathText text={question.title ?? ""} /></h1>
        {question.text && <p className="gl-slide-text"><MathText text={question.text} /></p>}
        <SlideMedia picture={question.image} video={question.video} title={question.title ?? say("Slide")} />
        <QuestionSound audio={question.audio} />
      </article>
      <ReactionWall reactions={reactions} />
    </>
  );
}
