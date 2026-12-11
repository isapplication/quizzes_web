"use client";

import { DragWordsFields } from "@/components/DragWords";
import { HotTextFields } from "@/components/HotText";
import { useId, useState } from "react";
import { AnswerShape, shapeName, shapeNumber } from "@/components/AnswerShape";
import { MathTools } from "@/components/MathText";
import { GraphPaper } from "@/components/GraphPaper";
import { PictureField } from "@/components/PictureField";
import { AudioField } from "@/components/AudioField";
import { StandardField } from "@/components/StandardField";
import { POINTS, TIMES } from "@/lib/content";
import { AreaEditor } from "@/components/ImageQuestion";
import { LabelSpotEditor } from "@/components/LabelDiagram";
import { clock, type MediaRef, PASSAGE, type Passage, parseTime, type SlideVideo } from "@/lib/media";
import {
  type EditorPayload, type EditorQuestion, fitBlanks, gapCount, LIMITS, needsAgeConfirm, offersSolution, QTYPES, QTYPE_HINT, QTYPE_LABEL,
  type QType, scored,
} from "@/lib/questionTypes";


/**
 * The question being edited in the quiz editor: its type, its text, and the fields its type needs (wave1b-contract.md):
 * answers with one or several marked right, accepted texts, the slider's scale, the puzzle's items in the right order,
 * or a slide's title and text. The checks that stop publishing are in lib/questionTypes.ts {@code missing}.
 */
