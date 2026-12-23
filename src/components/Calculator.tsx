"use client";

import { useState } from "react";
import { Calculator as CalculatorIcon } from "lucide-react";
import { useSay } from "@/lib/say";
import {
  CALC_INITIAL, type CalcOp, pressBackspace, pressClear, pressDecimal, pressDigit, pressEquals, pressOp,
} from "@/lib/calculator";

const OPS: CalcOp[] = ["÷", "×", "-", "+"];

/**
 * New gaps run N29: a simple on-screen calculator a student can open during a question, live or in an assignment.
 * Nothing it computes is sent anywhere or saved; it resets when closed.
 */
export function CalculatorButton() {
  const say = useSay();
  const [state, setState] = useState(CALC_INITIAL);
  return (
    <details className="calculator-pop" onToggle={(e) => { if (!e.currentTarget.open) setState(CALC_INITIAL); }}>
      <summary aria-label={say("Calculator")} title={say("Calculator")}><CalculatorIcon size={18} aria-hidden="true" /></summary>
      <div className="calculator">
        <output className="calculator-display" aria-live="polite">{state.display}</output>
        <div className="calculator-grid">
          <button type="button" className="btn btn-light" onClick={() => setState(pressClear())}>C</button>
          <button type="button" className="btn btn-light" onClick={() => setState(pressBackspace(state))} aria-label={say("Backspace")}>⌫</button>
          <button type="button" className="btn btn-light" onClick={() => setState((s) => pressOp(s, "÷"))}>÷</button>
          <button type="button" className="btn btn-light" onClick={() => setState((s) => pressOp(s, "×"))}>×</button>
          {["7", "8", "9"].map((d) => (
            <button key={d} type="button" className="btn btn-light" onClick={() => setState((s) => pressDigit(s, d))}>{d}</button>
          ))}
          <button type="button" className="btn btn-light" onClick={() => setState((s) => pressOp(s, "-"))}>-</button>
          {["4", "5", "6"].map((d) => (
            <button key={d} type="button" className="btn btn-light" onClick={() => setState((s) => pressDigit(s, d))}>{d}</button>
          ))}
          <button type="button" className="btn btn-light" onClick={() => setState((s) => pressOp(s, "+"))}>+</button>
          {["1", "2", "3"].map((d) => (
            <button key={d} type="button" className="btn btn-light" onClick={() => setState((s) => pressDigit(s, d))}>{d}</button>
          ))}
          <button type="button" className="btn btn-primary calculator-equals" onClick={() => setState((s) => pressEquals(s))}>=</button>
          <button type="button" className="btn btn-light calculator-zero" onClick={() => setState((s) => pressDigit(s, "0"))}>0</button>
          <button type="button" className="btn btn-light" onClick={() => setState((s) => pressDecimal(s))}>.</button>
        </div>
      </div>
    </details>
  );
}
