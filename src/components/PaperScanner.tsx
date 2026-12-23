"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { decodeMark, sampleGrid } from "@/lib/paperScan";
import { useSay } from "@/lib/say";
import type { Letter } from "@/lib/paper";

/** The words for a camera error: a blocked camera, or none found. */
function cameraProblem(name: string | undefined): string {
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Quiz cannot use your camera. Allow it in your browser's settings, then try again.";
  }
  if (name === "NotFoundError") return "No camera was found on this device.";
  return "Quiz could not start the camera. Try again, or type the tally instead.";
}

/** How often the guide square is sampled and tried against the mark (paperScan.ts). */
const SAMPLE_MS = 400;
/** The guide square, as a share of the smaller side of the video. */
const GUIDE_SHARE = 0.5;

/**
 * Part run P24: a camera reader for the paper cards' own mark (paperScan.ts), so a teacher can hold a phone or
 * laptop camera up to the class instead of typing the tally. The teacher lines one card up inside the on-screen
 * square; every {@link SAMPLE_MS} that square is sampled and tried against the mark. A read that does not decode
 * (a blank view, a card only half in the square, glare) is silently skipped, never guessed.
 */
export function PaperScanner({ onRead }: { onRead: (card: number, letter: Letter) => void }) {
  const say = useSay();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [last, setLast] = useState<{ card: number; letter: Letter } | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastKey = useRef<string | null>(null);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setOpen(false);
  }
  useEffect(() => () => stop(), []);

  function tick() {
    const v = video.current;
    const c = canvas.current;
    if (!v || !c || v.videoWidth === 0) return;
    const side = Math.round(Math.min(v.videoWidth, v.videoHeight) * GUIDE_SHARE);
    const sx = Math.round((v.videoWidth - side) / 2);
    const sy = Math.round((v.videoHeight - side) / 2);
    c.width = side;
    c.height = side;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, sx, sy, side, side, 0, 0, side, side);
    const image = ctx.getImageData(0, 0, side, side);
    const read = decodeMark(sampleGrid(image.data, side));
    if (!read) return;
    const key = read.card + read.letter;
    if (key === lastKey.current) return;
    lastKey.current = key;
    setLast(read);
    onRead(read.card, read.letter);
  }

  async function start() {
    setProblem(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser cannot use a camera. Type the tally instead.");
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.current = media;
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
      setOpen(true);
      lastKey.current = null;
      timer.current = setInterval(tick, SAMPLE_MS);
    } catch (e) {
      stop();
      setProblem(cameraProblem(e instanceof DOMException ? e.name : undefined));
    }
  }

  return (
    <div className="stack">
      {!open && (
        <button type="button" className="btn" onClick={() => void start()}>
          <Camera className="inline-icon" aria-hidden="true" />{" "}{say("Scan with a camera")}</button>
      )}
      {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
      {open && (
        <div className="stack">
          <div className="paper-scan-view" style={{ position: "relative", maxWidth: 360 }}>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video ref={video} muted playsInline style={{ width: "100%", borderRadius: 8 }} />
            <div aria-hidden="true" style={{
              position: "absolute", border: "3px solid var(--pc, #2563eb)", borderRadius: 8,
              top: `${(1 - GUIDE_SHARE) / 2 * 100}%`, left: `${(1 - GUIDE_SHARE) / 2 * 100}%`,
              width: `${GUIDE_SHARE * 100}%`, height: `${GUIDE_SHARE * 100}%`,
            }} />
          </div>
          <canvas ref={canvas} hidden />
          <p className="muted">{say("Hold one card so it fills the square, with the chosen letter at the top.")}</p>
          <p role="status">{last ? say("Last read: card {card}, {letter}.", { card: last.card, letter: last.letter }) : say("Looking for a card…")}</p>
          <button type="button" className="btn" onClick={stop}>{say("Stop the camera")}</button>
        </div>
      )}
    </div>
  );
}