export function QuestionForm({ index, q, total, problem, grade, subject, types, pictures = true, previousVideo, previousPassage, onChange, onType, onMove, onCopy, onRemove }: {
  index: number;
  q: EditorQuestion;
  total: number;
  problem: string | null;
  /** The quiz's grade, for the standard suggestions; the standard field shows only when it is given (the editor). */
  grade?: number;
  onChange: (patch: Partial<EditorQuestion>) => void;
  onType: (type: QType) => void;
  onMove: (by: number) => void;
  onCopy: () => void;
  onRemove: () => void;
  /** The quiz's subject: standard suggestions, and Math and Science questions can have a worked solution (W51). */
  subject?: string;
  /** The types offered in the type picker; every type when not given. */
  types?: QType[];
  /** Picture fields (2f); off where the pictures are not saved (AI Studio's review, whose publish carries none). */
  pictures?: boolean;
  /** The question before this one's video (gap 10), for "Carry on the video"; undefined where there is no question before. */
  previousVideo?: SlideVideo | null;
  /** The question before this one's passage (gap 11), for "Carry on this passage"; undefined where there is none before. */
  previousPassage?: Passage | null;
}) {
  const id = useId();
  const slide = q.type === "SLIDE";
  const gapped = q.type === "FILL_BLANKS" || q.type === "DRAG_WORDS";
  const hot = q.type === "HOT_TEXT";
  const max = slide ? LIMITS.slideText : gapped || hot ? LIMITS.blanksText : LIMITS.question;
  const setPayload = (patch: EditorPayload) => onChange({ payload: { ...q.payload, ...patch } });

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ margin: 0 }}>{slide ? "Slide" : "Question"} {index + 1} · {QTYPE_LABEL[q.type]}</h2>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn-light" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move up">↑</button>
          <button type="button" className="btn btn-light" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move down">↓</button>
          <button type="button" className="btn btn-light" onClick={onCopy}>Duplicate</button>
          <button type="button" className="btn btn-light" onClick={onRemove}>Delete</button>
        </div>
      </div>
      {problem && <p className="hint hint-danger" style={{ margin: 0 }} id={id + "-problem"}>{problem}</p>}

      <div className="field">
        <label htmlFor={id + "-type"}>Question type</label>
        <select id={id + "-type"} value={q.type} aria-describedby={id + "-type-hint"} onChange={(e) => {
          const t = e.target.value as QType;
          // New gaps run N18: a teacher confirms the age group before these free-text types go to a young class.
          if (needsAgeConfirm(t, grade)
              && !window.confirm("Brainstorm, Word cloud and Open-ended collect typed text from students. "
                + "This class is " + (grade === 0 ? "Kindergarten" : "Grade " + grade) + " — use this type for them?")) {
            e.target.value = q.type;
            return;
          }
          onType(t);
        }}>
          {(types ?? QTYPES).map((t) => <option key={t} value={t}>{QTYPE_LABEL[t]}</option>)}
        </select>
        <p className="hint" id={id + "-type-hint"}>{QTYPE_HINT[q.type]} Changing the type keeps the text{q.choices.length ? " and, between choice types, the answers" : ""}.</p>
      </div>

      {slide && (
        <div className="field">
          <label htmlFor={id + "-title"}>Slide title</label>
          <input id={id + "-title"} type="text" maxLength={LIMITS.slideTitle} value={q.payload.title ?? ""}
                 onChange={(e) => setPayload({ title: e.target.value })} placeholder="For example: How plants make food" />
          <p className="hint">{(q.payload.title ?? "").length} / {LIMITS.slideTitle}</p>
        </div>
      )}
      <div className="field">
        <label htmlFor={id + "-text"}>{slide ? "Text (optional)" : "Question"}</label>
        <textarea id={id + "-text"} rows={slide ? 4 : 2} maxLength={max} value={q.text} onChange={(e) => onChange({ text: e.target.value })}
                  aria-describedby={gapped || hot ? id + "-blanks-hint" : undefined}
                  placeholder={slide ? "What the class reads on the big screen" : q.type === "FILL_BLANKS" ? "Plants make food by ___ and give off ___."
                    : q.type === "DRAG_WORDS" ? "Plants drink through their ___ and make food in their ___."
                    : q.type === "HOT_TEXT" ? "The *cat* sat on the *mat* while the *dog* barked." : "Type your question"} />
        {gapped && (
          <p className="hint" id={id + "-blanks-hint"} style={{ margin: 0 }}>
            Type three underscores (___) where each gap goes, up to {LIMITS.maxBlanks} gaps.
          </p>
        )}
        {hot && (
          <p className="hint" id={id + "-blanks-hint"} style={{ margin: 0 }}>
            Wrap each hot word in one asterisk (*word*), {LIMITS.minChoices} to {LIMITS.maxChoices} of them.
          </p>
        )}
        <MathTools fieldId={id + "-text"} value={q.text} onChange={(text) => onChange({ text })}
                   label={slide ? "the slide text" : "the question"} />
        <p className="hint">{q.text.length} / {max}</p>
      </div>

      {pictures && (
        <div className="field">
          <span className="field-label" id={id + "-picture"}>Picture (optional)</span>
          <PictureField label={slide ? "the slide" : "the question"} value={q.image} onChange={(image) => onChange({ image })} />
          {(q.type === "PIN_ANSWER" || q.type === "DROP_PIN") && !q.image && <GraphPaper onPicture={(image) => onChange({ image })} />}
        </div>
      )}
      <VideoFields video={q.payload.video ?? null} onChange={(video) => setPayload({ video })} previousVideo={previousVideo}
                   label={slide ? "the slide" : "this question"} />
      <div className="field">
        <span className="field-label">Sound (optional)</span>
        <AudioField value={q.payload.audio ?? null} onChange={(audio) => setPayload({ audio })} />
      </div>
      <PassageFields passage={q.payload.passage ?? null} onChange={(passage) => setPayload({ passage })} previousPassage={previousPassage} />
      {!slide && (
        <label className="row">
          <input type="checkbox" checked={q.payload.recordingRequired === true}
                 onChange={(e) => setPayload({ recordingRequired: e.target.checked ? true : undefined })} />
          Students must add a recording to this question (a sound, a video, a photo or a drawing)
        </label>
      )}

      {(q.type === "QUIZ" || q.type === "TRUE_FALSE" || q.type === "MULTI_SELECT" || q.type === "POLL") && (
        <ChoiceFields q={q} onChange={onChange} pictures={pictures} />
      )}
      {q.type === "TYPE_ANSWER" && <AcceptFields accept={q.payload.accept ?? [""]} onChange={(accept) => setPayload({ accept })} />}
      {q.type === "FILL_BLANKS" && (
        <BlanksFields blanks={fitBlanks(q.payload.blanks ?? [], Math.min(gapCount(q.text), LIMITS.maxBlanks))}
                      onChange={(blanks) => setPayload({ blanks })} />
      )}
      {q.type === "DRAG_WORDS" && (
        <DragWordsFields blanks={fitBlanks(q.payload.blanks ?? [], Math.min(gapCount(q.text), LIMITS.maxBlanks))}
                         extras={q.payload.extras ?? []} onChange={setPayload} />
      )}
      {q.type === "HOT_TEXT" && (
        <HotTextFields text={q.text} correctIndexes={q.correctIndexes} onChange={(correctIndexes) => onChange({ correctIndexes })} />
      )}
      {q.type === "SLIDER" && <SliderFields payload={q.payload} onChange={setPayload} />}
      {q.type === "PUZZLE" && <PuzzleFields items={q.choices} onChange={(choices) => onChange({ choices })} />}
      {q.type === "CATEGORISE" && <CategoriseFields payload={q.payload} onChange={setPayload} />}
      {q.type === "SCALE" && <ScaleFields payload={q.payload} onChange={setPayload} />}
      {q.type === "BRAINSTORM" && (
        <fieldset className="type-edits">
          <legend>Brainstorm rounds</legend>
          <div className="form-grid">
            <div className="field">
              <label htmlFor={id + "-ideas"}>Ideas round</label>
              <select id={id + "-ideas"} value={q.payload.ideaSeconds ?? 120} onChange={(e) => setPayload({ ideaSeconds: Number(e.target.value) })}>
                {[30, 60, 90, 120, 180, 240].map((s) => <option key={s} value={s}>{s < 60 ? s + " seconds" : s / 60 + (s === 60 ? " minute" : " minutes")}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor={id + "-votes"}>Votes round</label>
              <select id={id + "-votes"} value={q.payload.voteSeconds ?? 30} onChange={(e) => setPayload({ voteSeconds: Number(e.target.value) })}>
                {[15, 30, 45, 60, 90, 120].map((s) => <option key={s} value={s}>{s} seconds</option>)}
              </select>
            </div>
          </div>
          <p className="hint" style={{ margin: 0 }}>
            Players send up to 3 ideas, then vote for up to 3 of the others&apos;. You can hide or merge ideas, and end either
            round early. In an assignment, students only send ideas.
          </p>
        </fieldset>
      )}
      {(q.type === "PIN_ANSWER" || q.type === "DROP_PIN" || q.type === "LABEL_DIAGRAM" || q.type === "QUIZ" || q.type === "TYPE_ANSWER") && (
        <ImageFields type={q.type} payload={q.payload} picture={q.image ?? null} onChange={setPayload} />
      )}
      {(q.type === "WORD_CLOUD" || q.type === "OPEN_ENDED") && (
        <p className="hint" style={{ margin: 0 }}>
          Players type {q.type === "WORD_CLOUD" ? `one word or short phrase (up to ${LIMITS.cloudWord} characters)` : `up to ${LIMITS.openText} characters`}.
          Rude words are refused, and nothing shows on the classroom screen until you choose Show answers; you can hide any answer.
        </p>
      )}

      {!slide && (
        <div className="form-grid">
          <div className="field">
            <label htmlFor={id + "-time"}>Time limit</label>
            <select id={id + "-time"} value={q.timeLimitSeconds} onChange={(e) => onChange({ timeLimitSeconds: Number(e.target.value) })}>
              {TIMES.map((t) => <option key={t} value={t}>{t} seconds</option>)}
            </select>
          </div>
          {scored(q.type) ? (
            <div className="field">
              <label htmlFor={id + "-points"}>Points</label>
              <select id={id + "-points"} value={q.points} onChange={(e) => onChange({ points: Number(e.target.value) })}>
                {POINTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          ) : (
            <p className="hint" style={{ alignSelf: "end" }}>
              {q.type === "POLL" ? "A poll" : "This question"} gives no points and isn&apos;t counted as right or wrong.
            </p>
          )}
        </div>
      )}
      {slide && <p className="hint" style={{ margin: 0 }}>A slide has no timer and no points: in a live game you click Next when the class has read it.</p>}
      {!slide && grade != null && (
        <StandardField value={q.standard} grade={grade} subject={subject ?? ""} onChange={(standard) => onChange({ standard })} />
      )}
      {!slide && (
        <div className="field">
          <label htmlFor={id + "-explain"}>Explanation (optional)</label>
          <textarea id={id + "-explain"} rows={2} maxLength={LIMITS.explanation} value={q.explanation ?? ""}
                    onChange={(e) => onChange({ explanation: e.target.value || null })}
                    placeholder={q.type === "POLL" ? "Shown after the vote" : "Shown after the question: why the answer is right"} />
        </div>
      )}
      {offersSolution(q, subject) && (
        <div className="field">
          <label htmlFor={id + "-solution"}>Worked solution (optional)</label>
          <textarea id={id + "-solution"} rows={4} maxLength={LIMITS.solution} value={q.solution ?? ""}
                    aria-describedby={id + "-solution-hint"}
                    onChange={(e) => onChange({ solution: e.target.value || null })}
                    placeholder={"One step per line, ending with the answer"} />
          <p className="hint" id={id + "-solution-hint"}>
            Students see the steps only after they answer. {(q.solution ?? "").length} / {LIMITS.solution}
          </p>
        </div>
      )}
    </>
  );
}

/** Answers for quiz, true/false, multi-select and poll: 2 to 6, each with its shape; radios, checkboxes or no mark. */
function ChoiceFields({ q, onChange, pictures: withPictures }: {
  q: EditorQuestion;
  onChange: (patch: Partial<EditorQuestion>) => void;
  pictures: boolean;
}) {
  const id = useId();
  const one = q.type === "QUIZ" || q.type === "TRUE_FALSE";
  const many = q.type === "MULTI_SELECT";
  const editable = q.type !== "TRUE_FALSE";
  // One set of maths buttons for the whole fieldset, writing into the answer the teacher last had the cursor in.
  const [active, setActive] = useState(0);
  const chosen = Math.min(active, q.choices.length - 1);
  const legend = one ? "Answers: mark the correct one" : many ? "Answers: tick every correct one (not all of them)" : "Answers: a poll has no correct answer";

  const pictures = q.choices.map((_, k) => q.choiceImages?.[k] ?? null);

  function setChoice(i: number, text: string) {
    onChange({ choices: q.choices.map((c, k) => (k === i ? text : c)) });
  }

  function setPicture(i: number, picture: MediaRef | null) {
    onChange({ choiceImages: pictures.map((p, k) => (k === i ? picture : p)) });
  }

  function removeChoice(i: number) {
    onChange({
      choices: q.choices.filter((_, k) => k !== i),
      choiceImages: pictures.filter((_, k) => k !== i),
      correctIndexes: q.correctIndexes.filter((c) => c !== i).map((c) => (c > i ? c - 1 : c)),
    });
  }

  function mark(i: number, on: boolean) {
    if (one) onChange({ correctIndexes: [i] });
    else onChange({ correctIndexes: on ? [...q.correctIndexes, i].sort((a, b) => a - b) : q.correctIndexes.filter((c) => c !== i) });
  }

  return (
    <fieldset className="answer-edits">
      <legend>{legend}</legend>
      {q.choices.map((c, i) => {
        const n = shapeNumber(i);
        const right = q.correctIndexes.includes(i);
        const name = "Answer " + (i + 1) + " (" + shapeName(i) + ")";
        return (
          <div key={i} className={"answer-edit" + (right ? " correct" : "")} style={{ background: `var(--a${n})`, color: `var(--a${n}-text)` }}>
            <AnswerShape index={i} size={22} color="currentColor" />
            {editable ? (
              <input type="text" id={id + "-choice-" + i} aria-label={name} maxLength={LIMITS.answer} value={c}
                     onChange={(e) => setChoice(i, e.target.value)} onFocus={() => setActive(i)}
                     placeholder={pictures[i] ? "Text (optional)" : "Answer " + (i + 1) + (i >= 2 ? " (optional)" : "")} />
            ) : (
              <span className="answer-edit-fixed">{c}</span>
            )}
            {(one || many) && (
              <label className="answer-edit-correct">
                <input type={one ? "radio" : "checkbox"} name={one ? id + "-correct" : undefined} checked={right}
                       onChange={(e) => mark(i, e.target.checked)} aria-label={(one ? "Correct answer: " : "Correct: ") + (c.trim() || name)} />
                <span aria-hidden="true">Correct</span>
              </label>
            )}
            {editable && q.choices.length > LIMITS.minChoices && (
              <button type="button" className="answer-edit-remove" aria-label={"Remove answer " + (i + 1)} onClick={() => removeChoice(i)}>×</button>
            )}
            {editable && withPictures && (
              <div className="answer-edit-picture">
                <PictureField compact label={"answer " + (i + 1)} value={pictures[i]} onChange={(p) => setPicture(i, p)} />
              </div>
            )}
          </div>
        );
      })}
      {editable && (
        <MathTools fieldId={id + "-choice-" + chosen} value={q.choices[chosen] ?? ""}
                   onChange={(text) => setChoice(chosen, text)} label={"answer " + (chosen + 1)} />
      )}
      {editable && q.choices.length < LIMITS.maxChoices && (
        <button type="button" className="btn btn-light" onClick={() => onChange({ choices: [...q.choices, ""], choiceImages: [...pictures, null] })}>
          + Add an answer <span className="muted">({q.choices.length} of {LIMITS.maxChoices})</span>
        </button>
      )}
    </fieldset>
  );
}

/**
 * A slide's video (wave2-plan.md part 2g): paste a YouTube link, and say where the clip starts and stops. Only the video's
 * id and the two times are kept; it plays on the classroom screen (and on a student's device in an assignment), through
 * youtube-nocookie.com, never by itself.
 */
function VideoFields({ video, onChange, previousVideo, label }: {
  video: SlideVideo | null; onChange: (video: SlideVideo | null) => void;
  previousVideo?: SlideVideo | null; label: string;
}) {
  const id = useId();
  const link = video?.url ?? (video?.id ? "https://youtu.be/" + video.id : "");
  const [start, setStart] = useState(video?.start ? clock(video.start) : "");
  const [end, setEnd] = useState(video?.end ? clock(video.end) : "");
  // A blank start box sends no start, so a time in the pasted link (…?t=90) is used; with neither, the clip starts at 0:00.
  const times = (s: string, e: string) => ({ start: parseTime(s), end: parseTime(e) });
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>Video to watch first (optional)</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        A YouTube clip, played on the big screen before {label} (up to 10 minutes). It never plays by itself: you press
        play. Only YouTube links work.
      </p>
      {!video && previousVideo && (previousVideo.id || previousVideo.url) && (
        <button type="button" className="btn btn-light" onClick={() => {
          // The question before may not have been saved yet, so its video can still carry only a pasted "url", not
          // the resolved "id"; either works here, it just becomes "id" once the server saves it.
          const next: SlideVideo = previousVideo.id ? { id: previousVideo.id, start: previousVideo.end ?? 0, end: null }
            : { url: previousVideo.url, start: previousVideo.end ?? 0, end: null };
          setStart(clock(next.start)); setEnd("");
          onChange(next);
        }}>
          Carry on the video (from {clock(previousVideo.end ?? 0)})
        </button>
      )}
      <div className="field">
        <label htmlFor={id + "-link"}>YouTube link</label>
        <input id={id + "-link"} type="url" inputMode="url" value={link} placeholder="https://www.youtube.com/watch?v=…"
               onChange={(e) => onChange(e.target.value.trim() ? { url: e.target.value, ...times(start, end) } : null)} />
      </div>
      {video && (
        <div className="form-grid">
          <div className="field">
            <label htmlFor={id + "-start"}>Starts at</label>
            <input id={id + "-start"} type="text" inputMode="numeric" value={start} placeholder="0:00" aria-describedby={id + "-time-hint"}
                   onChange={(e) => { setStart(e.target.value); onChange({ ...video, start: parseTime(e.target.value) }); }} />
          </div>
          <div className="field">
            <label htmlFor={id + "-end"}>Ends at</label>
            <input id={id + "-end"} type="text" inputMode="numeric" value={end} placeholder="1:30" aria-describedby={id + "-time-hint"}
                   onChange={(e) => { setEnd(e.target.value); onChange({ ...video, end: parseTime(e.target.value) }); }} />
          </div>
          <p className="hint" id={id + "-time-hint"} style={{ gridColumn: "1 / -1", margin: 0 }}>Minutes and seconds, like 1:05, or seconds, like 65.</p>
        </div>
      )}
    </fieldset>
  );
}

