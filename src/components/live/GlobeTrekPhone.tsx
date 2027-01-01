"use client";

import { EscapeBeatBar, EscapeStop } from "@/components/live/ClassEscape";
import type { Ending, EscapePhone, Mine, Place } from "@/lib/classEscape";
import { myTrekLines, stopOutcome, stopText, trekOutcome, trekStepText } from "@/lib/globeTrek";
import { useSay } from "@/lib/say";

/*
 * Globe Trek on a phone: words only, in place of the class escape's. PlayerGame fetches this file when a phone joins a
 * Globe Trek, so that no other game carries the places. The globe itself is on the class screen and never on a phone.
 */

/** The phone's one line about the journey, above the student's own questions. */
export function TrekStep({ place }: { place: Place }) {
  const say = useSay();
  return <p className="ce-phone-step"><span className="ce-chip">{trekStepText(place, say)}</span></p>;
}

/** Under a right answer: what it did for the class. */
export function TrekPush() {
  const say = useSay();
  return <p className="gl-card ce-push" role="status">{say("Your answer took the class a step further!")}</p>;
}

export function TrekStop({ phone, finished }: { phone: EscapePhone; finished: boolean }) {
  const say = useSay();
  return <EscapeStop phone={phone} finished={finished} label={phone.held ? stopText(phone.held, phone.place.trek, say) : undefined} outcome={phone.result ? stopOutcome(phone.result, say) : undefined} />;
}

export function TrekBeatBar({ phone, answer, serverNow }: { phone: EscapePhone; answer: string | null; serverNow: () => number }) {
  const say = useSay();
  return <EscapeBeatBar phone={phone} answer={answer} serverNow={serverNow} label={phone.beat ? stopText(phone.beat, phone.place.trek, say) : undefined} />;
}

/** The phone once the class has reached the last stop while others finish. */
export function TrekThrough() {
  const say = useSay();
  return (
    <div className="gl-center gl-in">
      <div className="gl-big" role="status">{say("We made the whole journey!")}</div>
      <div className="gl-sub">{say("Waiting for the class")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>
    </div>
  );
}

/** A student's own ending: how far the class travelled and their own part. Nobody is placed, and there is no losing screen. */
export function TrekFinal({ ending, mine, stars }: { ending: Ending | null; mine: Mine | null; stars: number }) {
  const say = useSay();
  return (
    <>
      {ending && <p className="gl-big" role="status">{trekOutcome(ending, say)}</p>}
      {stars > 0 && <div className="gl-big" role="img" aria-label={say(stars === 1 ? "You earned {n} star" : "You earned {n} stars", { n: stars })}>{"⭐".repeat(Math.min(stars, 10))}</div>}
      {mine && <div className="gl-card ce-mine"><p>{myTrekLines(mine, say).join(" ")}</p></div>}
    </>
  );
}
