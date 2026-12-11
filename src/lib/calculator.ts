/**
 * New gaps run N29: a simple four-function calculator's state, pure and testable, for the on-screen overlay a
 * student can open during a question. Nothing here is sent anywhere; it lives only on the student's own device.
 */
export type CalcOp = "+" | "-" | "×" | "÷";

export interface CalcState {
  /** What the screen shows: a plain number, or an error word. */
  display: string;
  /** The left-hand value once an operator is pressed, for the next equals. */
  pending: number | null;
  op: CalcOp | null;
  /** True right after an operator or equals: the next digit starts a fresh number instead of appending. */
  overwrite: boolean;
}

export const CALC_INITIAL: CalcState = { display: "0", pending: null, op: null, overwrite: true };

const MAX_DIGITS = 12;

function apply(a: number, op: CalcOp, b: number): number | null {
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "×": return a * b;
    case "÷": return b === 0 ? null : a / b;
  }
}

/** Trims float noise ("0.1 + 0.2" shows 0.3, not 0.30000000000000004) and caps the shown length. */
function shown(n: number): string {
  if (!Number.isFinite(n)) return "Error";
  const s = Number(n.toPrecision(12)).toString();
  return s.length > MAX_DIGITS + 2 ? n.toExponential(5) : s;
}

export function pressDigit(s: CalcState, digit: string): CalcState {
  if (s.display === "Error") return pressDigit(CALC_INITIAL, digit);
  if (s.overwrite) return { ...s, display: digit, overwrite: false };
  if (s.display === "0") return { ...s, display: digit };
  if (s.display.replace("-", "").length >= MAX_DIGITS) return s;
  return { ...s, display: s.display + digit };
}

export function pressDecimal(s: CalcState): CalcState {
  if (s.display === "Error" || s.overwrite) return { ...s, display: "0.", overwrite: false };
  return s.display.includes(".") ? s : { ...s, display: s.display + "." };
}

export function pressClear(): CalcState {
  return CALC_INITIAL;
}

export function pressBackspace(s: CalcState): CalcState {
  if (s.display === "Error" || s.overwrite) return s;
  const next = s.display.length > 1 ? s.display.slice(0, -1) : "0";
  return { ...s, display: next === "-" ? "0" : next };
}

export function pressOp(s: CalcState, op: CalcOp): CalcState {
  const value = Number(s.display);
  if (s.pending !== null && s.op !== null && !s.overwrite) {
    const result = apply(s.pending, s.op, value);
    if (result === null) return { display: "Error", pending: null, op: null, overwrite: true };
    return { display: shown(result), pending: result, op, overwrite: true };
  }
  return { ...s, pending: value, op, overwrite: true };
}

export function pressEquals(s: CalcState): CalcState {
  if (s.pending === null || s.op === null) return s;
  const result = apply(s.pending, s.op, Number(s.display));
  if (result === null) return { display: "Error", pending: null, op: null, overwrite: true };
  return { display: shown(result), pending: null, op: null, overwrite: true };
}
