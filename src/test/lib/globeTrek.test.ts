import { readFileSync } from "node:fs";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Box3, type Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { FlatMap, TrekEnd, TrekHost, TrekPreview, TrekReport } from "../../components/live/GlobeTrek";
import { TrekBeatBar, TrekFinal, TrekPush, TrekStep, TrekStop } from "../../components/live/GlobeTrekPhone";
import { GlobeTrekSetup } from "../../components/live/GlobeTrekSetup";
import { escapeAfter, type EscapePhone, hostEscapeAfter, type HostEscape, type Mine, parseEnding, parseEscapeReport, parsePlace, type Place } from "../../lib/classEscape";
import { estimateTrek, globeMinutes, globeProblem, globeRequest, NEW_GLOBE } from "../../lib/globeSetup";
import { globeView, journeyLine, myTrekLines, onRoute, stopOutcome, stopText, TREKS, trekNews, trekOf, trekOutcome, trekStepText } from "../../lib/globeTrek";
import { demoScenesOfGame, GLOBE_TREK_HOW, globeTrekScenes, howToPlayGame } from "../../lib/howToPlay";
import { parseOwnHost } from "../../lib/ownPace";
import { english as say, sayIn } from "../../lib/say";
import { VEHICLES } from "../../lib/stage3d/globeVehicles";

/*
 * Globe Trek's web side. The game server decides every step and stop (GlobeTest, GlobeTrekGameTest); these check that its
 * messages are read safely, that what the class is told is true of where it is, that nobody is named or ranked, and that
 * nothing is told by the picture alone. Whether the routes stay on land and water is in globePath.test.ts.
 */

type Msg = Record<string, unknown>;
const show = <P extends object>(c: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(c, props));
const raw = (more: Msg = {}): Msg => ({ route: 50, legs: 5, shelters: [10, 20, 30, 40, 50], step: 0, opened: 0, escaped: false, trek: "OCEAN", flatOnly: false, ...more });
const place = (more: Msg = {}): Place => parsePlace(raw(more))!;
const result = (more: Msg = {}) => ({ shelter: 2, attempt: 1, legs: 5, answered: 10, right: 6, opens: true, escaped: false, ...more }) as never;
const mine = (more: Partial<Mine> = {}): Mine => ({ reached: 0, right: 0, pushes: 0, beatsAnswered: 0, beatsRight: 0, awards: [], ...more }) as Mine;
const OWN = parseOwnHost({ startsAt: 1000, endsAt: 301_000, serverTime: 2000, right: 12, moving: 3, finished: 0, offline: 0, stuck: 0, dots: [{ fill: 40, state: 0 }] })!;
const host = (more: Msg = {}): HostEscape => hostEscapeAfter(null, { type: "ownStart", endsAt: 301_000, escape: { ...raw(more), right: 12, pushes: 12, totalMs: 300_000, addsLeft: 2 } })!;

describe("the setup card", () => {
  const on = { ...NEW_GLOBE, on: true };

  it("sends nothing when it is off or the game has no own-pace round, and only its own fields when it is on", () => {
    expect(globeRequest(NEW_GLOBE, true)).toEqual({});
    expect(globeRequest(on, false)).toEqual({});
    expect(globeRequest({ ...on, route: "RIVERS" }, true)).toEqual({ payoff: "GLOBE", picture: null, globeRoute: "RIVERS" });
  });

  it("names what stops it with the API's own codes, and says what to do", () => {
    expect(globeProblem(NEW_GLOBE, 1, 2, say)).toBeNull();
    expect(globeProblem(on, 9, 5, say)).toBeNull();
    expect(globeProblem(on, 20, 3, say)?.code).toBe("invalid_globe_length");
    expect(globeProblem(on, 8, 5, say)?.code).toBe("too_few_globe_questions");
    expect(globeProblem(on, 8, 5, say)?.message).toMatch(/This quiz has 8\. Add more questions, or play a plain Own-pace round\.$/);
    expect(globeProblem({ ...on, route: "RIVERS" }, 9, 5, say)?.message).toMatch(/needs 10 questions.*Choose a shorter route, or add questions\.$/);
    expect([2, 3, 5, 10].map(globeMinutes)).toEqual([5, 5, 5, 10]);
  });

  it("is one switch until it is on, then offers every route with what it needs", () => {
    const off = show(GlobeTrekSetup, { value: NEW_GLOBE, onChange: () => undefined, minutes: 5, questions: 20, note: null });
    expect(off).toContain("Make it a Globe Trek");
    expect(off).not.toContain('type="radio"');
    const html = show(GlobeTrekSetup, { value: on, onChange: () => undefined, minutes: 5, questions: 20, note: "Map teams is off now, because a round has one payoff." });
    for (const t of TREKS) expect(html).toContain(t.name);
    expect(html).toContain("(6 stops, needs 10 questions)");
    expect(html).toContain("Map teams is off now");
    expect(html).toContain(estimateTrek(on, 5, 20, say).replaceAll("'", "&#x27;"));
  });
});

