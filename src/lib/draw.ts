/** Gap 27: rotating question sets: each student's attempt is dealt a random few of the quiz's questions. */
export function drawProblem(text: string, total: number): string | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  if (!Number.isInteger(n) || n < 1) return "Type a whole number of questions, 1 or more.";
  if (n > total) return `The quiz has ${total} questions. Type ${total} or fewer.`;
  return null;
}

/** The count to send: null for everyone getting every question (empty, or as many as there are). */
export function drawCount(text: string, total: number): number | null {
  const n = Number(text);
  return text.trim() === "" || n >= total ? null : n;
}

export function drawText(count: number | null, total: number): string {
  return count == null ? `Every student gets all ${total} questions` : `Each student gets ${count} of ${total} questions, drawn at random`;
}