/**
 * Gap 11: a passage of text shown beside the question (or above it, collapsible, on a phone), the whole time it is
 * open. "Carry on this passage" copies the question before's title and text, for a run of questions sharing one.
 */
function PassageFields({ passage, onChange, previousPassage }: {
  passage: Passage | null; onChange: (passage: Passage | null) => void; previousPassage?: Passage | null;
}) {
  const id = useId();
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>Reading passage (optional)</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        A passage of text shown beside the question, so a class or student can read it while answering.
      </p>
      {!passage && previousPassage && (previousPassage.title || previousPassage.text) && (
        <button type="button" className="btn btn-light" onClick={() => onChange(previousPassage)}>
          Carry on this passage
        </button>
      )}
      <div className="field">
        <label htmlFor={id + "-title"}>Title (optional)</label>
        <input id={id + "-title"} type="text" maxLength={PASSAGE.maxTitle} value={passage?.title ?? ""}
               onChange={(e) => onChange({ title: e.target.value, text: passage?.text ?? "" })} />
      </div>
      <div className="field">
        <label htmlFor={id + "-text"}>Text</label>
        <textarea id={id + "-text"} rows={6} maxLength={PASSAGE.maxText} value={passage?.text ?? ""}
                   onChange={(e) => { const text = e.target.value; onChange(text || passage?.title ? { title: passage?.title ?? "", text } : null); }} />
        <p className="hint">{(passage?.text ?? "").length} / {PASSAGE.maxText}</p>
      </div>
    </fieldset>
  );
}

