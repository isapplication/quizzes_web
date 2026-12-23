"use client";

import { useSay } from "@/lib/say";
import { missText, pulseTitle, Struggling } from "@/lib/pulse";

/**
 * Gap 24: who has missed the last few questions in a row. Closed until the teacher opens it, because the class screen may
 * be on a projector; names follow the "hide student names" setting.
 */
export function ClassPulse({ pulse, nameOf }: { pulse: Struggling[]; nameOf: (id: string, name: string) => string }) {
  const say = useSay();
  return (
    <details className="gl-card class-pulse">
      <summary>{say.known(pulseTitle(pulse.length))} <span className="muted">{say("(open it on your own screen, not the projector)")}</span></summary>
      {pulse.length > 0 && (
        <ul>
          {pulse.map((p) => <li key={p.id}><strong>{nameOf(p.id, p.name)}</strong> {say.known(missText(p.misses))}</li>)}
        </ul>
      )}
    </details>
  );
}
