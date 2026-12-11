import { describe, expect, it } from "vitest";
import {
  CALC_INITIAL, pressBackspace, pressClear, pressDecimal, pressDigit, pressEquals, pressOp,
} from "../../lib/calculator";

function type(keys: string[]) {
  let s = CALC_INITIAL;
  for (const k of keys) {
    if (k === "C") s = pressClear();
    else if (k === "=") s = pressEquals(s);
    else if (k === "<-") s = pressBackspace(s);
    else if (k === ".") s = pressDecimal(s);
    else if (["+", "-", "×", "÷"].includes(k)) s = pressOp(s, k as "+" | "-" | "×" | "÷");
    else s = pressDigit(s, k);
  }
  return s;
}

describe("the calculator overlay's pure state", () => {
  it("adds, subtracts, multiplies and divides", () => {
    expect(type(["2", "+", "3", "="]).display).toBe("5");
    expect(type(["9", "-", "4", "="]).display).toBe("5");
    expect(type(["6", "×", "7", "="]).display).toBe("42");
    expect(type(["9", "÷", "2", "="]).display).toBe("4.5");
  });

  it("chains an operator right after an answer without pressing equals twice", () => {
    expect(type(["2", "+", "3", "+", "4", "="]).display).toBe("9");
  });

  it("divides by zero into an error, and clear recovers", () => {
    expect(type(["5", "÷", "0", "="]).display).toBe("Error");
    expect(type(["5", "÷", "0", "=", "C", "3"]).display).toBe("3");
  });

  it("backspace removes the last digit, and clear resets to 0", () => {
    expect(type(["1", "2", "3", "<-"]).display).toBe("12");
    expect(type(["1", "2", "3", "C"]).display).toBe("0");
  });

  it("keeps a single decimal point and trims float noise", () => {
    expect(type(["1", ".", ".", "5"]).display).toBe("1.5");
    expect(type(["0", ".", "1", "+", "0", ".", "2", "="]).display).toBe("0.3");
  });
});
