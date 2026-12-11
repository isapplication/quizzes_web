/** New gaps run N4: the shape the API returns, and the sentence the badge says. */
export interface Streak {
  current: number;
  longest: number;
}

export function streakLine(s: Streak): string {
  if (s.current === 0) return "Play today to start a streak.";
  const days = s.current === 1 ? "1 day" : s.current + " days";
  return s.current >= s.longest ? "Played " + days + " in a row — your best streak yet!" : "Played " + days + " in a row.";
}
