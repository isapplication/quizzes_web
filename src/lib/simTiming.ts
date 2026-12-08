/**
 * Class simulator (development only): when a simulated student taps after "Everyone answers".
 *
 * The game server flags an answer sooner than max(400 ms, a quarter of the reading time) as too fast, and the
 * reading time is at most half the time limit, so no answer later than max(400 ms, an eighth of the answer
 * window) is flagged. Each student waits past that (plus a margin for the connection), then a random human
 * pause, and always taps by 80 % of the window so nobody runs out of time.
 *
 * @param windowMs how long answers are open: closesAt minus when the options appear.
 * @param random a number in [0, 1).
 * @returns milliseconds after the options appear.
 */
export function simAnswerDelay(windowMs: number, random: number): number {
  const earliest = Math.max(400, windowMs / 8) + 600;
  const latest = Math.max(earliest, windowMs * 0.8);
  return Math.round(Math.min(earliest + random * 4000, latest));
}