/** Type answer: 1 to 10 accepted texts, each up to 20 characters. */
function AcceptFields({ accept, onChange }: { accept: string[]; onChange: (accept: string[]) => void }) {
  const id = useId();
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>Accepted answers</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        Up to {LIMITS.maxAccept}, each up to {LIMITS.accept} characters. Capital letters, extra spaces and end punctuation don&apos;t matter.
      </p>
      <ul className="edit-rows">
        {accept.map((a, i) => (
          <li key={i}>
            <input type="text" maxLength={LIMITS.accept} value={a} aria-label={"Accepted answer " + (i + 1)}
                   placeholder={i === 0 ? "The answer" : "Another way to write it"} onChange={(e) => onChange(accept.map((x, k) => (k === i ? e.target.value : x)))} />
            <span className="hint edit-count" aria-hidden="true">{a.length}/{LIMITS.accept}</span>
            {accept.length > 1 && (
              <button type="button" className="btn btn-light edit-icon" aria-label={"Remove accepted answer " + (i + 1)}
                      onClick={() => onChange(accept.filter((_, k) => k !== i))}>×</button>
            )}
          </li>
        ))}
      </ul>
      {accept.length < LIMITS.maxAccept && (
        <button type="button" className="btn btn-light" onClick={() => onChange([...accept, ""])}>+ Add another accepted answer</button>
      )}
    </fieldset>
  );
}

