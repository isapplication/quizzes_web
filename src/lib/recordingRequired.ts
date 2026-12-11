/**
 * Part run P16: a question the teacher marked as needing a recording (a sound, a video, a photo or a drawing). The Quiz
 * API lists those places and the ones with a recording in the attempt's state, and refuses a hand-in without them; these
 * only shape what the student sees.
 */
export interface RecordingNeeds { recordingRequired?: number[]; recorded?: number[] }

/** Whether question {@code index} (0-based) needs a recording. */
export function needsRecording(state: RecordingNeeds | null | undefined, index: number): boolean {
  return !!state?.recordingRequired?.includes(index);
}

/** Whether question {@code index} still needs one: needed, and neither the state nor this page has sent it. */
export function stillMissing(state: RecordingNeeds | null | undefined, index: number, sentHere: number[]): boolean {
  return needsRecording(state, index) && !state?.recorded?.includes(index) && !sentHere.includes(index);
}

/** The questions (1-based) still missing one, for the hand-in check. */
export function missingNumbers(state: RecordingNeeds | null | undefined, sentHere: number[]): number[] {
  return (state?.recordingRequired ?? []).filter((i) => stillMissing(state, i, sentHere)).map((i) => i + 1);
}

/** The teacher's words for a finished attempt's missing recordings, or null when none is missing. */
export function missingText(numbers: number[] | undefined): string | null {
  if (!numbers || numbers.length === 0) return null;
  return (numbers.length === 1 ? "Recording missing: question " : "Recordings missing: questions ") + numbers.join(", ");
}
