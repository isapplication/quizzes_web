
/**
 * Gap 23: the discussion board on a question. A comment is plain text up to 300 characters with no links; the server
 * holds the same rules, so this only saves a round trip and words the problem for the person typing.
 */
export const MAX_COMMENT = 300;

const LINK = /(https?:|www\.|:\/\/)/i;

/** A problem in words when the comment cannot be posted; null when it can. */
export function commentProblem(text: string): string | null {
  const t = text.trim();
  if (t === "") return "Write something first.";
  if (t.length > MAX_COMMENT) return "Keep your comment to " + MAX_COMMENT + " characters or fewer.";
  if (LINK.test(t)) return "Links can't be shared in the discussion.";
  return null;
}

/** "3 comments", "1 comment", "No comments yet". */
export function countText(n: number): string {
  return n === 0 ? "No comments yet" : n === 1 ? "1 comment" : n + " comments";
}