/** Fill in the blanks: for each gap in the sentence, 1 to 5 accepted answers, each up to 30 characters. */
function BlanksFields({ blanks, onChange }: { blanks: string[][]; onChange: (blanks: string[][]) => void }) {
  const id = useId();
  const setGap = (i: number, gap: string[]) => onChange(blanks.map((g, k) => (k === i ? gap : g)));
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>Accepted answers for each gap</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        {blanks.length === 0
          ? "Add a gap to the sentence first: type ___ where the missing word goes."
          : `Up to ${LIMITS.blankAccepted} per gap, each up to ${LIMITS.blank} characters. Capital letters, extra spaces and end punctuation don't matter.`}
      </p>
      {blanks.map((gap, i) => (
        <div key={i} className="field">
          <span className="field-label">Gap {i + 1}</span>
          <ul className="edit-rows">
            {gap.map((a, j) => (
              <li key={j}>
                <input type="text" maxLength={LIMITS.blank} value={a} aria-label={`Gap ${i + 1}, accepted answer ${j + 1}`}
                       placeholder={j === 0 ? "The answer" : "Another way to write it"}
                       onChange={(e) => setGap(i, gap.map((x, k) => (k === j ? e.target.value : x)))} />
                <span className="hint edit-count" aria-hidden="true">{a.length}/{LIMITS.blank}</span>
                {gap.length > 1 && (
                  <button type="button" className="btn btn-light edit-icon" aria-label={`Remove gap ${i + 1} answer ${j + 1}`}
                          onClick={() => setGap(i, gap.filter((_, k) => k !== j))}>×</button>
                )}
              </li>
            ))}
          </ul>
          {gap.length < LIMITS.blankAccepted && (
            <button type="button" className="btn btn-light" onClick={() => setGap(i, [...gap, ""])}>+ Another answer for gap {i + 1}</button>
          )}
        </div>
      ))}
    </fieldset>
  );
}

