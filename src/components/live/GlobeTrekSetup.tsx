"use client";

import { useId } from "react";
import { GradeChip } from "@/components/GradeChip";
import { estimateTrek, type GlobeSetupValue, globeProblem, trekQuestions } from "@/lib/globeSetup";
import { trekOf, TREKS } from "@/lib/globeTrek";
import { useSay } from "@/lib/say";
import "@/theme/class-escape.css";

/** Globe Trek on the Own-pace card: one switch, and its route once it is on. */
export function GlobeTrekSetup({ value, onChange, minutes, questions, note }: {
  value: GlobeSetupValue; onChange: (next: GlobeSetupValue) => void; minutes: number; questions: number; note: string | null;
}) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<GlobeSetupValue>) => onChange({ ...value, ...part });
  const problem = globeProblem(value, questions, minutes, say);
  return (
    <div className="ce-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it a Globe Trek")}{" "}
          <span className="muted">{say("(the whole class travels between real places on a globe: every right answer is a step, and at each stop the class answers one question together)")}</span>{" "}<GradeChip game="GLOBE" /></span>
      </label>
      {/* What the switch changed elsewhere on this card, said where the teacher is looking. */}
      <p className="muted" role="status" style={{ margin: 0 }}>{note}</p>
      {value.on && (
        <>
          <p className="muted">{say("Put the class screen where everyone can see it: the journey is on it.")}</p>
          <fieldset className="ce-legs">
            <legend>{say("The route")}</legend>
            {TREKS.map((t) => (
              <label key={t.code} className="check">
                <input type="radio" name={id + "route"} value={t.code} checked={value.route === t.code} onChange={() => set({ route: t.code })} />
                <span>{say.known(t.name)}{" "}<span className="muted">{say("({n} stops, needs {m} questions)", { n: t.stops.length, m: trekQuestions(t.code) })}</span></span>
              </label>
            ))}
          </fieldset>
          <p className="muted">{say.known(trekOf(value.route).about)}</p>
          <label htmlFor={id + "students"} style={{ fontWeight: 600 }}>{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} style={{ maxWidth: 120 }} aria-describedby={id + "hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "hint"} className="muted">{say("Only for the estimate below. The route is laid out for the students who are there when you press Start.")}</span>
          <div className={"ce-estimate" + (problem ? " is-short" : "")} role="status">{problem ? problem.message : estimateTrek(value, minutes, questions, say)}</div>
        </>
      )}
    </div>
  );
}
