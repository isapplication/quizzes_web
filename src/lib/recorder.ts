/**
 * Gaps 19, 20 and 22: the rules for what a student can add to a question: a sound, a video or a photo. The server holds
 * the same size limits (5 MB sound and photo, 10 MB video); the time limits here keep a recording under them.
 */
export type RecordingKind = "AUDIO" | "VIDEO" | "PHOTO";

export const MAX_SECONDS: Record<"AUDIO" | "VIDEO", number> = { AUDIO: 60, VIDEO: 30 };
export const MAX_BYTES: Record<RecordingKind, number> = { AUDIO: 5 * 1024 * 1024, VIDEO: 10 * 1024 * 1024, PHOTO: 5 * 1024 * 1024 };

/** Low bit rates keep 30 s of video and 60 s of sound well under the server's size limits. */
export const BITS: Record<"AUDIO" | "VIDEO", { audioBitsPerSecond: number; videoBitsPerSecond?: number }> = {
  AUDIO: { audioBitsPerSecond: 64_000 },
  VIDEO: { audioBitsPerSecond: 64_000, videoBitsPerSecond: 600_000 },
};

const CANDIDATES: Record<"AUDIO" | "VIDEO", string[]> = {
  AUDIO: ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"],
  VIDEO: ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"],
};

/** The first format this browser can record in (Chrome and Firefox: WebM; Safari: MP4), or null when it can record none. */
export function pickMime(kind: "AUDIO" | "VIDEO", supported: (mime: string) => boolean): string | null {
  return CANDIDATES[kind].find((m) => supported(m)) ?? null;
}

export function kindLabel(kind: RecordingKind | string): string {
  return kind === "AUDIO" ? "Sound recording" : kind === "VIDEO" ? "Video" : kind === "PHOTO" ? "Photo" : "Recording";
}

/** "0:07 of 1:00", for the timer while recording. */
export function clock(seconds: number, max: number): string {
  const f = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  return f(seconds) + " of " + f(max);
}

/** A problem in words when the file is empty or over the kind's limit; null when it can be sent. */
export function sizeProblem(kind: RecordingKind, bytes: number): string | null {
  if (bytes <= 0) return "That recording is empty. Try again.";
  if (bytes > MAX_BYTES[kind]) {
    return "That " + kind.toLowerCase() + " is too large (up to " + Math.round(MAX_BYTES[kind] / (1024 * 1024)) + " MB). Record a shorter one.";
  }
  return null;
}

/** The words for a recorder error: a blocked microphone or camera, or none found. */
export function deviceProblem(name: string | undefined, kind: "AUDIO" | "VIDEO"): string {
  const thing = kind === "AUDIO" ? "microphone" : "camera and microphone";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Quizplayo cannot use your " + thing + ". Allow it in your browser's settings, then try again.";
  }
  if (name === "NotFoundError") return "No " + thing + " was found on this device.";
  return "Quizplayo could not start the recording. Try again, or type your answer instead.";
}