/** A number box that lets a teacher type "-" or "0." on the way to a number; it reports null until it is one. */
function NumberField({ label, value, onChange, hint }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; hint?: string }) {
  const id = useId();
  const [text, setText] = useState(value === null || value === undefined ? "" : String(value));
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" inputMode="decimal" value={text} aria-describedby={hint ? id + "-hint" : undefined}
             onChange={(e) => {
               const t = e.target.value.replace(",", ".");
               setText(t);
               const n = t.trim() === "" ? NaN : Number(t);
               onChange(Number.isFinite(n) ? n : null);
             }} />
      {hint && <p className="hint" id={id + "-hint"}>{hint}</p>}
    </div>
  );
}

/** Slider: the scale (lowest, highest, step), the right answer with its tolerance, and an optional unit. */
function SliderFields({ payload, onChange }: { payload: EditorPayload; onChange: (patch: EditorPayload) => void }) {
  const id = useId();
  const { min, max, step, unit = "" } = payload;
  const ready = min != null && max != null && step != null && step > 0 && max > min;
  return (
    <fieldset className="type-edits">
      <legend>Slider</legend>
      <div className="form-grid slider-grid">
        <NumberField label="Lowest value" value={payload.min} onChange={(v) => onChange({ min: v })} />
        <NumberField label="Highest value" value={payload.max} onChange={(v) => onChange({ max: v })} />
        <NumberField label="Step" value={payload.step} onChange={(v) => onChange({ step: v })} hint="At most 1,000 steps." />
        <NumberField label="Right answer" value={payload.answer} onChange={(v) => onChange({ answer: v })} hint="On a step." />
        <NumberField label="Tolerance (±)" value={payload.tol} onChange={(v) => onChange({ tol: v })}
                     hint="Full points this close. 0 means exact." />
        <div className="field">
          <label htmlFor={id + "-unit"}>Unit (optional)</label>
          <input id={id + "-unit"} type="text" maxLength={LIMITS.unit} value={unit} placeholder="e.g. cm, °C, years"
                 onChange={(e) => onChange({ unit: e.target.value })} />
        </div>
      </div>
      {ready && (
        <p className="hint" aria-live="polite">
          Players slide from {min} to {max}{unit ? " " + unit : ""} in steps of {step}. Answers further off earn fewer points,
          down to none at half the range away.
        </p>
      )}
    </fieldset>
  );
}

/**
 * Wave 2h on 2f's pictures (wave2-contract.md section 5.2): a pin question is answered on the question's own picture,
 * added with the picture field above (upload, preview, description); typed addresses are not used. Pin answer: the
 * right areas, drawn on that picture in its own proportions. Quiz and type answer: the picture may uncover bit by bit (W30).
 */
