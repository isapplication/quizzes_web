"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { BITS, clock, deviceProblem, kindLabel, MAX_SECONDS, pickMime, type RecordingKind, sizeProblem } from "@/lib/recorder";
import { useSay } from "@/lib/say";
import { WorkDrawPad } from "@/components/WorkDrawPad";

/**
 * Gaps 19, 20 and 22: a student adds a sound, a video or a photo to the question they just answered. The browser's own
 * recorder is used; nothing leaves the device until the student presses Send, and only their teacher can play it.
 */
export function RecordingBox({ code, attemptKey, index, onSent, required = false }: {
  code: string; attemptKey: string; index: number;
  /** Part run P16: told once a recording is kept. */
  onSent?: () => void;
  /** Part run P16: this question needs a recording, so the words say so. */
  required?: boolean;
}) {
  const say = useSay();
  const [recording, setRecording] = useState<"AUDIO" | "VIDEO" | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [taken, setTaken] = useState<{ kind: RecordingKind; blob: Blob; url: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<RecordingKind | null>(null);
  // Part run P10: the drawing pad is open.
  const [drawingOpen, setDrawingOpen] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const preview = useRef<HTMLVideoElement | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const takenUrl = useRef<string | null>(null);

  function stopTracks() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }
  function forget() {
    if (takenUrl.current) URL.revokeObjectURL(takenUrl.current);
    takenUrl.current = null;
    setTaken(null);
  }
  function keep(kind: RecordingKind, blob: Blob) {
    forget();
    const url = URL.createObjectURL(blob);
    takenUrl.current = url;
    setTaken({ kind, blob, url });
  }
  // Leaving the page (or the next question) turns the microphone and camera off and lets go of the preview.
  useEffect(() => () => { stopTracks(); if (takenUrl.current) URL.revokeObjectURL(takenUrl.current); }, []);

  async function start(kind: "AUDIO" | "VIDEO") {
    setProblem(null);
    setSent(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser cannot record. Use a photo, or type your answer instead.");
      return;
    }
    const mime = pickMime(kind, (m) => MediaRecorder.isTypeSupported(m));
    if (!mime) { setProblem(kind === "AUDIO" ? "This browser cannot record audio. Try another browser." : "This browser cannot record a video. Try another browser."); return; }
    try {
      const media = await navigator.mediaDevices.getUserMedia(kind === "AUDIO" ? { audio: true } : { audio: true, video: { facingMode: "user" } });
      stream.current = media;
      if (kind === "VIDEO" && preview.current) { preview.current.srcObject = media; void preview.current.play().catch(() => undefined); }
      const chunks: Blob[] = [];
      const r = new MediaRecorder(media, { mimeType: mime, ...BITS[kind] });
      recorder.current = r;
      r.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      r.onstop = () => {
        stopTracks();
        setRecording(null);
        const blob = new Blob(chunks, { type: r.mimeType || mime });
        const bad = sizeProblem(kind, blob.size, say);
        if (bad) { setProblem(bad); return; }
        keep(kind, blob);
      };
      r.start();
      setRecording(kind);
      setSeconds(0);
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS[kind] && r.state === "recording") r.stop();
          return s + 1;
        });
      }, 1000);
    } catch (e) {
      stopTracks();
      setProblem(deviceProblem(e instanceof DOMException ? e.name : undefined, kind, say));
    }
  }

  function photo(file: File | undefined) {
    setProblem(null);
    setSent(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) { setProblem("Choose a photo (a JPEG or PNG picture)."); return; }
    const bad = sizeProblem("PHOTO", file.size, say);
    if (bad) { setProblem(bad); return; }
    keep("PHOTO", file);
  }

  async function send() {
    if (!taken) return;
    setBusy(true);
    setProblem(null);
    const form = new FormData();
    form.append("attemptKey", attemptKey);
    form.append("index", String(index));
    form.append("kind", taken.kind);
    form.append("file", taken.blob, "recording");
    try {
      await api("/api/v1/assignments/play/" + code + "/recording", { method: "POST", body: form });
      setSent(taken.kind);
      forget();
      onSent?.();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not send it. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack recording-box">
      <p className="hint">{required ? say("Your teacher asks for a recording here: add a sound, a video, a photo or a drawing. Only your teacher can hear or see it.")
        : say("Or add a sound, a video, a photo or a drawing. Only your teacher can hear or see it.")}</p>
      {drawingOpen && !taken && (
        <WorkDrawPad onCancel={() => setDrawingOpen(false)} onDone={(png) => {
          setDrawingOpen(false);
          setSent(null);
          const bad = sizeProblem("PHOTO", png.size, say);
          if (bad) { setProblem(bad); return; }
          keep("PHOTO", png);
        }} />
      )}
      {!recording && !taken && !drawingOpen && (
        <div className="row">
          <button type="button" className="btn btn-light" onClick={() => void start("AUDIO")}>{say("Record a sound")}</button>
          <button type="button" className="btn btn-light" onClick={() => void start("VIDEO")}>{say("Record a video")}</button>
          <label className="btn btn-light">{say("Add a photo")}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <button type="button" className="btn btn-light" onClick={() => { setProblem(null); setSent(null); setDrawingOpen(true); }}>{say("Draw it")}</button>
        </div>
      )}
      <video ref={preview} muted playsInline className="recording-preview" hidden={recording !== "VIDEO"} aria-label={say("Your camera")} />
      {recording && (
        <div className="row" role="status">
          <strong>{say("Recording… {time}", { time: clock(seconds, MAX_SECONDS[recording], say) })}</strong>
          <button type="button" className="btn btn-primary" onClick={() => recorder.current?.stop()}>{say("Stop")}</button>
        </div>
      )}
      {taken && (
        <div className="stack">
          <strong>{say("{kind}: check it, then send", { kind: say.known(kindLabel(taken.kind)) })}</strong>
          {taken.kind === "AUDIO" && <audio controls src={taken.url} />}
          {taken.kind === "VIDEO" && <video controls playsInline src={taken.url} className="recording-preview" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {taken.kind === "PHOTO" && <img src={taken.url} alt={say("Your photo, to check before sending")} className="recording-preview" />}
          <div className="row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void send()}>{busy ? say("Sending…") : say("Send to my teacher")}</button>
            <button type="button" className="btn btn-light" disabled={busy} onClick={forget}>{say("Try again")}</button>
          </div>
        </div>
      )}
      {sent && <p role="status">{say("Sent. Your teacher can see it. Adding another replaces this one.")}</p>}
      {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
    </div>
  );
}
