/** New gaps run N4: the shape the API returns, and the sentence the badge says. */
import { english, type Say } from "./say";

export interface Streak {
  current: number;
  longest: number;
}

export function streakLine(s: Streak, say: Say = english): string {
  if (s.current === 0) return say("Play today to start a streak.");
  const days = s.current === 1 ? "1 day" : s.current + " days";
  return say(s.current >= s.longest ? "Played {days} in a row — your best streak yet!" : "Played {days} in a row.", { days, n: s.current });
}
