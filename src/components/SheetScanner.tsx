"use client";

import { Camera, ImageUp } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import type { SheetRow } from "@/lib/answerSheet";
import { useSay } from "@/lib/say";
import { agreeing, type CameraPicture, readSheet, type RowReading, type ScanProblem } from "@/lib/sheetScan";

/** The longest side a picture is made smaller to: enough for a full sheet, and little enough for a slow phone. */
const PHOTO_SIDE = 1600;
const VIDEO_SIDE = 1280;
/** The rest between two looks of the camera, so that a slow phone can still draw the page. */
const REST_MS = 150;

const WHAT_TO_DO: Record<ScanProblem, string> = {
  NO_SHEET: "Looking for a sheet. Show the whole page, with its four corner marks.",
  PART_OF_SHEET: "Some corner marks are missing. Move back until all four are in view.",
  BLURRED: "The printed code can't be read. Hold still, come closer or add light.",
  TWO_SHEETS: "Two sheets are in view. Show one at a time.",
};

function cameraProblem(name: string | undefined): string {
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "IS Quiz may not use your camera. Allow it in your browser's settings, choose a photo, or type in the answers below.";
  }
  if (name === "NotFoundError") return "No camera was found on this device. Choose a photo, or type in the answers below.";
  return "The camera did not start. Close other apps that use it and try again, choose a photo, or type in the answers below.";
}

/** The picture on a canvas in memory, its longest side at most {@code most}; null when the browser gives no canvas. */
function smaller(source: CanvasImageSource, width: number, height: number, most: number): CameraPicture | null {
  const scale = Math.min(1, most / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Reads one answer sheet with the camera or from a photo, on this device only: no picture is sent or kept.
 * {@code onRead} gets the sheet's number and its rows (null for a sheet that {@code rowsOf} does not know).
 */
export function SheetScanner({ rowsOf, onRead }: {
  rowsOf: (code: string) => SheetRow[] | null;
  onRead: (code: string, rows: RowReading[] | null) => void;
}) {
  const say = useSay();
  const [watching, setWatching] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const nextLook = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** The last look at a sheet; the camera answers only when a second look at the same sheet agrees. */
  const before = useRef<{ code: string; rows: RowReading[] } | null>(null);
  const leftPage = useRef(false);

  function stop() {
    clearTimeout(nextLook.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    before.current = null;
    setWatching(false);
  }
  useEffect(() => {
    leftPage.current = false;
    return () => {
      leftPage.current = true;
      clearTimeout(nextLook.current);
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function look() {
    const view = video.current;
    if (!view || !stream.current) return;
    const picture = view.videoWidth > 0 ? smaller(view, view.videoWidth, view.videoHeight, VIDEO_SIDE) : null;
    if (picture) {
      const reading = readSheet(picture, rowsOf);
      if (reading.problem !== null) {
        setHint(WHAT_TO_DO[reading.problem]);
      } else if (!reading.rows) {
        stop();
        onRead(reading.code, null);
        return;
      } else if (before.current?.code === reading.code) {
        const rows = agreeing(before.current.rows, reading.rows);
        stop();
        onRead(reading.code, rows);
        return;
      } else {
        before.current = { code: reading.code, rows: reading.rows };
        setHint("Sheet found. Hold still.");
      }
    }
    nextLook.current = setTimeout(look, REST_MS);
  }

  async function start() {
    setProblem(null);
    setHint(WHAT_TO_DO.NO_SHEET);
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser can't use a camera here. Choose a photo, or type in the answers below.");
      return;
    }
    try {
      const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (leftPage.current || !video.current) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = camera;
      video.current.srcObject = camera;
      setWatching(true);
      await video.current.play();
      look();
    } catch (e) {
      stop();
      setProblem(cameraProblem(e instanceof DOMException ? e.name : undefined));
    }
  }

  async function readPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // So that choosing the same file again is a new choice.
    event.target.value = "";
    if (!file) return;
    stop();
    setProblem(null);
    let picture: CameraPicture | null = null;
    try {
      const bitmap = await createImageBitmap(file);
      picture = smaller(bitmap, bitmap.width, bitmap.height, PHOTO_SIDE);
      bitmap.close();
    } catch {
      // The browser has no reader for this kind of file.
    }
    if (!picture) {
      setProblem("This file can't be opened as a picture. Choose a JPG or PNG photo.");
      return;
    }
    const reading = readSheet(picture, rowsOf);
    if (reading.problem === null) onRead(reading.code, reading.rows);
    else setProblem(reading.problem === "NO_SHEET" ? "No answer sheet was found in this photo. Take it again with the whole page in view and good light." : WHAT_TO_DO[reading.problem]);
  }

  return (
    <div className="stack">
      <div className="row sheet-scan-ways">
        {watching ? <button type="button" className="btn btn-light" onClick={stop}>{say("Stop the camera")}</button>
          : <button type="button" className="btn btn-primary" onClick={() => void start()}><Camera aria-hidden="true" />{say("Scan with the camera")}</button>}
        <label className="btn btn-light sheet-scan-file">
          <ImageUp aria-hidden="true" />{say("Choose a photo")}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => void readPhoto(e)} />
        </label>
      </div>
      {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
      <div hidden={!watching} className="stack">
        {/* The camera's own view has no sound to caption. */}
        <video ref={video} muted playsInline className="sheet-scan-view" aria-label={say("What the camera sees")} />
      </div>
      <p role="status" className="sheet-scan-hint">{watching && hint ? say.known(hint) : ""}</p>
    </div>
  );
}