function ImageFields({ type, payload, picture, onChange }: {
  type: string;
  payload: EditorPayload;
  picture: MediaRef | null;
  onChange: (patch: EditorPayload) => void;
}) {
  const needs = type === "PIN_ANSWER" || type === "DROP_PIN" || type === "LABEL_DIAGRAM";
  // The picture's signed address and size come back from the upload (and from the editor API).
  const shown = picture && picture.url ? { url: picture.url, alt: picture.alt, width: picture.width, height: picture.height } : null;
  if (!needs && !shown) return null;
  return (
    <fieldset className="type-edits">
      <legend>{type === "LABEL_DIAGRAM" ? "Spots and labels" : needs ? "Where players answer" : "Picture reveal"}</legend>
      {needs && !shown && (
        <p className="hint" style={{ margin: 0 }}>
          Add a picture above: players {type === "PIN_ANSWER" ? "tap the right place on it" : type === "LABEL_DIAGRAM" ? "put labels on its numbered spots" : "drop a pin on it"}.
        </p>
      )}
      {shown && type === "PIN_ANSWER" && (
        <AreaEditor image={shown} areas={payload.areas ?? []} onChange={(areas) => onChange({ areas })} />
      )}
      {shown && type === "LABEL_DIAGRAM" && (
        <LabelSpotEditor image={shown} labels={payload.labels ?? []} onChange={(labels) => onChange({ labels })} />
      )}
      {shown && type === "DROP_PIN" && (
        <p className="hint" style={{ margin: 0 }}>Players drop a pin anywhere on the picture; you see every pin after the question closes.</p>
      )}
      {shown && (type === "QUIZ" || type === "TYPE_ANSWER") && (
        <label className="check">
          <input type="checkbox" checked={payload.reveal === true} onChange={(e) => onChange({ reveal: e.target.checked })} />
          <span>Uncover the picture bit by bit <span className="muted">(five steps over the time limit)</span></span>
        </label>
      )}
    </fieldset>
  );
}

