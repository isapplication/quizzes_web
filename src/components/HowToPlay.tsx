"use client";

import { Check, CircleHelp, Lightbulb, Presentation, Smartphone, Users } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import type { HowTo, Scene, SceneKind } from "@/lib/howToPlay";

/**
 * A game's "How to play" note: the teacher's numbered steps, what students do, and a tip. Shown under the mode cards
 * (it follows the chosen card), in the lobby before a game starts, and beside an assignment's game choice.
 * {@code folded}: inside a closed disclosure, for places where the screen is already busy.
 * {@code scenes}: adds a "See how it plays" button that opens the picture demo of both screens.
 */
export function HowToPlay({ game, how, scenes, folded = false }: { game: string; how: HowTo; scenes?: Scene[]; folded?: boolean }) {
  const say = useSay();
  const titleId = useId();
  const body = (
    <div className="how-body">
      <div className="how-part">
        <h4><Presentation size={16} aria-hidden="true" />{" "}{say("What you do")}</h4>
        {/* role="list": the numbers are drawn in CSS, and a list without markers loses its list role in Safari. */}
        <ol className="how-steps" role="list">
          {how.teacher.map((step) => <li key={step}>{say.known(step)}</li>)}
        </ol>
      </div>
      <div className="how-part">
        <h4><Users size={16} aria-hidden="true" />{" "}{say("Students")}</h4>
        <p>{say.known(how.students)}</p>
        <p className="how-tip"><Lightbulb size={16} aria-hidden="true" /> <span><strong>{say("Tip:")}</strong> {say.known(how.tip)}</span></p>
        {scenes && <HowToDemo game={game} scenes={scenes} />}
      </div>
    </div>
  );
  if (folded) {
    return (
      <details className="how how-folded">
        <summary>{say("How to play {game}", { game: say.known(game) })}</summary>
        {body}
      </details>
    );
  }
  return (
    <section className="how" aria-labelledby={titleId}>
      <h3 id={titleId}>{say("How to play {game}", { game: say.known(game) })}</h3>
      {body}
    </section>
  );
}

/**
 * "See how it plays": a native modal dialog that walks through a game's four moments, drawing the teacher's screen
 * beside a student's device with a line under each saying what that person does. The drawings are pictures only
 * (hidden from screen readers); the lines carry the meaning.
 */
export function HowToDemo({ game, scenes }: { game: string; scenes: Scene[] }) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const titleId = useId();
  const scene = scenes[Math.min(step, scenes.length - 1)];
  const last = step >= scenes.length - 1;

  return (
    <>
      <button type="button" className="btn btn-light how-demo-open" onClick={() => { setStep(0); ref.current?.showModal(); }}>
        <CircleHelp size={16} aria-hidden="true" />{" "}{say("See how it plays")}</button>
      <dialog ref={ref} className="dialog how-demo" aria-labelledby={titleId}>
        <div className="dialog-body">
          <h1 id={titleId}>{say("How {game} plays", { game: say.known(game) })}</h1>
          <ol className="how-demo-dots" role="list">
            {scenes.map((s, i) => (
              <li key={s.kind} aria-current={i === step ? "step" : undefined}>
                <button type="button" onClick={() => setStep(i)}><span aria-hidden="true">{i + 1}</span><span className="sr-only">{say("Step {n}:", { n: i + 1 })}{" "}</span> {say.known(s.title)}</button>
              </li>
            ))}
          </ol>
          <div className="how-demo-stage" aria-live="polite">
            <figure className="how-demo-side">
              <div className="how-screen" aria-hidden="true"><Mock kind={scene.kind} side="teacher" /></div>
              <figcaption><strong><Presentation size={15} aria-hidden="true" />{" "}{say("Teacher's screen")}</strong>{say.known(scene.teacher)}</figcaption>
            </figure>
            <figure className="how-demo-side">
              <div className={scene.student ? "how-phone" : "how-phone off"} aria-hidden="true">
                {scene.student ? <Mock kind={scene.kind} side="student" /> : <span>{say("No device")}</span>}
              </div>
              <figcaption><strong><Smartphone size={15} aria-hidden="true" />{" "}{say("Student's device")}</strong>
                {say.known(scene.student) ?? say("Students need no device in this game: they talk the question over and tell you their answer.")}</figcaption>
            </figure>
          </div>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-light" onClick={() => ref.current?.close()}>{say("Close")}</button>
          <button type="button" className="btn btn-light" onClick={() => setStep(step - 1)} disabled={step === 0}>{say("Back")}</button>
          <button type="button" className="btn btn-primary"
                  onClick={() => (last ? ref.current?.close() : setStep(step + 1))}>{last ? say("Got it") : say("Next")}</button>
        </div>
      </dialog>
    </>
  );
}

