"use client";

import { Pause, Play } from "lucide-react";
import { useCountdown } from "@/components/Stage";
import type { AutoNext } from "@/lib/autoNext";
import { type Say, useSay } from "@/lib/say";

function whyItWaits(waitingFor: NonNullable<AutoNext["waitingFor"]>, say: Say): string {
  if (waitingFor === "PICKS") return say("The next question waits until every pick and vote is in.");
  if (waitingFor === "BOARD") return say("The next question waits while the shared board is open.");
  if (waitingFor === "SUMMIT") return say("A team is at the summit, so you choose: play on, or end the game.");
  return say("Talk about these answers for as long as you like. You open the next question.");
}

/** "Next question opens by itself": the countdown on the classroom screen, with Pause. The Next button above still works. */
export function AutoNextBar({ next, serverNow, onPause, onCarryOn }: {
  next: AutoNext;
  serverNow: () => number;
  onPause: () => void;
  onCarryOn: () => void;
}) {
  const say = useSay();
  const left = useCountdown(next.endsAt || null, serverNow);
  if (next.waitingFor) return <p className="auto-next" role="status">{whyItWaits(next.waitingFor, say)}</p>;
  const isCounting = !next.paused && next.endsAt > 0;
  return (
    <div className="auto-next">
      {/* Read out once as it starts or stops, never every second. */}
      <p className="sr-only" role="status">
        {next.paused ? say("Paused. Nothing opens until you carry on.")
          : next.opens === "STANDINGS" ? say("The next screen opens by itself.") : say("The next question opens by itself.")}
      </p>
      <span className="gl-pill" aria-hidden="true">
        {next.paused ? say("Paused. Nothing opens until you carry on.")
          : !isCounting ? null
          : next.opens === "STANDINGS" ? say("Next screen in {left}", { left }) : say("Next question in {left}", { left })}
      </span>
      <button type="button" className="gl-quiet" onClick={next.paused ? onCarryOn : onPause}>
        {next.paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        {next.paused ? say("Carry on") : say("Pause the countdown")}
      </button>
    </div>
  );
}
