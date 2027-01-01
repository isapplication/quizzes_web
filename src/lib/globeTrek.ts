/*
 * Globe Trek (interactive-3d-games-plan.md, 6.3): a payoff on the Own-pace round. The whole class travels one route round
 * the Earth; every right answer is a step, and at each stop the class answers one shared question. The journey is a class
 * escape's to the game server, so its messages are read by lib/classEscape.ts; here is what is Globe Trek's own: the
 * places, what is told about them, and the words. The setup is in lib/globeSetup.ts, so that the page where a teacher
 * hosts a game does not carry the places. Nothing here judges an answer or moves the class.
 */
import { type BeatResult, type Ending, type HostEscape, leftNow, type Mine, NEWS_MS, type Place } from "./classEscape";
import type { Outline } from "./globeLand";
import { onWay, type Way, wayKm, wayThrough } from "./globePath";
import type { TrekCode } from "./globeSetup";
import { clock } from "./ownPace";
import type { Say } from "./say";

// ---------------------------------------------------------------- the routes

export type Vehicle = "SHIP" | "PLANE" | "TRAIN";
export interface TrekPlace {
  name: string;
  country: string;
  continent: string;
  lon: number;
  lat: number;
}

export interface TrekStop extends TrekPlace {
  /** One true, plain sentence for the class. Checked by a teacher before the game is switched on for a school. */
  fact: string;
  /** How the class gets here from the place before. */
  by: Vehicle;
  /** Points a ship or a train passes on the way, so that it keeps to the sea or goes round it. */
  through?: Outline;
}

export interface Trek {
  code: TrekCode;
  name: string;
  about: string;
  start: TrekPlace;
  stops: TrekStop[];
}

/** Every place is a real one. Nothing here names or draws a border, and no place is one that countries argue over. */
export const TREKS: Trek[] = [
  {
    code: "OCEAN", name: "Across the oceans", about: "From Lisbon round Africa to Singapore, Sydney and Valparaíso, mostly by ship.",
    start: { name: "Lisbon", country: "Portugal", continent: "Europe", lon: -9.14, lat: 38.72 },
    stops: [
      { name: "Cape Town", country: "South Africa", continent: "Africa", lon: 18.42, lat: -33.92, by: "SHIP", through: [[-15, 30], [-20, 14], [-12, 3]],
        fact: "Table Mountain, behind the city, has a flat top about 3 kilometers wide." },
      { name: "Port Louis", country: "Mauritius", continent: "Africa", lon: 57.5, lat: -20.16, by: "SHIP", through: [[21, -36.5], [45, -29]],
        fact: "Mauritius was the only home of the dodo, a bird that could not fly and is now extinct." },
      { name: "Singapore", country: "Singapore", continent: "Asia", lon: 103.82, lat: 1.35, by: "SHIP", through: [[94, 6.8], [98.5, 5.6], [101, 2.5]],
        fact: "Singapore lies just north of the equator, so it is warm all year round." },
      { name: "Sydney", country: "Australia", continent: "Oceania", lon: 151.21, lat: -33.87, by: "PLANE",
        fact: "Sydney Harbour is a river valley that the rising sea filled long ago." },
      { name: "Valparaíso", country: "Chile", continent: "South America", lon: -71.62, lat: -33.05, by: "SHIP", through: [[160, -42], [167, -50], [-152, -52], [-100, -45]],
        fact: "Ships between the Atlantic and the Pacific often stopped here before the Panama Canal opened in 1914." },
    ],
  },
  {
    code: "RIVERS", name: "Rivers and mountains", about: "From Vienna on the Danube to the Nile, the Himalayas, the Grand Canyon, the Andes and the Amazon, by plane.",
    start: { name: "Vienna", country: "Austria", continent: "Europe", lon: 16.37, lat: 48.21 },
    stops: [
      { name: "Cairo", country: "Egypt", continent: "Africa", lon: 31.24, lat: 30.04, by: "PLANE",
        fact: "The Nile, one of the two longest rivers in the world, flows through the city to the Mediterranean Sea." },
      { name: "Mount Kilimanjaro", country: "Tanzania", continent: "Africa", lon: 37.35, lat: -3.07, by: "PLANE",
        fact: "This is the highest mountain in Africa, 5,895 meters high, with ice near its top although it stands close to the equator." },
      { name: "Kathmandu", country: "Nepal", continent: "Asia", lon: 85.32, lat: 27.72, by: "PLANE",
        fact: "The Himalayas, the highest mountains in the world, rise north of the city." },
      { name: "Grand Canyon", country: "United States", continent: "North America", lon: -112.11, lat: 36.1, by: "PLANE",
        fact: "The Colorado River cut this canyon, which is about 1.6 kilometers deep." },
      { name: "Cusco", country: "Peru", continent: "South America", lon: -71.97, lat: -13.53, by: "PLANE",
        fact: "Cusco is about 3,400 meters up in the Andes, the longest mountain range on land." },
      { name: "Manaus", country: "Brazil", continent: "South America", lon: -60.02, lat: -3.12, by: "PLANE",
        fact: "Near the city a dark river and a pale one flow side by side for about 6 kilometers before they mix into the Amazon." },
    ],
  },
  {
    code: "SILK_ROAD", name: "The Silk Road", about: "From Venice to Xi'an along the old trade roads between Europe and China, by ship, plane and train.",
    start: { name: "Venice", country: "Italy", continent: "Europe", lon: 12.34, lat: 45.44 },
    stops: [
      { name: "Istanbul", country: "Türkiye", continent: "Europe and Asia", lon: 28.98, lat: 41.01, by: "SHIP",
        through: [[13.3, 44.6], [15.5, 42.8], [18.9, 40.6], [20, 37.5], [22.4, 35.9], [24.7, 37.3], [25.4, 39.4], [27.5, 40.5]],
        fact: "The city stands on two continents, Europe and Asia, with the Bosphorus between them." },
      { name: "Samarkand", country: "Uzbekistan", continent: "Asia", lon: 66.96, lat: 39.65, by: "PLANE",
        fact: "Traders on the Silk Road met here for more than a thousand years." },
      { name: "Almaty", country: "Kazakhstan", continent: "Asia", lon: 76.89, lat: 43.24, by: "TRAIN", through: [[69.3, 41.3], [71.4, 42.9]],
        fact: "Wild apple trees in the mountains near here are ancestors of the apples we eat." },
      { name: "Dunhuang", country: "China", continent: "Asia", lon: 94.66, lat: 40.14, by: "TRAIN", through: [[82, 44.6], [87.6, 43.8]],
        fact: "Caves at the edge of the desert hold paintings that were begun more than 1,600 years ago." },
      { name: "Xi'an", country: "China", continent: "Asia", lon: 108.94, lat: 34.34, by: "TRAIN", through: [[103.8, 36.1]],
        fact: "An army of clay soldiers was made here more than 2,000 years ago to guard an emperor's tomb." },
    ],
  },
];