/** Scale (W14): from 0 or 1 up to 10, with a short label at each end. 0–10 also shows a Net Promoter Score. */
function ScaleFields({ payload, onChange }: { payload: EditorPayload; onChange: (patch: EditorPayload) => void }) {
  const id = useId();
  const min = payload.min ?? 1;
  const max = payload.max ?? 5;
  return (
    <fieldset className="type-edits">
      <legend>Scale</legend>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={id + "-min"}>From</label>
          <select id={id + "-min"} value={min} onChange={(e) => onChange({ min: Number(e.target.value) })}>
            {[0, 1].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id + "-max"}>To</label>
          <select id={id + "-max"} value={max} onChange={(e) => onChange({ max: Number(e.target.value) })}>
            {Array.from({ length: LIMITS.scaleMax - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id + "-low"}>Label at {min}</label>
          <input id={id + "-low"} type="text" maxLength={LIMITS.scaleLabel} value={payload.lowLabel ?? ""}
                 placeholder="e.g. Not at all" onChange={(e) => onChange({ lowLabel: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={id + "-high"}>Label at {max}</label>
          <input id={id + "-high"} type="text" maxLength={LIMITS.scaleLabel} value={payload.highLabel ?? ""}
                 placeholder="e.g. Very sure" onChange={(e) => onChange({ highLabel: e.target.value })} />
        </div>
      </div>
      {min === 0 && max === 10 && <p className="hint">A 0 to 10 scale also shows the Net Promoter Score.</p>}
    </fieldset>
  );
}

/** Puzzle: 3 to 6 items, written in the right order; each moves up or down. Players see them shuffled. */
function PuzzleFields({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const id = useId();
  const [said, setSaid] = useState("");
  function move(i: number, to: number) {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    [next[i], next[to]] = [next[to], next[i]];
    onChange(next);
    setSaid((items[i].trim() || "Item " + (i + 1)) + " moved to place " + (to + 1) + " of " + items.length + ".");
  }
  return (
    <fieldset className="type-edits" aria-describedby={id + "-hint"}>
      <legend>Items in the right order</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>
        {LIMITS.minItems} to {LIMITS.maxItems} items, each up to {LIMITS.item} characters. Players see them shuffled.
      </p>
      <ol className="edit-rows numbered">
        {items.map((it, i) => (
          <li key={i}>
            <span className="edit-place" aria-hidden="true">{i + 1}</span>
            <input type="text" maxLength={LIMITS.item} value={it} aria-label={"Item " + (i + 1)}
                   placeholder={i === 0 ? "First" : i === items.length - 1 ? "Last" : "Next"}
                   onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />
            <button type="button" className="btn btn-light edit-icon" disabled={i === 0} onClick={() => move(i, i - 1)}>
              <span aria-hidden="true">↑</span><span className="sr-only">Move item {i + 1} up</span>
            </button>
            <button type="button" className="btn btn-light edit-icon" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
              <span aria-hidden="true">↓</span><span className="sr-only">Move item {i + 1} down</span>
            </button>
            {items.length > LIMITS.minItems && (
              <button type="button" className="btn btn-light edit-icon" aria-label={"Remove item " + (i + 1)}
                      onClick={() => onChange(items.filter((_, k) => k !== i))}>×</button>
            )}
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">{said}</p>
      {items.length < LIMITS.maxItems && (
        <button type="button" className="btn btn-light" onClick={() => onChange([...items, ""])}>+ Add an item</button>
      )}
    </fieldset>
  );
}

/** Categorise: 2 to 8 category labels and 2 to 16 items, each assigned to a category. */
function CategoriseFields({ payload, onChange }: { payload: EditorPayload; onChange: (patch: EditorPayload) => void }) {
  const id = useId();
  const categories = payload.categories ?? ["", ""];
  const catItems = payload.catItems ?? [{ text: "", category: 0 }, { text: "", category: 0 }];

  function setCat(i: number, text: string) {
    onChange({ categories: categories.map((c, k) => (k === i ? text : c)) });
  }
  function removeCat(i: number) {
    const next = categories.filter((_, k) => k !== i);
    onChange({
      categories: next,
      catItems: catItems.map((it) => ({ ...it, category: it.category === i ? 0 : it.category > i ? it.category - 1 : it.category })),
    });
  }
  function setItem(i: number, text: string) {
    onChange({ catItems: catItems.map((it, k) => (k === i ? { ...it, text } : it)) });
  }
  function setItemCat(i: number, cat: number) {
    onChange({ catItems: catItems.map((it, k) => (k === i ? { ...it, category: cat } : it)) });
  }
  function removeItem(i: number) {
    onChange({ catItems: catItems.filter((_, k) => k !== i) });
  }

  return (
    <>
      <fieldset className="type-edits" aria-describedby={id + "-cat-hint"}>
        <legend>Categories</legend>
        <p className="hint" id={id + "-cat-hint"} style={{ marginTop: 0 }}>
          {LIMITS.minCategories} to {LIMITS.maxCategories} categories, each up to {LIMITS.categoryLabel} characters.
        </p>
        <ul className="edit-rows">
          {categories.map((c, i) => (
            <li key={i}>
              <input type="text" maxLength={LIMITS.categoryLabel} value={c} aria-label={"Category " + (i + 1)}
                     placeholder={"Category " + (i + 1)} onChange={(e) => setCat(i, e.target.value)} />
              {categories.length > LIMITS.minCategories && (
                <button type="button" className="btn btn-light edit-icon" aria-label={"Remove category " + (i + 1)}
                        onClick={() => removeCat(i)}>×</button>
              )}
            </li>
          ))}
        </ul>
        {categories.length < LIMITS.maxCategories && (
          <button type="button" className="btn btn-light" onClick={() => onChange({ categories: [...categories, ""] })}>
            + Add a category
          </button>
        )}
      </fieldset>
      <fieldset className="type-edits" aria-describedby={id + "-item-hint"}>
        <legend>Items to sort</legend>
        <p className="hint" id={id + "-item-hint"} style={{ marginTop: 0 }}>
          {LIMITS.minCatItems} to {LIMITS.maxCatItems} items, each up to {LIMITS.catItem} characters. Assign each item to its correct category.
        </p>
        <ul className="edit-rows">
          {catItems.map((it, i) => (
            <li key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="text" maxLength={LIMITS.catItem} value={it.text} aria-label={"Item " + (i + 1)}
                     placeholder={"Item " + (i + 1)} style={{ flex: 1 }} onChange={(e) => setItem(i, e.target.value)} />
              <select value={it.category} aria-label={"Category for item " + (i + 1)}
                      onChange={(e) => setItemCat(i, Number(e.target.value))}>
                {categories.map((c, ci) => (
                  <option key={ci} value={ci}>{c.trim() || "Category " + (ci + 1)}</option>
                ))}
              </select>
              {catItems.length > LIMITS.minCatItems && (
                <button type="button" className="btn btn-light edit-icon" aria-label={"Remove item " + (i + 1)}
                        onClick={() => removeItem(i)}>×</button>
              )}
            </li>
          ))}
        </ul>
        {catItems.length < LIMITS.maxCatItems && (
          <button type="button" className="btn btn-light"
                  onClick={() => onChange({ catItems: [...catItems, { text: "", category: 0 }] })}>
            + Add an item
          </button>
        )}
      </fieldset>
    </>
  );
}
