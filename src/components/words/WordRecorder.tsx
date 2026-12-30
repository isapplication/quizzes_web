"use client";

import { Mic, Play, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { uploadAudio } from "@/lib/media";
import { BITS, deviceProblem, pickMime } from "@/lib/recorder";
import { useSay } from "@/lib/say";
import { MAX_RECORDING_SECONDS, secondsLeft } from "@/lib/wordLists";

/** Tells the page around it while something is being added, and that it ended when the control goes away. */
export function useReportBusy(busy: boolean, onBusy: (busy: boolean) => void) {
  useEffect(() => {
    if (!busy) return;
    onBusy(true);
    return () => onBusy(false);
  }, [busy, onBusy]);
}

/**
 * Records a teacher saying one word, in the page. It stops by itself after ten seconds, is added to the school's files at
 * once, and joins the word when the list is saved.
 */
export function WordRecorder({ word, audioUrl, onChange, onBusy }: {
  word: string;
  audioUrl: string | null;
  onChange: (recording: { audioId: string; audioUrl: string } | null) => void;
  /** Told when a recording starts, and when it has been added or given up. */
  onBusy: (busy: boolean) => void;
}) {
  const say = useSay();
  const [state, setState] = useState<"ready" | "asking" | "recording" | "sending">("ready");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const microphone = useRef<MediaStream | null>(null);
  const clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const gone = useRef(false);
  useReportBusy(state !== "ready", onBusy);

  function letGoOfMicrophone() {
    clearInterval(clock.current);
    microphone.current?.getTracks().forEach((track) => track.stop());
    microphone.current = null;
  }

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      letGoOfMicrophone();
    };
  }, []);

  async function start() {
    setProblem(null);
    const mime = typeof MediaRecorder === "undefined" ? null : pickMime("AUDIO", (m) => MediaRecorder.isTypeSupported(m));
    if (!mime || !navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser cannot record audio. Try another browser.");
      return;
    }
    setState("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphone.current = stream;
      if (gone.current) {
        letGoOfMicrophone();
        return;
      }
      const pieces: Blob[] = [];
      const recording = new MediaRecorder(stream, { mimeType: mime, ...BITS.AUDIO });
      recorder.current = recording;
      recording.ondataavailable = (e) => { if (e.data.size > 0) pieces.push(e.data); };
      recording.onstop = () => {
        letGoOfMicrophone();
        if (!gone.current) void keep(new Blob(pieces, { type: recording.mimeType || mime }));
      };
      recording.start();
      setSeconds(0);
      setState("recording");
      const startedAt = Date.now();
      clock.current = setInterval(() => {
        const passed = Math.floor((Date.now() - startedAt) / 1000);
        setSeconds(passed);
        if (passed >= MAX_RECORDING_SECONDS && recording.state === "recording") recording.stop();
      }, 200);
    } catch (e) {
      letGoOfMicrophone();
      setState("ready");
      setProblem(deviceProblem(e instanceof DOMException ? e.name : undefined, "AUDIO", say));
    }
  }

  async function keep(sound: Blob) {
    if (sound.size === 0) {
      setState("ready");
      setProblem("That recording is empty. Try again.");
      return;
    }
    setState("sending");
    try {
      const saved = await uploadAudio(new File([sound], "word", { type: sound.type }));
      if (!gone.current) onChange({ audioId: saved.mediaId, audioUrl: saved.url });
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "IS Quiz could not keep that recording. Record it again.");
    } finally {
      setState("ready");
    }
  }

  function play() {
    if (audioUrl) new Audio(audioUrl).play().catch(() => setProblem("This recording could not be played. Record it again."));
  }

  const ofWord = <span className="sr-only">{" "}{word}</span>;
  return (
    <div className="wl-recorder">
      <div className="row">
        {state === "recording" ? (
          <button type="button" className="btn btn-danger" onClick={() => recorder.current?.stop()}>
            <Square aria-hidden="true" />{say("Stop ({n} s left)", { n: secondsLeft(seconds) })}
          </button>
        ) : (
          <button type="button" className="btn btn-light" disabled={state !== "ready"} onClick={() => void start()}>
            <Mic aria-hidden="true" />
            {state === "sending" ? say("Saving…") : state === "asking" ? say("Allow the microphone…") : audioUrl ? say("Record again") : say("Record")}{ofWord}
          </button>
        )}
        {audioUrl && state === "ready" && (
          <>
            <button type="button" className="btn btn-light" onClick={play}><Play aria-hidden="true" />{say("Listen")}{ofWord}</button>
            <button type="button" className="btn btn-ghost btn-icon" onClick={() => onChange(null)}
                    aria-label={say("Remove the recording of {word}", { word })}><Trash2 aria-hidden="true" /></button>
          </>
        )}
      </div>
      {problem && <p className="hint hint-danger" role="alert">{say.known(problem)}</p>}
    </div>
  );
}
