"use client";

import "@/theme/quiz-theme.css";
import { useRef, useState } from "react";
import { AnswerShape } from "@/components/AnswerShape";
import { GameLook } from "@/components/live/GameLook";
import { ApiError } from "@/lib/api";
import type { QuizColours } from "@/lib/gameSkin";
import { type MediaRef, PICTURE, pictureProblem, uploadPicture } from "@/lib/media";
import { isColour, MIN_BACKGROUND_WIDTH, readableColour } from "@/lib/quizTheme";
import { useSay } from "@/lib/say";

/** What the teacher has chosen and not saved yet. */
export interface ThemeDraft extends QuizColours {
  background: MediaRef | null;
}

/** The two colours and the picture of a quiz's theme, beside a preview of the class screen and a phone. */
export function ThemeForm({ draft, title, grade, busy, onChange, onSave, onCancel }: {
  draft: ThemeDraft; title: string; grade: number; busy: boolean;
  /** Only what changed: a picture arrives late, and must not bring back the colours of before. */
  onChange: (change: Partial<ThemeDraft>) => void; onSave: (draft: ThemeDraft) => void; onCancel: () => void;
}) {
  const say = useSay();
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pictureError, setPictureError] = useState<string | null>(null);
  // While a colour is being typed, the preview keeps the last whole one.
  const [drawn, setDrawn] = useState<QuizColours>({ wall: readableColour(draft.wall), glow: readableColour(draft.glow) });
  const picture = draft.background?.removed ? null : draft.background;
  const typed = isColour(draft.wall) && isColour(draft.glow);
  const tooLight = typed && (drawn.wall !== draft.wall.trim().toLowerCase() || drawn.glow !== draft.glow.trim().toLowerCase());

  function choose(part: keyof QuizColours, colour: string) {
    onChange({ [part]: colour });
    if (isColour(colour)) setDrawn((was) => ({ ...was, [part]: readableColour(colour) }));
  }

  async function takePicture(chosen: File | undefined) {
    if (!chosen) return;
    const problem = pictureProblem(chosen);
    if (problem) {
      setPictureError(problem);
      return;
    }
    setUploading(true);
    setPictureError(null);
    try {
      const added = await uploadPicture(chosen);
      if (added.width < MIN_BACKGROUND_WIDTH) {
        setPictureError(`This picture is ${added.width} pixels wide. A class screen needs at least ${MIN_BACKGROUND_WIDTH}. Choose a larger one.`);
      } else {
        onChange({ background: { mediaId: added.mediaId, alt: "", url: added.url, width: added.width, height: added.height } });
      }
    } catch (e) {
      setPictureError(e instanceof ApiError ? e.message : "IS Quiz could not add that picture. Please try again.");
    }
    setUploading(false);
  }

  return (
    <form className="quiz-theme" noValidate onSubmit={(e) => { e.preventDefault(); if (typed && !uploading) onSave(draft); }}>
      <div className="quiz-theme-choices">
        <Colour part="wall" label={say("Wall")} hint={say("The colour behind everything on the screens.")} value={draft.wall} drawn={drawn.wall} onChange={choose} />
        <Colour part="glow" label={say("Glow")} hint={say("The light on the wall, and small accents.")} value={draft.glow} drawn={drawn.glow} onChange={choose} />
        <p className="hint" role="status" style={{ margin: 0 }}>
          {tooLight ? say("A colour is too light for white words. A darker one will be saved, as the preview shows.") : ""}
        </p>
        <div className="stack con-stack-sm">
          <strong>{say("Picture behind the class screen")}</strong>
          {picture?.url && (
            <div className="quiz-theme-picture">
              {/* eslint-disable-next-line @next/next/no-img-element -- a signed same-origin link the API caches itself */}
              <img src={picture.url} alt="" width={picture.width ?? undefined} height={picture.height ?? undefined} />
            </div>
          )}
          <input ref={file} type="file" accept={PICTURE.accept} hidden
                 onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ""; void takePicture(chosen); }} />
          <div className="quiz-theme-actions">
            <button type="button" className="btn btn-light" disabled={uploading || busy} aria-describedby="quiz-theme-picture-hint"
                    onClick={() => file.current?.click()}>
              {uploading ? say("Adding…") : picture ? say("Choose another picture") : say("+ Add a picture")}
            </button>
            {picture && (
              <button type="button" className="btn btn-light" disabled={uploading || busy} onClick={() => onChange({ background: null })}>
                {say("Take the picture off")}
              </button>
            )}
          </div>
          <p className="hint" id="quiz-theme-picture-hint" style={{ margin: 0 }}>
            <strong>{say("No photos of students. Everyone in the room will see this.")}</strong>{" "}
            {say("JPEG or PNG, at least 1000 pixels wide. Phones show only the colours.")}
          </p>
          {pictureError && <p className="hint hint-danger" role="alert" style={{ margin: 0 }}>{say.known(pictureError)}</p>}
        </div>
        <div className="quiz-theme-actions">
          <button type="submit" className="btn btn-primary" disabled={!typed || busy || uploading}>{busy ? say("Saving…") : say("Save the theme")}</button>
          <button type="button" className="btn btn-light" disabled={busy} onClick={onCancel}>{say("Cancel")}</button>
        </div>
      </div>
      <ThemePreview title={title} grade={grade} colours={drawn} background={picture?.url ?? null} />
    </form>
  );
}

