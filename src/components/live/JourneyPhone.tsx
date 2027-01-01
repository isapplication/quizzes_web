"use client";

import { EscapeBeatBar, EscapeFinal, EscapePush, EscapeStep, EscapeStop, EscapeThrough } from "@/components/live/ClassEscape";
import { TrekBeatBar, TrekFinal, TrekPush, TrekStep, TrekStop, TrekThrough } from "@/components/live/GlobeTrekLazy";
import type { Ending, EscapePhone, Mine, Place } from "@/lib/classEscape";

/*
 * The two journeys a class can make together, on a phone: a Globe Trek when the game server named a route, else a class
 * escape. They are played the same way, so PlayerGame shows these and does not ask which one it is.
 */

export const JourneyStep = ({ place }: { place: Place }) => (place.trek ? <TrekStep place={place} /> : <EscapeStep place={place} />);

/** Under a right answer that moved the class. */
export const JourneyPush = ({ place }: { place: Place }) => (place.trek ? <TrekPush /> : <EscapePush />);

export const JourneyStop = ({ phone, finished }: { phone: EscapePhone; finished: boolean }) =>
  (phone.place.trek ? <TrekStop phone={phone} finished={finished} /> : <EscapeStop phone={phone} finished={finished} />);

export const JourneyBeatBar = (beat: { phone: EscapePhone; answer: string | null; serverNow: () => number }) =>
  (beat.phone.place.trek ? <TrekBeatBar {...beat} /> : <EscapeBeatBar {...beat} />);

/** The phone once the class has arrived while others finish. */
export const JourneyThrough = ({ place }: { place: Place }) => (place.trek ? <TrekThrough /> : <EscapeThrough place={place} />);

export const JourneyFinal = (end: { ending: Ending | null; mine: Mine | null; stars: number }) =>
  (end.ending?.place.trek ? <TrekFinal {...end} /> : <EscapeFinal {...end} />);
