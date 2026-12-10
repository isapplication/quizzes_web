/** Gap 24: the class pulse, the students who have missed the last few scored questions in a row (host only). */
export interface Struggling {
  id: string;
  name: string;
  misses: number;
}

export function missText(misses: number): string {
  return misses === 1 ? "missed the last question" : `missed the last ${misses} in a row`;
}

export function pulseTitle(count: number): string {
  if (count === 0) return "Class pulse: nobody is stuck";
  return count === 1 ? "Class pulse: 1 student may need help" : `Class pulse: ${count} students may need help`;
}
