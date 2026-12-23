"use client";

import { useId, useRef, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { AUDIO, audioProblem, type QuestionAudio, uploadAudio } from "@/lib/media";

/**
 * Adds a sound clip to a question (gap 5): a word to spell, a phrase in another language, a piece of music, an animal's
 * call. Choose a file (MP3, M4A, OGG, WAV or WebM, up to 10 MB); the server checks it by its first bytes. A short
 * description says what the clip is, for screen readers and for anyone who can't hear it. Students press play; nothing
 * plays by itself.
 */
export function AudioField({ value, onChange }: {
  value: QuestionAudio | null | undefined;
  onChange: (audio: QuestionAudio | null) => void;
}) {
  const say = useSay();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function take(file: File | undefined | null) {
    if (!file) return;
    const bad = audioProblem(file);
    if (bad) {
      setProblem(bad);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const up = await uploadAudio(file);
      onChange({ mediaId: up.mediaId, label: value?.label ?? "", url: up.url });
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "IS Quiz could not add that sound file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="audio-field">
      <input ref={input} type="file" accept={AUDIO.accept} hidden aria-hidden="true" tabIndex={-1}
             onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
      {value ? (
        <div className="stack audio-field-has">
          {value.removed ? (
            <p className="hint">{say("This sound clip was removed from your school's files. Replace it, or remove it.")}</p>
          ) : value.url ? (
            <audio controls preload="metadata" src={value.url} className="audio-field-player" aria-label={say("The question's sound clip")} />
          ) : (
            <p className="hint">{say("Sound clip saved.")}</p>
          )}
          <div className="field">
            <FloatingInput id={id + "-label"} label={say("What is in the clip? (optional)")} type="text"
                           maxLength={AUDIO.maxLabel} value={value.label} aria-describedby={id + "-label-hint"}
                           onChange={(e) => onChange({ ...value, label: e.target.value })} />
            <p className="hint" id={id + "-label-hint"}>{say("Shown with the play button and read by screen readers. {n} / {maxLabel}", { n: value.label.length, maxLabel: AUDIO.maxLabel })}
            </p>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-light" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? say("Adding…") : say("Replace")}<span className="sr-only">{" "}{say("the sound clip")}</span>
            </button>
            <button type="button" className="btn btn-light" disabled={busy} onClick={() => { setProblem(null); onChange(null); }}>{say("Remove")}<span className="sr-only">{" "}{say("the sound clip")}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-light" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? say("Adding…") : say("+ Add a sound clip")}
          </button>
          <span className="hint">{say("MP3, M4A, OGG, WAV or WebM, up to 10 MB. Students press play to hear it.")}</span>
        </div>
      )}
      {problem && <p className="hint hint-danger" role="alert" style={{ margin: "4px 0 0" }}>{say.known(problem)}</p>}
    </div>
  );
}

/**
 * A question's sound clip on a player's screen (gap 5): the browser's own controls (keyboard and screen-reader
 * friendly), with what the clip is in words. Nothing plays until the student presses play. A removed clip says so.
 */
export function QuestionSound({ audio, dark = false }: { audio: QuestionAudio | null | undefined; dark?: boolean }) {
  const say = useSay();
  if (!audio) return null;
  const label = audio.label?.trim() || "Listen to the question's sound clip";
  if (audio.removed || !audio.url) {
    return <p className={"question-sound-gone" + (dark ? " dark" : "")}>{say("This question's sound clip was removed.")}</p>;
  }
  return (
    <figure className={"question-sound" + (dark ? " dark" : "")}>
      <figcaption>{say.known(label)}</figcaption>
      <audio controls preload="metadata" src={audio.url} aria-label={say.known(label)} />
    </figure>
  );
}