describe("the routes", () => {
  it("are real places on the map, each with something to tell, and name no border", () => {
    for (const trek of TREKS) {
      for (const stop of trek.stops) {
        expect(Math.abs(stop.lat)).toBeLessThan(75);
        expect(Math.abs(stop.lon)).toBeLessThanOrEqual(180);
        expect(stop.fact, stop.name).toMatch(/^[A-Z].{25,140}\.$/);
        expect(stop.country && stop.continent, stop.name).toBeTruthy();
      }
      expect([trek.start, ...trek.stops].map((p) => p.name).join(" ") + trek.stops.map((s) => s.fact).join(" ")).not.toMatch(/border|disput|war\b/i);
    }
    expect(trekOf("NO_SUCH_ROUTE")).toBe(TREKS[0]);
  });

  it("finds the leg and how much of it is travelled, and stands on a stop until the next step", () => {
    expect(onRoute(place())).toEqual({ leg: 0, part: 0 });
    expect(onRoute(place({ step: 5 }))).toEqual({ leg: 0, part: 0.5 });
    expect(onRoute(place({ step: 10 }))).toEqual({ leg: 0, part: 1 });
    expect(onRoute(place({ step: 11 }))).toEqual({ leg: 1, part: 0.1 });
    expect(onRoute(place({ step: 50, escaped: true }))).toEqual({ leg: 4, part: 1 });
  });
});