function Colour({ part, label, hint, value, drawn, onChange }: {
  part: keyof QuizColours; label: string; hint: string; value: string;
  /** The colour in the preview, for the picker while {@code value} is half typed. */
  drawn: string; onChange: (part: keyof QuizColours, colour: string) => void;
}) {
  const say = useSay();
  const id = "quiz-theme-" + part;
  const wrong = !isColour(value);
  return (
    <div className="colour">
      <label htmlFor={id}>{label}</label>
      <div className="colour-input">
        <input id={id} type="color" value={wrong ? drawn : value.trim().toLowerCase()} aria-describedby={id + "-hint"}
               onChange={(e) => onChange(part, e.target.value)} />
        <input type="text" dir="ltr" aria-label={say("{label} (hex)", { label })} value={value} maxLength={7} spellCheck={false} autoComplete="off"
               aria-invalid={wrong} aria-describedby={wrong ? id + "-wrong" : undefined} onChange={(e) => onChange(part, e.target.value)} />
      </div>
      <p className="hint" id={id + "-hint"} style={{ margin: 0 }}>{hint}</p>
      {wrong && <p className="hint hint-danger" id={id + "-wrong"} style={{ margin: 0 }}>{say("Write a colour like #1A73E8.")}</p>}
    </div>
  );
}

/** The class screen and a phone in these colours, drawn by the live game's own look. */
export function ThemePreview({ title, grade, colours, background }: {
  title: string; grade: number; colours: QuizColours; background: string | null;
}) {
  const say = useSay();
  return (
    <div className="quiz-theme-preview" role="group" aria-label={say("Preview")}>
      <figure>
        <div className="quiz-theme-screen" aria-hidden="true">
          <GameLook grade={grade} kind="host" skin={colours} background={background} scene={false}>
            <PreviewWords title={title} />
          </GameLook>
        </div>
        <figcaption>{say("The class screen")}</figcaption>
      </figure>
      <figure>
        <div className="quiz-theme-screen is-phone" aria-hidden="true">
          <GameLook grade={grade} kind="player" skin={colours} className="is-phone-look" scene={false}>
            <PreviewWords title={title} />
          </GameLook>
        </div>
        <figcaption>{say("A phone")}</figcaption>
      </figure>
    </div>
  );
}

function PreviewWords({ title }: { title: string }) {
  const say = useSay();
  return (
    <>
      <div className="gl-title" dir="auto">{title}</div>
      <div className="gl-card">{say("Your question")}</div>
      <div className="gl-tiles">
        {[0, 1, 2, 3].map((n) => (
          <span key={n} className="gl-tile" data-n={n + 1}><span className="gl-shape"><AnswerShape index={n} color="currentColor" /></span></span>
        ))}
      </div>
    </>
  );
}