/** The route with this name; the first one for a name this page does not know yet. */
export const trekOf = (code: string | null): Trek => TREKS.find((t) => t.code === code) ?? TREKS[0];

/** Each leg's way over the Earth, worked out once for a route. */
const WAYS = new Map<TrekCode, Way[]>();
export function waysOf(trek: Trek): Way[] {
  let ways = WAYS.get(trek.code);
  if (!ways) {
    ways = trek.stops.map((stop, i) => {
      const from = i === 0 ? trek.start : trek.stops[i - 1];
      return wayThrough([[from.lon, from.lat], ...(stop.through ?? []), [stop.lon, stop.lat]]);
    });
    WAYS.set(trek.code, ways);
  }
  return ways;
}

/** Where the class is: {@code leg} from 0, and how much of that leg it has travelled. */
export interface OnRoute {
  leg: number;
  part: number;
}

export function onRoute(place: Place): OnRoute {
  const { shelters, step, route } = place;
  // Standing on a stop is the end of the leg that led there, until the class takes the next step.
  const leg = Math.max(0, Math.min(shelters.length - 1, shelters.findIndex((s) => step <= s)));
  const from = leg === 0 ? 0 : shelters[leg - 1];
  const long = (shelters[leg] ?? route) - from;
  return { leg, part: long > 0 ? Math.max(0, Math.min(1, (step - from) / long)) : 1 };
}

/** What both pictures draw: the route, where the class is on it, and how many stops have opened. */
export interface GlobeView {
  trek: Trek;
  at: OnRoute;
  opened: number;
  /** The class is at a stop: the picture comes closer. */
  close: boolean;
  /** Each place's name in the reader's language, the start first. */
  names: string[];
}

export function globeView(place: Place, close: boolean, say: Say): GlobeView {
  const trek = trekOf(place.trek);
  return { trek, at: onRoute(place), opened: place.opened, close: close || place.escaped, names: [trek.start, ...trek.stops].map((p) => say.known(p.name)) };
}

export const whereNow = ({ trek, at }: Pick<GlobeView, "trek" | "at">) => onWay(waysOf(trek)[at.leg], at.part);

// ---------------------------------------------------------------- words for the screens

/** The first stop that has not opened yet: the class is on its way there, or waits at it. After the last one, the last. */
export function nextStop(place: Place): TrekStop {
  const { stops } = trekOf(place.trek);
  return stops[Math.min(place.opened, stops.length - 1)];
}

/** "Step 12 of 60. Next stop: Singapore." The phone shows this much and no more. */
export function trekStepText(place: Place, say: Say): string {
  const stepped = say("Step {n} of {m}", { n: place.step, m: place.route });
  return place.escaped ? stepped : stepped + " · " + say("Next stop: {place}", { place: say.known(nextStop(place).name) });
}

