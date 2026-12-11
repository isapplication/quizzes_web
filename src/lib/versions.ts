/** Gap 26: a student's own version of an assignment: the question numbers the teacher leaves out for them. */
export interface VersionStudent {
  userId: string;
  name: string;
  leaveOut: number[];
  /** Gap 69: an accommodation: one wrong choice fewer on multiple-choice questions of four or more choices. */
  fewerChoices?: boolean;
}

export interface VersionQuestion {
  number: number;
  text: string;
}

/** The list after ticking or unticking a question to leave out, sorted, without repeats. */
export function toggleLeaveOut(current: number[], number: number): number[] {
  const next = current.includes(number) ? current.filter((n) => n !== number) : [...current, number];
  return [...new Set(next)].sort((a, b) => a - b);
}

/** Whether leaving these out still leaves the student at least one question. */
export function leavesSomething(leaveOut: number[], total: number): boolean {
  return leaveOut.filter((n) => n >= 1 && n <= total).length < total;
}

export function versionText(leaveOut: number[], total: number, fewerChoices = false): string {
  const set = leaveOut.length === 0 ? "The whole set" : `${total - leaveOut.length} of ${total} questions`;
  return fewerChoices ? `${set}, fewer choices` : set;
}

/** Whether a student has any version of their own: questions left out, or fewer choices. */
export function hasVersion(s: VersionStudent): boolean {
  return s.leaveOut.length > 0 || s.fewerChoices === true;
}
