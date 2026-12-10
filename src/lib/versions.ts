/** Gap 26: a student's own version of an assignment: the question numbers the teacher leaves out for them. */
export interface VersionStudent {
  userId: string;
  name: string;
  leaveOut: number[];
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

export function versionText(leaveOut: number[], total: number): string {
  if (leaveOut.length === 0) return "The whole set";
  return `${total - leaveOut.length} of ${total} questions`;
}