describe("what the screens say", () => {
  it("tells where the class is going, by what, and how far it still is", () => {
    expect(journeyLine(place({ step: 5 }), say)).toMatch(/^By ship to Cape Town, about [\d,]+ km to go · Step 5 of 50 · 0 of 5 stops visited$/);
    expect(journeyLine(place({ step: 35, opened: 3 }), say)).toMatch(/^By plane to Sydney/);
    expect(journeyLine(place({ step: 10 }), say)).toMatch(/^At Cape Town · /);
    expect(trekStepText(place({ step: 12, opened: 1 }), say)).toBe("Step 12 of 50 · Next stop: Port Louis");
    // Standing on a stop: it is the next one until it opens, and then the one after it is, before anyone takes a step.
    expect(trekStepText(place({ step: 10, opened: 0 }), say)).toBe("Step 10 of 50 · Next stop: Cape Town");
    expect(trekStepText(place({ step: 10, opened: 1 }), say)).toBe("Step 10 of 50 · Next stop: Port Louis");
    expect(stopText({ shelter: 2, attempt: 2, legs: 5 }, "OCEAN", say)).toBe("Stop 2 of 5: Port Louis · second try");
  });

  it("has no losing result and no losing ending", () => {
    expect(stopOutcome(result(), say)).toBe("The journey goes on!");
    expect(stopOutcome(result({ attempt: 2, right: 1 }), say)).toBe("The journey goes on. A second try always does.");
    expect(stopOutcome(result({ opens: false, right: 1 }), say)).toBe("Not enough of us this time. One more try a little later.");
    expect(trekOutcome({ place: place({ step: 50, opened: 5, escaped: true }) }, say)).toBe("We made the whole journey, from Lisbon to Valparaíso!");
    expect(trekOutcome({ place: place({ step: 24, opened: 2 }) }, say)).toBe("We travelled as far as Port Louis.");
    expect(trekOutcome({ place: place({ step: 4 }) }, say)).toBe("We set out for Cape Town together.");
  });

  it("tells a student their own part and leaves out what did not happen", () => {
    expect(myTrekLines(mine({ reached: 7, pushes: 1, beatsAnswered: 2, beatsRight: 1 }), say).join(" ")).toBe("You reached 7 questions. You took the class 1 step further. At the stops you answered 2 and got 1 right.");
    expect(myTrekLines(mine(), say)).toEqual(["You were part of this journey."]);
    expect(myTrekLines(mine({ beatsAnswered: 1 }), say).join(" ")).not.toMatch(/0|wrong/);
  });

  it("changes its news at a new moment only, and explains the wind", () => {
    const s = host({ step: 5 });
    expect(trekNews(s, 2_000, 3, say)).toBe("");
    expect(trekNews({ ...s, place: place({ step: 9 }) }, 2_000, 3, say)).toBe("");
    expect(trekNews(s, 2_000, 0, say)).toMatch(/the wind carries us to the next stop/);
    expect(trekNews({ ...s, place: place({ step: 50, escaped: true }) }, 2_000, 0, say)).toBe("We made the whole journey!");
  });

  it("speaks every language, with the places in it", () => {
    expect(trekStepText(place(), sayIn("zh"))).toBe("第 0 步，共 50 步 · 下一站：开普敦");
    for (const code of ["fr", "zh", "pt", "es", "ar"] as const) {
      expect(journeyLine(place({ step: 5 }), sayIn(code)), code).not.toMatch(/Cape Town|\{|By ship/);
      expect(sayIn(code).known("You have already added 2 minutes, which is the most a Globe Trek takes."), code).not.toContain("already");
    }
  });
});

describe("the class screen", () => {
  const open = (escape: HostEscape, own: typeof OWN | null = OWN, now = 2_000) =>
    show(TrekHost, { escape, own, band: "35" as never, serverNow: () => now, onAddMinute: () => undefined, onEnd: () => undefined });

  it("counts down, then shows the journey in words beside the picture", () => {
    expect(open(host(), OWN, 0)).toContain("ce-count");
    const html = open(host({ step: 12, opened: 1 }));
    expect(html).toContain('<h2 id="gt-place">Cape Town</h2>');
    expect(html).toContain("South Africa · Africa");
    expect(html).toContain("Table Mountain");
    expect(html).toContain("By ship to Port Louis");
    expect(html).toContain("visited");
    expect(open(host({ step: 3 }))).toContain("This is where our journey starts.");
  });

  it("does not say a place's name twice where the country has the same one", () => {
    const html = open(host({ step: 32, opened: 3 }));
    expect(html).toContain('<h2 id="gt-place">Singapore</h2>');
    expect(html).toContain("Singapore · Asia");
  });

  it("names nobody, and has no places or points", () => {
    const html = open(host({ step: 12, opened: 1, names: ["Asha"] })) + show(TrekEnd, { ending: parseEnding({ ...raw({ step: 24, opened: 2 }), usedMs: 200_000, totalMs: 300_000, right: 24, pushes: 24 })! });
    expect(html).not.toMatch(/Asha|points|podium|award|1st/i);
    expect(html).toContain("We travelled as far as Port Louis.");
  });

  it("looks up at a stop", () => {
    const html = open(hostEscapeAfter(host({ step: 10 }), { type: "escapeHeld", escape: { ...raw({ step: 10 }) }, shelter: 1, attempt: 1, legs: 5, beatAt: 9_000, leftMs: 200_000 })!);
    expect(html).toContain("Look up!");
    expect(html).toContain("Stop 1 of 5: Cape Town");
  });
});

describe("the flat map", () => {
  const map = (more: Msg) => show(FlatMap, { view: globeView(place(more), false, say) });

  it("draws the land, every stop with its number, a tick on those behind, and what the class travels by", () => {
    const html = map({ step: 24, opened: 2 });
    expect(html.match(/class="gt-stop is-visited"/g)).toHaveLength(3);
    expect(html.match(/✓/g)).toHaveLength(2);
    for (const n of [3, 4, 5]) expect(html).toContain(">" + n + "</text>");
    expect(html.match(/class="gt-ahead"/g)).toHaveLength(5);
    expect(html.match(/class="gt-gone"/g)).toHaveLength(3);
    expect(html).not.toMatch(/NaN|undefined/);
  });

  it("can be drawn for every step of every route", () => {
    for (const trek of TREKS) {
      const shelters = trek.stops.map((_, i) => (i + 1) * 3);
      for (let step = 0; step <= shelters.length * 3; step++) expect(map({ trek: trek.code, shelters, legs: shelters.length, route: shelters.length * 3, step })).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it("is what the preview shows without a game, with every route to choose", () => {
    const html = show(TrekPreview, {});
    for (const t of TREKS) expect(html).toContain(t.name);
    expect(html).toContain("gt-map");
    expect(html).toContain("Travel to the next stop");
  });
});

describe("the phone", () => {
  const joined = (...ms: Msg[]): EscapePhone => ms.reduce<EscapePhone | null>(escapeAfter, escapeAfter(null, { type: "joined", payoff: "GLOBE", escape: raw({ step: 12, opened: 1 }) }))!;

  it("follows a Globe Trek as it follows a class escape, in this journey's words", () => {
    const phone = joined();
    expect(phone.place.trek).toBe("OCEAN");
    expect(escapeAfter(null, { type: "joined", payoff: "TOWER", escape: raw() })).toBeNull();
    expect(show(TrekStep, { place: phone.place })).toContain("Next stop: Port Louis");
    expect(show(TrekPush, {})).toContain("Your answer took the class a step further!");
    const held = joined({ type: "escapeHeld", escape: raw({ step: 20, opened: 1 }), shelter: 2, attempt: 1, legs: 5, beatAt: 9_000 });
    const stop = show(TrekStop, { phone: held, finished: false });
    expect(stop).toContain("Stop 2 of 5: Port Louis");
    expect(stop + show(TrekBeatBar, { phone: held, answer: null, serverNow: () => 0 })).not.toMatch(/oasis|caravan|storm/i);
  });

  it("ends kindly: how far the class went and the student's own part, and no place", () => {
    const ending = parseEnding({ ...raw({ step: 4 }), usedMs: 300_000, totalMs: 300_000 })!;
    const html = show(TrekFinal, { ending, mine: mine({ reached: 2 }), stars: 0 });
    expect(html).toContain("We set out for Cape Town together.");
    expect(html).toContain("You reached 2 questions.");
    expect(html).not.toMatch(/place \d|rank|lost/i);
  });
});

describe("the report", () => {
  const round = { payoff: "GLOBE", globe: { ...raw({ step: 24, opened: 2 }), usedMs: 300_000, totalMs: 300_000, right: 24, pushes: 24, beats: [] }, students: [{ name: "Asha", pushes: 9, beatsAnswered: 2, beatsRight: 1 }] };

  it("is read under its own name, and is never taken for a class escape", () => {
    expect(parseEscapeReport(round)).toBeNull();
    expect(parseEscapeReport({ escape: round.globe, students: [] }, "globe")).toBeNull();
    const html = show(TrekReport, { report: parseEscapeReport(round, "globe")!, questions: [] });
    expect(html).toContain("Across the oceans: We travelled as far as Port Louis.");
    expect(html).toContain('<th scope="row" dir="auto">Asha</th><td class="num">9</td><td class="num">1 / 2</td>');
    expect(html).toContain("never reaches the gradebook");
  });
});

describe("the vehicles", () => {
  it.each(["SHIP", "PLANE", "TRAIN"] as const)("%s is about one long, stands on the ground, looks along x and is a small drawing", (kind) => {
    const made = VEHICLES[kind]();
    let triangles = 0;
    for (const car of made.cars) {
      car.updateMatrixWorld(true);
      const solid = new Box3();
      car.traverse((thing) => {
        const mesh = thing as Mesh;
        if (!mesh.isMesh) return;
        triangles += (mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position").count) / 3;
        // The water behind a ship is not the ship.
        if (!(mesh.material as { vertexColors?: boolean }).vertexColors) solid.expandByObject(mesh);
        expect(Number.isFinite(mesh.geometry.getAttribute("position").getX(0))).toBe(true);
      });
      const size = solid.getSize(new Vector3());
      expect(solid.min.y).toBeGreaterThanOrEqual(-0.001);
      expect(size.x).toBeGreaterThan(size.y);
      expect(size.x).toBeLessThanOrEqual(1.01);
    }
    expect(triangles).toBeLessThan(1_500);
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note and demo, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "GLOBE")).toBe(GLOBE_TREK_HOW);
    expect(howToPlayGame("CLASSIC", false, "GLOBE")).not.toBe(GLOBE_TREK_HOW);
    expect(globeTrekScenes().map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "GLOBE")).toEqual(globeTrekScenes());
  });

  it("is on the host form, the class screen, the phone, the report and Every way to play, behind its switch", () => {
    const has = (file: string, parts: string[]) => {
      const text = readFileSync(file, "utf8");
      for (const part of parts) expect(text, file).toContain(part);
    };
    has("src/components/HostGame.tsx", ["...globeRequest(globe, ownPace)", "globeProblem(globe, playable, roundMinutes, say)", "{me.globeTrek && <TrekSetup", "globing || payoffTeams > 0 ? false"]);
    has("src/components/live/HostScreen.tsx", ["setTrekOn(m.payoff === GLOBE_PAYOFF)", "<TrekHost", "<TrekEnd", "m.payoff === ESCAPE_PAYOFF || m.payoff === GLOBE_PAYOFF"]);
    has("src/components/PlayerGame.tsx", ["<JourneyStep", "<JourneyBeatBar", "<JourneyStop", "<JourneyPush", "<JourneyThrough", "<JourneyFinal"]);
    has("src/app/teacher/games/[gameId]/page.tsx", ["<TrekReport report={trekReport}", 'parseEscapeReport(report.round, "globe")']);
    has("src/app/teacher/how-to-play/page.tsx", ["{me.globeTrek && (", "tryGlobe()", "GLOBE_TREK_HELP.points", "how={GLOBE_TREK_HOW} scenes={globeTrekScenes()}"]);
  });

  it("puts nothing in a page's first download but small wrappers: the places, the map and the globe are fetched", () => {
    const lazy = readFileSync("src/components/live/GlobeTrekLazy.tsx", "utf8");
    expect(lazy).not.toMatch(/^import .*(GlobeTrek|globe)/m);
    for (const page of ["components/HostGame.tsx", "components/live/HostScreen.tsx", "components/PlayerGame.tsx", "components/live/JourneyPhone.tsx", "app/teacher/games/[gameId]/page.tsx", "app/teacher/how-to-play/page.tsx"]) {
      expect(readFileSync("src/" + page, "utf8"), page).not.toMatch(/from "(?:@\/components\/live|\.)\/GlobeTrek(?:Phone|Setup)?"|from "@\/lib\/globe(?:Trek|Land|Path)"/);
    }
    // A phone never fetches the map or the globe either.
    expect(readFileSync("src/components/live/GlobeTrekPhone.tsx", "utf8")).not.toMatch(/globeLand|stage3d|GlobeTrek"/);
    expect(readFileSync("src/lib/globeTrek.ts", "utf8")).not.toMatch(/import \{(?! type)[^}]*\} from "\.\/globeLand"/);
  });
});

describe("the look", () => {
  it("is built from theme variables only, and moves nothing by itself", () => {
    const css = readFileSync("src/theme/globe-trek.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    expect(css).not.toMatch(/transition|animation/);
    expect(css).toContain("@media (forced-colors: active)");
  });

  it("stands still for people who asked for it, and when nobody can see it", () => {
    const scene = readFileSync("src/lib/stage3d/globeScene.ts", "utf8");
    for (const part of ["prefers-reduced-motion: reduce", "[data-quiet]", "document.hidden", "IntersectionObserver", "webglcontextlost", "forceContextLoss()"]) expect(scene).toContain(part);
  });
});
