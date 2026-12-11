/*
 * A spark (gap 68): our own short format. One press sets up a quick game: it ends after five minutes whatever is left,
 * the questions come in one shuffled order, and anyone can still join late. It changes nothing a teacher cannot already
 * set by hand; it only sets them together.
 */
export const SPARK_MINUTES = 5;

export interface SparkSettings {
  endMinutes: string;
  shuffle: boolean;
  lateJoin: boolean;
}

export const SPARK: SparkSettings = { endMinutes: String(SPARK_MINUTES), shuffle: true, lateJoin: true };

/** Whether the form's settings are a spark now (so the button can say so). */
export function isSpark(s: SparkSettings): boolean {
  return s.endMinutes.trim() === SPARK.endMinutes && s.shuffle === SPARK.shuffle && s.lateJoin === SPARK.lateJoin;
}