const SHAPES = ["▲", "◆", "●", "■"];

/** A small drawing of one screen at one moment. Answers are told apart by shape as well as colour. */
function Mock({ kind, side }: { kind: SceneKind; side: "teacher" | "student" }) {
  const say = useSay();
  if (kind === "join") {
    return side === "teacher" ? (
      <div className="mock mock-join">
        <span className="mock-label">{say("Game PIN")}</span>
        <span className="mock-pin">482 913</span>
        <span className="mock-names"><i>{say("Aarav")}</i><i>{say("Mia")}</i><i>{say("Leo")}</i><i>{say("Zoya")}</i></span>
      </div>
    ) : (
      <div className="mock mock-join">
        <span className="mock-field">482 913</span>
        <span className="mock-field">{say("Mia")}</span>
        <span className="mock-go">{say("Join")}</span>
      </div>
    );
  }
  if (kind === "question") {
    return (
      <div className="mock mock-q">
        {side === "teacher" && <span className="mock-question">{say("Which planet is the largest?")}</span>}
        <span className="mock-answers">
          {SHAPES.map((s, i) => <i key={s} className={"a" + i + (side === "student" && i === 1 ? " picked" : "")}>{say.known(s)}</i>)}
        </span>
        {side === "teacher" && <span className="mock-label">{say("18 of 24 answered")}</span>}
      </div>
    );
  }
  if (kind === "result") {
    return side === "teacher" ? (
      <div className="mock mock-result">
        <span className="mock-bars">
          {[30, 85, 20, 12].map((h, i) => <i key={i} className={"a" + i} style={{ blockSize: h + "%" }}>{i === 1 ? "✓" : ""}</i>)}
        </span>
        <span className="mock-label">{say("◆ Jupiter is right")}</span>
      </div>
    ) : (
      <div className="mock mock-result">
        <span className="mock-tick"><Check size={22} /></span>
        <span className="mock-pin">{say("Correct")}</span>
        <span className="mock-label">{say("+ 900 points")}</span>
      </div>
    );
  }
  return side === "teacher" ? (
    <div className="mock mock-end">
      <span className="mock-podium"><i style={{ blockSize: "62%" }}>2</i><i style={{ blockSize: "90%" }}>1</i><i style={{ blockSize: "42%" }}>3</i></span>
    </div>
  ) : (
    <div className="mock mock-end">
      <span className="mock-label">{say("You finished")}</span>
      <span className="mock-pin">{say("2nd")}</span>
      <span className="mock-label">{say("7,450 points")}</span>
    </div>
  );
}

/**
 * "How it plays" beside a Host or Assign button: a small button that opens the game's own note in a dialog, so a
 * teacher reads how that game runs before the PIN or the link exists. The note is the same {@link HowToPlay}; nothing
 * is written twice. No picture demo here: it opens its own dialog, and every note has one on "Every way to play".
 */
export function HowItPlays({ game, how, label = "How it plays", of }: { game: string; how: HowTo; label?: string; of?: string }) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm how-open" onClick={() => ref.current?.showModal()}>
        <CircleHelp size={16} aria-hidden="true" />{say.known(label)}{of && <span className="sr-only">{" "}{say("for {of}", { of })}</span>}
      </button>
      <dialog ref={ref} className="dialog how-dialog" aria-label={say("How to play {game}", { game: say.known(game) })}>
        <div className="dialog-body">
          <HowToPlay game={game} how={how} />
        </div>
        <div className="dialog-actions">
          <a className="btn btn-light" href="/teacher/how-to-play">{say("Every way to play")}</a>
          <button type="button" className="btn btn-primary" onClick={() => ref.current?.close()}>{say("Close")}</button>
        </div>
      </dialog>
    </>
  );
}