/** "Stop 2 of 5: Port Louis", and that it is the second try when it is. */
export function stopText(b: { shelter: number; attempt: number; legs: number }, trek: string | null, say: Say): string {
  const name = trekOf(trek).stops[b.shelter - 1]?.name ?? "";
  return say("Stop {n} of {m}: {place}", { n: b.shelter, m: b.legs, place: say.known(name) }) + (b.attempt > 1 ? " · " + say("second try") : "");
}

/** What the class's answers to a shared question did. It says how the class did together and never who was wrong. */
export function stopOutcome(r: Pick<BeatResult, "opens" | "escaped" | "attempt" | "answered" | "right">, say: Say): string {
  if (r.escaped) return say("We made the whole journey!");
  if (r.opens) return r.attempt > 1 && r.right * 2 < Math.max(1, r.answered) ? say("The journey goes on. A second try always does.") : say("The journey goes on!");
  return say("Not enough of us this time. One more try a little later.");
}

/** The whole picture in words: the vehicle, where it is going, how far that still is, and the stops behind. */
export function journeyLine(place: Place, say: Say): string {
  const trek = trekOf(place.trek);
  const { leg, part } = onRoute(place);
  const stop = trek.stops[leg];
  const left = Math.round((wayKm(waysOf(trek)[leg]) * (1 - part)) / 100) * 100;
  const where = { place: say.known(stop.name), n: left.toLocaleString(say.tag ?? "en-US") };
  const going = part === 1 || left === 0 ? say("At {place}", { place: where.place })
    : stop.by === "SHIP" ? say("By ship to {place}, about {n} km to go", where)
      : stop.by === "TRAIN" ? say("By train to {place}, about {n} km to go", where) : say("By plane to {place}, about {n} km to go", where);
  return [going, say("Step {n} of {m}", { n: place.step, m: place.route }), say("{n} of {m} stops visited", { n: place.opened, m: place.legs })].join(" · ");
}

/** The one line of news under the journey, read out by a screen reader: it changes a few times in a round, never with every step. */
export function trekNews(s: HostEscape, now: number, moving: number, say: Say): string {
  if (s.place.escaped) return moving > 0 ? say("We made the whole journey! Students are finishing the question they are on.") : say("We made the whole journey!");
  if (s.addedAt > 0 && now - s.addedAt < NEWS_MS) return say("The teacher gave us another minute.");
  const left = leftNow(s, now);
  if (left <= 0) return moving > 0 ? say("The clock has stopped. Right answers still count while students finish the question they are on.") : say("The clock has stopped.");
  if (left <= 30_000 && left > 30_000 - NEWS_MS) return say("30 seconds left");
  if (left <= 60_000 && left > 60_000 - NEWS_MS) return say("1 minute left");
  if (s.tryAgain) return say("We wait at this stop a little longer. One more try soon.");
  return moving === 0 ? say("Everyone has answered their own questions, so the wind carries us to the next stop.") : "";
}

/** How the journey ended, in one kind and true line. There is no losing one. */
export function trekOutcome({ place }: Pick<Ending, "place">, say: Say): string {
  const trek = trekOf(place.trek);
  if (place.escaped) return say("We made the whole journey, from {from} to {place}!", { from: say.known(trek.start.name), place: say.known(trek.stops[trek.stops.length - 1].name) });
  const reached = place.shelters.filter((s) => place.step >= s).length;
  if (reached > 0) return say("We travelled as far as {place}.", { place: say.known(trek.stops[reached - 1].name) });
  return say("We set out for {place} together.", { place: say.known(trek.stops[0].name) });
}

/** A student's own part in a few short sentences. What did not happen is not said. */
export function myTrekLines(m: Mine, say: Say): string[] {
  const lines: string[] = [];
  if (m.reached > 0) lines.push(m.reached === 1 ? say("You reached 1 question.") : say("You reached {n} questions.", { n: m.reached }));
  if (m.pushes > 0) lines.push(m.pushes === 1 ? say("You took the class 1 step further.") : say("You took the class {n} steps further.", { n: m.pushes }));
  if (m.beatsAnswered > 0) {
    lines.push(m.beatsRight > 0 ? say("At the stops you answered {n} and got {m} right.", { n: m.beatsAnswered, m: m.beatsRight })
      : say("At the stops you answered {n} with the class.", { n: m.beatsAnswered }));
  }
  return lines.length > 0 ? lines : [say("You were part of this journey.")];
}

// ---------------------------------------------------------------- the report

/** "3:20 of 5:00", and the minutes that were added. */
export function timeUsedText(e: Ending, say: Say): string {
  return say("{time} of {total}", { time: clock(e.usedMs), total: clock(e.totalMs) })
    + (e.adds > 0 ? " · " + (e.adds === 1 ? say("1 minute added") : say("{n} minutes added", { n: e.adds })) : "");
}
