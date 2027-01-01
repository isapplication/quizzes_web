"use client";

import { useRouter } from "next/navigation";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { myGroups } from "@/lib/classGroups";
import { isIndependent, useMe } from "@/lib/me";
import {
  COMBAT_MODES, CONFIDENCE_MODES, DEDUCTION_MODES, GAME_MODES, type GameModeValue, SCREEN_ONLY_MODES, TAKE_MODES, TEAM_TALK_SECONDS,
} from "@/components/Stage";
import { CONFIDENCE_PRESET, type ModeChoice } from "@/lib/confidencePreset";
import { PRESENTATION_PRESET, serverMode } from "@/lib/presentationPreset";
import { lookChoices } from "@/lib/gameLook";
import { SKINS } from "@/lib/gameSkin";
import { writeHideNames } from "@/lib/hideNames";
import { CHARACTERS } from "@/lib/characters";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { SPARK, isSpark } from "@/lib/spark";
import { DEFAULT_TILES, fairBoard, TILE_SIZES } from "@/lib/tileBoard";
import { raceAllowed } from "@/lib/raceFinish";
import { DEFAULT_SUMMIT, DEFAULT_TALK, movingText, SUMMITS, TALK_SECONDS } from "@/lib/howSure";
import { PictureSetup } from "@/components/live/PictureReveal";
import { NEW_SETUP, revealRequest, type RevealSetup, setupProblem } from "@/lib/pictureReveal";
import { EscapeSetup } from "@/components/live/ClassEscape";
import { CubeSetup } from "@/components/live/CubeLines";
import { TowerSetup } from "@/components/live/TowerTeams";
import { TrekSetup } from "@/components/live/GlobeTrekLazy";
import { MapSetup } from "@/components/live/MapTeams";
import { CUBE_MINUTES, cubeMinutes, cubeProblem, cubeRequest, type CubeSetupValue, NEW_CUBE } from "@/lib/cubeLines";
import { NEW_TOWER, TOWER_MINUTES, towerMinutes, towerProblem, towerRequest, type TowerSetupValue } from "@/lib/towerTeams";
import { GLOBE_MINUTES, globeMinutes, globeProblem, globeRequest, type GlobeSetupValue, NEW_GLOBE } from "@/lib/globeSetup";
import { MAP_MINUTES, mapMinutes, mapProblem, mapRequest, type MapSetupValue, NEW_MAP } from "@/lib/mapTeams";
import { ESCAPE_MINUTES, escapeMinutes, escapeProblem, escapeRequest, type EscapeSetupValue, NEW_ESCAPE } from "@/lib/classEscape";
import { DEFAULT_ROUND_MINUTES, estimateText, MIN_ROUND_QUESTIONS, ROUND_MINUTES, tooFewQuestions } from "@/lib/ownPace";
import { BUILD_GOALS, type BuildGoalLevel, type BuildTheme, STEP_THEMES, type StepTheme } from "@/lib/build";
import { MONSTERS, type MonsterKind, TOUGHNESS, type ToughnessLevel } from "@/lib/combat";
import { Clock, Copy, Check, Users } from "lucide-react";
import { GoodForThisQuiz } from "@/components/GoodForThisQuiz";
import { GradeChip } from "@/components/GradeChip";
import { HowToPlay } from "@/components/HowToPlay";
import { type GameSuggestions, inFitOrder } from "@/lib/gameFit";
import { NEXT_AFTER_SECONDS } from "@/lib/autoNext";
import { type LastChoices, type Places, readLastChoices, rememberChoice } from "@/lib/lastChoices";
import { CLASS_ESCAPE_HELP, CUBE_LINES_HELP, demoScenes, GLOBE_TREK_HELP, HOW_TO_PLAY, MAP_TEAMS_HELP, PICTURE_REVEAL_HELP, RACE_FINISH_HELP, TOWER_TEAMS_HELP } from "@/lib/howToPlay";
import { useSay } from "@/lib/say";
import { GRADE_CHOICES } from "@/lib/joinDetails";

/** Every way to play, in the order the cards show: Classic, its Confidence preset, the other modes, Presentation. */
export const MODE_CHOICES = [GAME_MODES[0], CONFIDENCE_PRESET, ...GAME_MODES.slice(1), PRESENTATION_PRESET];

/** The ways to play that are a switch on one of those modes, by their names on the server. */
const SWITCHED_ON: Record<string, string> = {
  PICTURE: PICTURE_REVEAL_HELP.title, ESCAPE: CLASS_ESCAPE_HELP.title, MAP: MAP_TEAMS_HELP.title, CUBE: CUBE_LINES_HELP.title, TOWER: TOWER_TEAMS_HELP.title, GLOBE: GLOBE_TREK_HELP.title, RACE_FINISH: RACE_FINISH_HELP.title,
};

/** The title of any way to play; undefined for one this page has no card or switch for. */
function gameName(game: string): string | undefined {
  return SWITCHED_ON[game] ?? MODE_CHOICES.find((m) => m.value === game)?.label;
}

/** How long a wrong answer can hold a player back on the next question. */
const WRONG_PENALTY_SECONDS = [0, 3, 5, 10];

/** A setting left empty is off; anything that isn't a whole number above zero counts as empty. */
function orOff(value: string): number | null {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** One of the workspace's own quizzes, or a library quiz played in place (nothing is copied). */
export type HostTarget = { quizId: string } | { libraryQuizId: string };

/**
 * "Host a live game": the mode (Classic, Team with 2 to 6 teams, untimed Accuracy, Lecture, Unplugged, Tile Board, or Build Together
 * with its teams and class goal), the game look (the quiz's grade,
 * or another), who can join (a school can limit it to its signed-in students and a class), then the host screen. The
 * same box on a teacher's own quiz and on a library quiz.
 */
export function HostGame({ target, playable, total, grade, moving = playable, suggestions, editQuiz, themed = false }: {
  target: HostTarget; playable: number; total: number; grade: number;
  /** How sure are we?: how many of those questions can move a team (a one-answer question). */
  moving?: number;
  /** The games that suit this quiz, from the API; without them the list is in its usual order. */
  suggestions?: GameSuggestions | null;
  /** The quiz's editor, for a teacher who may add a course to it. */
  editQuiz?: string;
  /** The quiz has its own theme, so a game starts with it unless the teacher picks another skin. */
  themed?: boolean;
}) {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const school = !isIndependent(me);
  // What suits these grades, and what this teacher last chose for them, which wins. Both only while suggestions are on.
  const [start] = useState<LastChoices>(() => (suggestions ? { ...suggestions.defaults, ...readLastChoices(me.userId, grade) } : {}));
  const remember = (choice: LastChoices) => { if (suggestions) rememberChoice(me.userId, grade, choice); };
  const [signedInOnly, setSignedInOnly] = useState(false);
  const [classCode, setClassCode] = useState("");
  // "Confidence" is a card in the list, but the server sees a Classic game with the bet switched on (Part item G4).
  const [choice, setChoice] = useState<ModeChoice>("CLASSIC");
  const confidenceGame = choice === "CONFIDENCE";
  const mode: GameModeValue = serverMode(choice);
  const [confidence, setConfidence] = useState(false);
  // Gap 6: power-ups, never together with Confidence (both change points; the API refuses both).
  const [powerUps, setPowerUps] = useState(false);
  // Race finish (race-finish-design.md): the game ends with a boat race; only Classic, Team and Accuracy may have one.
  const [race, setRace] = useState(false);
  // Nobody joins an Unplugged or Tile Board game on a device, so none of the player settings apply to them.
  const unplugged = SCREEN_ONLY_MODES.includes(mode);
  const tileBoard = mode === "TILE_BOARD";
  // How sure are we?: teams on phones climb by how sure they were; it sets its own talk time, and ends at the summit.
  const howSure = mode === "HOW_SURE";
  // Own-pace round: everyone goes at their own speed against one clock; it sets its own end, returns and points.
  const ownPace = mode === "OWN_PACE";
  const [roundMinutes, setRoundMinutes] = useState<number>(DEFAULT_ROUND_MINUTES);
  const [ownSame, setOwnSame] = useState(false);
  const [hsTalk, setHsTalk] = useState<number>(DEFAULT_TALK);
  const [hsSummit, setHsSummit] = useState<number>(DEFAULT_SUMMIT);
  const [tileCount, setTileCount] = useState<number>(DEFAULT_TILES);
  const [tileSteal, setTileSteal] = useState(false);
  const [tileCover, setTileCover] = useState(true);
  const canBoost = CONFIDENCE_MODES.includes(mode);
  // The Combat games (consent-gated-games-plan.md C2): the school switches them on, and each student says yes first.
  // Consent belongs to a student, and a guest with a PIN is nobody, so these games only take signed-in students.
  const combat = COMBAT_MODES.includes(mode);
  const brawling = mode === "MONSTER_BRAWL";
  // Strike and Shield (C5) is a Combat game, so it sits behind the same switch and the same consent. It is a team
  // game, and a pick follows each right answer as in the collect-and-take games.
  const striking = mode === "STRIKE_SHIELD";
  // The collect-and-take games (C3): their own school switch and their own consent, and signed-in students only for the
  // same reason. A pick follows each fully right answer, so the right answer can't be kept back in them.
  const taking = TAKE_MODES.includes(mode);
  // Fossil Hunt (C4): its own school switch and its own consent again, and the same rules as the collect-and-take games.
  // Each round the game deals a Trickster card, and a guess names a dinosaur, never a classmate.
  const hunting = mode === "FOSSIL_HUNT";
  // Trust No One (C6): the same Deduction switch and consent as Fossil Hunt. Crews of 4 to 6 share hints and vote on an
  // alias; the right answer is shown after each question, so a hint can be checked against it.
  const crewing = mode === "TRUST_NO_ONE";
  // Either Deduction game.
  const deducing = DEDUCTION_MODES.includes(mode);
  // A pick follows each fully right answer in these games, so the right answer is always shown.
  const picking = taking || hunting || striking || crewing;
  // Any kind of consent-gated game.
  const gated = combat || taking || deducing;
  const [monster, setMonster] = useState<MonsterKind>("BLOB");
  const [toughness, setToughness] = useState<ToughnessLevel>("NORMAL");
  // Classic and Team have a countdown, so the teacher picks how speed counts (wave 1, F4a). Thinking time is the default.
  const timedMode = mode === "CLASSIC" || mode === "TEAM" || mode === "RELAY" || gated;
  const [scoring, setScoring] = useState<"THINKING" | "SPEED">("THINKING");
  // Grade-fit (wave 1, F4c): places on the leaderboard and podium follow the game look's grade unless the teacher picks.
  const [reveal, setReveal] = useState<RevealSetup>(NEW_SETUP);
  /** A picture reveal on this Own-pace round: nobody is ranked, so the places setting has nothing to set. */
  const revealing = ownPace && reveal.on;
  const [escape, setEscape] = useState<EscapeSetupValue>(NEW_ESCAPE);
  /** A class escape on this Own-pace round: its own switch says whether places show, and the ending is the class's journey. */
  const escaping = ownPace && escape.on;
  const [land, setLand] = useState<MapSetupValue>(NEW_MAP);
  /** Map teams on this Own-pace round: the only one with teams. It compares teams and never ranks a student. */
  const mapping = ownPace && land.on;
  const [cube, setCube] = useState<CubeSetupValue>(NEW_CUBE);
  /** Cube Lines on this Own-pace round: teams too, sharing one cube. */
  const cubing = ownPace && cube.on;
  const [tower, setTower] = useState<TowerSetupValue>(NEW_TOWER);
  /** Tower teams on this Own-pace round: teams too, each with a tower of its own. */
  const towering = ownPace && tower.on;
  const [globe, setGlobe] = useState<GlobeSetupValue>(NEW_GLOBE);
  /** A Globe Trek on this Own-pace round: the whole class makes one journey, so there are no places at all. */
  const globing = ownPace && globe.on;
  /** The payoffs with teams, by how many teams each has: no student is ranked in any of them. */
  const payoffTeams = mapping ? land.teams : cubing ? cube.teams : towering ? tower.teams : 0;
  /** What switching one payoff on changed elsewhere on the card: the other payoff went off, or the round got longer. */
  const [payoffNote, setPayoffNote] = useState<{ on: "PICTURE" | "ESCAPE" | "MAP" | "CUBE" | "TOWER" | "GLOBE"; text: string } | null>(null);
  const canRank = mode !== "LECTURE" && mode !== "BUILD" && !revealing && !escaping && !globing && payoffTeams === 0;
  const [places, setPlaces] = useState<Places>(start.places ?? "GRADE");
  // Never more teams than questions, so each has a turn.
  const [teams, setTeams] = useState(() => Math.max(2, Math.min(start.teams ?? 2, playable)));
  // Team and Build Together share the team settings; Build Together adds the class goal (build-together-plan.md B6).
  const teamMode = mode === "TEAM" || mode === "BUILD" || mode === "RELAY" || mode === "LASER_TAG" || striking || tileBoard || howSure;
  const relay = mode === "RELAY";
  const building = mode === "BUILD";
  const exploring = mode === "EXPLORE";
  // The teacher's Next opens each question: not in Explore, an Own-pace round or a Tile Board.
  const teacherPaced = !exploring && !ownPace && !tileBoard;
  const [worldMap, setWorldMap] = useState(1);
  const [buildGoal, setBuildGoal] = useState<BuildGoalLevel>("NORMAL");
  const [buildTheme, setBuildTheme] = useState<BuildTheme>("SKYLINE");
  // Team games (Wave 2d): one device per player or per team, a talk pause, and names the teacher may change.
  const [teamDevices, setTeamDevices] = useState<"EACH" | "SHARED">("EACH");
  const [talk, setTalk] = useState(5);
  const fair = fairBoard(playable, tileCount, teams);
  const [builtInNames, setBuiltInNames] = useState<string[]>([]);
  const [teamNames, setTeamNames] = useState<string[]>([]);
  const looks = lookChoices(grade);
  const [look, setLook] = useState(looks[0].value);
  const [skin, setSkin] = useState<string>(themed ? "QUIZ" : "");
  const [shuffle, setShuffle] = useState(false);
  const [hideNames, setHideNames] = useState(start.hideNames ?? false);
  const [roomCheck, setRoomCheck] = useState(false);
  // Where the game ends, and how it is paced. Empty minutes or points mean the game ends with its questions.
  const [endMinutes, setEndMinutes] = useState("");
  const [scoreGoal, setScoreGoal] = useState("");
  const [lateJoin, setLateJoin] = useState(true);
  const [nextAfterSeconds, setNextAfterSeconds] = useState(0);
  const [showCorrect, setShowCorrect] = useState(true);
  const [wrongPenalty, setWrongPenalty] = useState(0);
  const [mastery, setMastery] = useState(false);
  const [banned, setBanned] = useState<number[]>([]);
  // What players may be asked for as they join (all optional for the player); off by default.
  const [askGrade, setAskGrade] = useState(false);
  const [askCourse, setAskCourse] = useState(false);
  const [askKey, setAskKey] = useState(false);
  const [keyLabel, setKeyLabel] = useState(() => say("Roll number"));
  // The game's own grade and course (every player gets them), and whether only the school's link may join.
  const [linkGrade, setLinkGrade] = useState("");
  const [linkCourse, setLinkCourse] = useState("");
  const [requireLink, setRequireLink] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const skipped = total - playable;

  const firstGroup = myGroups(me)[0]?.code;
  useEffect(() => {
    if (firstGroup) setClassCode(firstGroup);
    // Fair game (wave 1, F11): a teacher with classes at a school hosts for signed-in students by default, so a shared
    // PIN can't fill the game; "Anyone with the PIN" is one tap away.
    if (school && firstGroup) setSignedInOnly(true);
  }, [firstGroup, school]);

  // The built-in names, loaded once when the teacher first picks Team, or switches a payoff with teams on.
  const named = teamMode || payoffTeams > 0;
  useEffect(() => {
    if (!named || builtInNames.length > 0) return;
    api<string[]>("/api/v1/live/team-names").then(setBuiltInNames).catch(() => undefined);
  }, [named, builtInNames.length]);
  const shownNames = Array.from({ length: payoffTeams || teams }, (_, i) => teamNames[i] ?? builtInNames[i] ?? "");
  // A shared team device plays as a guest, and a guest has no consent of their own, so Combat never shares a device.
  const shared = teamMode && !relay && !combat && !tileBoard && !howSure && teamDevices === "SHARED";

  // Picking a consent-gated game turns "only signed-in students" on: the API refuses to host one for guests, and the
  // one seeing that refusal would be the teacher, in front of the class.
  useEffect(() => {
    if (gated) setSignedInOnly(true);
  }, [gated]);

  // The wheel switch is offered only in a school that has prizes on; without an answer it is not offered, and stays on.
  const [prizesOn, setPrizesOn] = useState(false);
  const [wheel, setWheel] = useState(true);
  useEffect(() => {
    api<{ on: boolean }>("/api/v1/prizes/school").then((r) => setPrizesOn(r.on)).catch(() => undefined);
  }, []);

  /** The team names, the same fields in a team game and on the cards of Map teams, Cube Lines and Tower teams. */
  const nameFields = (
    <fieldset className="team-names" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Team names")}</legend>
      {shownNames.map((n, i) => (
        <label key={i} className="team-name-field">
          <span className="sr-only">{say("Team {n} name", { n: i + 1 })}</span>
          <input type="text" value={n} maxLength={20} minLength={2} required
                 onChange={(e) => setTeamNames((old) => {
                   const next = [...old];
                   for (let k = 0; k < shownNames.length; k++) next[k] = next[k] ?? builtInNames[k] ?? "";
                   next[i] = e.target.value;
                   return next;
                 })} />
        </label>
      ))}
    </fieldset>
  );

  /** A round has one payoff: switching one on switches the others off. What was switched off, in words for the teacher. */
  function switchOffOthers(on: "PICTURE" | "ESCAPE" | "MAP" | "CUBE" | "TOWER" | "GLOBE"): string[] {
    const said: string[] = [];
    if (on !== "PICTURE" && reveal.on) { setReveal({ ...reveal, on: false }); said.push(say("Picture reveal is off now, because a round has one payoff.")); }
    if (on !== "ESCAPE" && escape.on) { setEscape({ ...escape, on: false }); said.push(say("Class escape is off now, because a round has one payoff.")); }
    if (on !== "MAP" && land.on) { setLand({ ...land, on: false }); said.push(say("Map teams is off now, because a round has one payoff.")); }
    if (on !== "CUBE" && cube.on) { setCube({ ...cube, on: false }); said.push(say("Cube Lines is off now, because a round has one payoff.")); }
    if (on !== "TOWER" && tower.on) { setTower({ ...tower, on: false }); said.push(say("Tower teams is off now, because a round has one payoff.")); }
    if (on !== "GLOBE" && globe.on) { setGlobe({ ...globe, on: false }); said.push(say("Globe Trek is off now, because a round has one payoff.")); }
    return said;
  }

  function changeEscape(next: EscapeSetupValue) {
    setEscape(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || escape.on) return;
    const longer = escapeMinutes(roundMinutes);
    const said = [
      ...switchOffOthers("ESCAPE"),
      longer !== roundMinutes ? say("The round is {n} minutes now, because 2 minutes is too short for this journey.", { n: longer }) : "",
    ].filter(Boolean).join(" ");
    setRoundMinutes(longer);
    setPayoffNote(said ? { on: "ESCAPE", text: said } : null);
  }

  function changeMap(next: MapSetupValue) {
    setLand(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || land.on) return;
    const longer = mapMinutes(roundMinutes);
    const said = [
      ...switchOffOthers("MAP"),
      longer !== roundMinutes ? say("The round is {n} minutes now, because Map teams lasts 5 or 10.", { n: longer }) : "",
    ].filter(Boolean).join(" ");
    setRoundMinutes(longer);
    setPayoffNote(said ? { on: "MAP", text: said } : null);
  }

  function changeReveal(next: RevealSetup) {
    setReveal(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || reveal.on) return;
    const said = switchOffOthers("PICTURE").join(" ");
    setPayoffNote(said ? { on: "PICTURE", text: said } : null);
  }

  function changeCube(next: CubeSetupValue) {
    setCube(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || cube.on) return;
    const longer = cubeMinutes(roundMinutes);
    const said = [
      ...switchOffOthers("CUBE"),
      longer !== roundMinutes ? say("The round is {n} minutes now, because Cube Lines lasts 5 or 10.", { n: longer }) : "",
    ].filter(Boolean).join(" ");
    setRoundMinutes(longer);
    setPayoffNote(said ? { on: "CUBE", text: said } : null);
  }

  function changeTower(next: TowerSetupValue) {
    setTower(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || tower.on) return;
    const longer = towerMinutes(roundMinutes);
    const said = [
      ...switchOffOthers("TOWER"),
      longer !== roundMinutes ? say("The round is {n} minutes now, because Tower teams lasts 5 or 10.", { n: longer }) : "",
    ].filter(Boolean).join(" ");
    setRoundMinutes(longer);
    setPayoffNote(said ? { on: "TOWER", text: said } : null);
  }

  function changeGlobe(next: GlobeSetupValue) {
    setGlobe(next);
    if (!next.on) setPayoffNote(null);
    if (!next.on || globe.on) return;
    const longer = globeMinutes(roundMinutes);
    const said = [
      ...switchOffOthers("GLOBE"),
      longer !== roundMinutes ? say("The round is {n} minutes now, because Globe Trek lasts 5 or 10.", { n: longer }) : "",
    ].filter(Boolean).join(" ");
    setRoundMinutes(longer);
    setPayoffNote(said ? { on: "GLOBE", text: said } : null);
  }

  /** Choose a suggested game in the full list: a mode by itself, or the mode that carries a payoff or an ending with it on. */
  function chooseSuggested(game: string) {
    if (game === "PICTURE" || game === "ESCAPE" || game === "MAP" || game === "CUBE" || game === "TOWER" || game === "GLOBE") {
      setChoice("OWN_PACE");
      if (game === "PICTURE") changeReveal({ ...reveal, on: true });
      if (game === "ESCAPE") changeEscape({ ...escape, on: true });
      if (game === "MAP") changeMap({ ...land, on: true });
      if (game === "CUBE") changeCube({ ...cube, on: true });
      if (game === "TOWER") changeTower({ ...tower, on: true });
      if (game === "GLOBE") changeGlobe({ ...globe, on: true });
      return;
    }
    const mode = MODE_CHOICES.find((m) => m.value === game);
    setRace(game === "RACE_FINISH");
    setReveal({ ...reveal, on: false });
    setEscape({ ...escape, on: false });
    setLand({ ...land, on: false });
    setCube({ ...cube, on: false });
    setTower({ ...tower, on: false });
    setGlobe({ ...globe, on: false });
    setPayoffNote(null);
    setChoice(mode?.value ?? "CLASSIC");
  }

  function isChosen(game: string): boolean {
    if (game === "PICTURE") return revealing;
    if (game === "ESCAPE") return escaping;
    if (game === "MAP") return mapping;
    if (game === "CUBE") return cubing;
    if (game === "TOWER") return towering;
    if (game === "GLOBE") return globing;
    const raceOn = raceAllowed(mode) && race;
    if (game === "RACE_FINISH") return raceOn;
    return choice === game && !raceOn && !revealing && !escaping && !globing && payoffTeams === 0;
  }

  // test: the same game, opened on the self-test page where the teacher plays as a few named test students first.
  async function host(test = false) {
    // A picture reveal's own fields are checked here first, so the teacher reads what to fix and not a failed request.
    const bad = ownPace ? setupProblem(reveal, say) ?? escapeProblem(escape, playable, roundMinutes, say) ?? mapProblem(land, shownNames, roundMinutes, say) ?? cubeProblem(cube, shownNames, roundMinutes, say)
      ?? towerProblem(tower, shownNames, roundMinutes, say) ?? globeProblem(globe, playable, roundMinutes, say) : null;
    if (bad) {
      setError(bad.message);
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST",
        body: {
          ...target, requireSignIn: !unplugged && !shared && signedInOnly,
          classCode: !unplugged && !shared && signedInOnly ? classCode || null : null,
          teamDevices: teamMode && !tileBoard ? (relay || combat || howSure ? "EACH" : teamDevices) : null, teamTalkSeconds: teamMode && !tileBoard && !howSure ? talk : null,
          // Only names the teacher changed are sent; untouched teams keep the built-in names on the server.
          teamNames: teamMode && teamNames.some((n) => n !== undefined) ? shownNames : null,
          mode, teamCount: teamMode ? teams : null, lookGrade: look, skin: skin || null, shuffle: shuffle && !ownPace,
          buildGoal: building ? buildGoal : null, buildTheme: building ? buildTheme : null,
          worldMap: exploring ? worldMap : null,
          tiles: tileBoard ? { count: tileCount, steal: tileSteal, cover: tileCover } : null,
          howSure: howSure ? { talkSeconds: hsTalk, summit: hsSummit } : null,
          ownSameOrder: ownPace && ownSame ? true : null,
          ...revealRequest(reveal, ownPace),
          ...escapeRequest(escape, ownPace),
          ...mapRequest(land, teamNames.some((n) => n !== undefined) ? shownNames : [], ownPace),
          ...cubeRequest(cube, teamNames.some((n) => n !== undefined) ? shownNames : [], ownPace),
          ...towerRequest(tower, teamNames.some((n) => n !== undefined) ? shownNames : [], ownPace),
          ...globeRequest(globe, ownPace),
          monster: brawling ? monster : null, toughness: brawling ? toughness : null,
          roomCheck: !unplugged && !signedInOnly && roomCheck, confidence: confidenceGame || (canBoost && confidence),
          powerUps: canBoost && !confidenceGame && !confidence && powerUps,
          raceFinish: raceAllowed(mode) && race ? true : null,
          // Build Together has the class goal in place of a score goal (B13). A Tile Board ends with its last tile.
          endAfterMinutes: ownPace ? roundMinutes : tileBoard || howSure ? null : orOff(endMinutes), scoreGoal: building || tileBoard || howSure || ownPace ? null : orOff(scoreGoal),
          mastery: !tileBoard && !howSure && !ownPace && mastery,
          nextAfterSeconds: teacherPaced && nextAfterSeconds > 0 ? nextAfterSeconds : null,
          // Nobody joins an Unplugged game on a device, so its player settings are left as they are.
          lateJoin: unplugged ? null : lateJoin, showCorrect: unplugged ? null : picking || showCorrect,
          wrongPenaltySeconds: unplugged ? null : ownPace ? 0 : wrongPenalty,
          bannedCharacters: unplugged || banned.length === 0 ? null : banned,
          // A shared team device plays as its team, so it is not asked for personal details.
          link: unplugged || shared || !(linkGrade || linkCourse.trim() || requireLink) ? null
            : { grade: linkGrade === "" ? null : Number(linkGrade), course: linkCourse.trim() || null, requireLink },
          askDetails: unplugged || shared || !(askGrade || askCourse || askKey) ? null
            : { grade: askGrade, course: askCourse, key: askKey ? keyLabel.trim() || "Roll number" : null },
          prizeWheel: prizesOn && !unplugged && !shared ? wheel : null,
          scoring: timedMode ? scoring : null,
          ranked: escaping ? escape.places : globing || payoffTeams > 0 ? false : !canRank || places === "GRADE" ? null : places === "SHOW",
        },
      });
      writeHideNames(game.pin, !unplugged && hideNames);
      // The self-test page shows its test students in frames, which its own page policy allows: a full load applies it.
      if (test) window.location.assign("/teacher/host/" + game.pin + "/test");
      else router.push("/teacher/host/" + game.pin);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(false);
    }
  }

  return (
    <div className="card stack">
      <h2>{say("Host a live game")}</h2>
      <p>
        {say("{playable} of {total} questions play live.", { playable, total })}{skipped > 0 && <>{" "}{say("{skipped} type-answer, puzzle or slider questions are skipped in this version.", { skipped })}</>}
      </p>
      {suggestions && <GoodForThisQuiz suggestions={suggestions} nameOf={gameName} isChosen={isChosen} onChoose={chooseSuggested} editQuiz={editQuiz} />}
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>{say("How do you want to play?")}</legend>
        <div className="mode-choices">
          {inFitOrder(MODE_CHOICES, suggestions?.lower ?? []).map((m) => (
            <label key={m.value} className="mode-choice">
              <input type="radio" name="mode" value={m.value} checked={choice === m.value} onChange={() => setChoice(m.value)} />
              <strong>{say.known(m.label)}</strong>
              <span className="mode-trains">{say("Trains: {trains}", { trains: say.known(m.trains) })}</span>
              <span className="mode-meta">
                <span><Clock size={14} aria-hidden="true" /> <span className="sr-only">{say("Ideal time:")}{" "}</span>{say.known(m.time)}</span>
                <span><Users size={14} aria-hidden="true" /> <span className="sr-only">{say("Players:")}{" "}</span>{say.known(m.players)}</span>
              </span>
              <span>{say.known(m.text)}</span>
              <GradeChip game={m.value} />
            </label>
          ))}
        </div>
        <HowToPlay game={MODE_CHOICES.find((m) => m.value === choice)?.label ?? "Classic"} how={HOW_TO_PLAY[choice]} scenes={demoScenes(choice)} />
        {exploring && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Map")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {[{ n: 1, name: "Lab" }, { n: 2, name: "Museum" }, { n: 3, name: "Cave" }, { n: 4, name: "School" }].map((m) => (
                <label key={m.n} className="check">
                  <input type="radio" name="world-map" value={m.n} checked={worldMap === m.n}
                         onChange={() => setWorldMap(m.n)} />
                  <span>{say.known(m.name)}</span>
                </label>
              ))}
            </div>
            <span className="muted">{say("Players explore the map and answer questions at locked doors. First to the exit wins.")}</span>
          </fieldset>
        )}
        {combat && (
          <p className="muted" role="note">{say("Monster Brawl, Laser Tag, and Strike and Shield need your school to have switched Combat games on, and each student to have said yes. Only signed-in students can join, because a consent belongs to a student. A student without one still plays every question and scores as usual: their own device shows the ordinary quiz, and the class is never told whose device it is.")}</p>
        )}
        {taking && (
          <p className="muted" role="note">{say("Chest Quest, Code Breaker and Gem Rush need your school to have switched Collect-and-take games on, and each student to have said yes to them. Only signed-in students can join, because a consent belongs to a student. A take collects a little from the whole class at once and never names anyone. A student without a yes still plays every question: their own device shows the ordinary quiz, nothing is ever collected from them, and the class is never told whose device it is.")}</p>
        )}
        {hunting && (
          <p className="muted" role="note">{say("Fossil Hunt needs your school to have switched Deduction games on, and each student to have said yes to them. Only signed-in students can join, because a consent belongs to a student. Each round the game deals one or a few students a Trickster card, and the others may guess which dinosaur name holds it: nobody guesses or names a classmate, and guesses stay secret until the round ends. A student without a yes still plays every question: their own device shows the ordinary quiz, they are never dealt the card, and the class is never told whose device it is.")}</p>
        )}
        {crewing && (
          <p className="muted" role="note">{say("Trust No One needs your school to have switched Deduction games on, and each student to have said yes to them. Only signed-in students can join, because a consent belongs to a student. Each round the game puts players in crews of 4 to 6 under aliases and deals one player in each crew a Decoy card. Players can share a hint, and at the end of the round vote on which alias holds the Decoy: nobody votes on or names a classmate, and votes stay secret until the round ends. The right answer is always shown after a question, so a hint can be checked. A student without a yes still plays every question: their own device shows the ordinary quiz, they are never dealt the card, and the class is never told whose device it is.")}</p>
        )}
        {brawling && (
          <fieldset className="stack build-goal" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("The monster")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {MONSTERS.map((m) => (
                <label key={m.value} className="check">
                  <input type="radio" name="monster" value={m.value} checked={monster === m.value}
                         onChange={() => setMonster(m.value)} />
                  <span>{say.known(m.label)} <span className="muted">({say.known(m.text)})</span></span>
                </label>
              ))}
            </div>
            <FloatingSelect id="monster-toughness" label={say("How much energy it has")} value={toughness}
                            onChange={(e) => setToughness(e.target.value as ToughnessLevel)}>
              {TOUGHNESS.map((t) => (
                <option key={t.value} value={t.value}>{say("{label} — {percent}% of what the class could take off", { label: say.known(t.label), percent: t.percent })}</option>
              ))}
            </FloatingSelect>
            <span className="muted">{say("The whole class works on the same monster. Wrong answers never give it energy back, and if the class runs out of questions the monster simply walks away.")}</span>
          </fieldset>
        )}
        {building && (
          <fieldset className="stack build-goal" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Class goal")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {BUILD_GOALS.map((g) => (
                <label key={g.value} className="check build-goal-option">
                  <input type="radio" name="build-goal" value={g.value} checked={buildGoal === g.value}
                         onChange={() => setBuildGoal(g.value)} />
                  <span>{say.known(g.label)} <span className="muted">{say("({percent}% of the blocks the class could earn)", { percent: g.percent })}</span></span>
                </label>
              ))}
            </div>
            <FloatingSelect id="build-theme" label={say("Theme")} value={buildTheme}
                            onChange={(e) => setBuildTheme(e.target.value as BuildTheme)}>
              <option value="SKYLINE">{say("Skyline: one building per team")}</option>
              <option value="VAULT">{say("Vault: the whole class escapes together")}</option>
              <option value="CLIMB">{say("Climb: every team climbs towards the summit")}</option>
              <option value="MARKET">{say("Market: every team grows a stall")}</option>
              <option value="TOWER">{say("Tower: the class raises one wall")}</option>
              {(Object.keys(STEP_THEMES) as StepTheme[]).map((k) => <option key={k} value={k}>{say.known(STEP_THEMES[k].menu)}</option>)}
            </FloatingSelect>
            <span className="muted">{say("One goal for the whole class. Skyline is drawn to suit the game look below.")}</span>
          </fieldset>
        )}
        {teamMode && (
          <div className="stack" style={{ gap: 10 }}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <label htmlFor="team-count">{say("Teams")}</label>
              <select id="team-count" value={teams} onChange={(e) => { setTeams(Number(e.target.value)); remember({ teams: Number(e.target.value) }); }}>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{say("{n} teams", { n })}</option>)}
              </select>
              {!tileBoard && !howSure && <>
              <label htmlFor="team-talk">{say("Team talk")}</label>
              <select id="team-talk" value={talk} onChange={(e) => setTalk(Number(e.target.value))} aria-describedby="team-talk-hint">
                {TEAM_TALK_SECONDS.map((s) => <option key={s} value={s}>{s === 0 ? say("None") : say("{s} seconds", { s })}</option>)}
              </select>
              <span id="team-talk-hint" className="muted">{say("Each question shows first, then answers open.")}</span>
              </>}
            </div>
            {relay && <p className="muted">{say("Each player needs their own device: they hold different answers.")}</p>}
            {combat && <p className="muted">{say("Each player needs their own device: a consent belongs to one student.")}</p>}
            {!relay && !combat && !tileBoard && !howSure && <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
              <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Devices")}</legend>
              <label className="check">
                <input type="radio" name="team-devices" checked={teamDevices === "EACH"} onChange={() => setTeamDevices("EACH")} />
                <span>{say("One device per player")}{" "}<span className="muted">{say("(players are put in even teams; you can move them in the lobby)")}</span></span>
              </label>
              <label className="check">
                <input type="radio" name="team-devices" checked={teamDevices === "SHARED"} onChange={() => setTeamDevices("SHARED")} />
                <span>{say("One device per team")}{" "}<span className="muted">{say("(each team shares one device and adds its first names; every device plays as a guest)")}</span></span>
              </label>
            </fieldset>}
            {nameFields}
          </div>
        )}
        {howSure && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("The mountain")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <label htmlFor="hs-talk">{say("Team talk")}</label>
              <select id="hs-talk" value={hsTalk} onChange={(e) => setHsTalk(Number(e.target.value))}>
                {TALK_SECONDS.map((s) => <option key={s} value={s}>{say("{s} seconds", { s })}</option>)}
              </select>
              <label htmlFor="hs-summit">{say("Height")}</label>
              <select id="hs-summit" value={hsSummit} onChange={(e) => setHsSummit(Number(e.target.value))}>
                {SUMMITS.map((n) => <option key={n} value={n}>{say("{n} steps", { n })}{n === DEFAULT_SUMMIT ? " " + say("(best for most)") : ""}</option>)}
              </select>
            </div>
            <span className="muted" role="status">{movingText(moving, say)}</span>
            <p className="muted">{say("Teams start on step 2. Confidence and power-ups are off: how sure the team is takes their place.")}</p>
          </fieldset>
        )}
        {ownPace && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("The round")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label={say("How long the round lasts")}>
              {(escaping ? ESCAPE_MINUTES : mapping ? MAP_MINUTES : cubing ? CUBE_MINUTES : towering ? TOWER_MINUTES : globing ? GLOBE_MINUTES : ROUND_MINUTES).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={roundMinutes === m} className={roundMinutes === m ? "btn" : "btn btn-light"}
                        style={{ minHeight: 44, minWidth: 44 }} onClick={() => setRoundMinutes(m)}>{say("{n} minutes", { n: m })}</button>
              ))}
            </div>
            <label className="check">
              <input type="checkbox" checked={ownSame} onChange={(e) => setOwnSame(e.target.checked)} />
              <span>{say("Same order for everyone")}{" "}<span className="muted">{say("(off: each student starts in their own order)")}</span></span>
            </label>
            <span className="muted" role="status">{estimateText(playable, roundMinutes, say)}</span>
            {playable < MIN_ROUND_QUESTIONS && <span className="muted" role="alert">{say("An own-pace round needs at least 4 questions with a right answer.")}</span>}
            {" "}
            {playable >= MIN_ROUND_QUESTIONS && tooFewQuestions(playable, roundMinutes) && (
              <span className="muted" role="status">{say("A quick student could run out of questions. Add more questions or choose fewer minutes.")}</span>
            )}
            <p className="muted">{payoffTeams > 0 ? say("A question missed or passed comes back after three others. Confidence, power-ups and the wrong-answer pause are off.")
              : say("A question missed or passed comes back after three others, for half the points. Confidence, power-ups, teams and the wrong-answer pause are off.")}</p>
            <PictureSetup value={reveal} onChange={changeReveal} minutes={roundMinutes} />
            {payoffNote?.on === "PICTURE" && <p className="muted" role="status" style={{ margin: 0 }}>{payoffNote.text}</p>}
            <EscapeSetup value={escape} onChange={changeEscape} minutes={roundMinutes} questions={playable} note={payoffNote?.on === "ESCAPE" ? payoffNote.text : null} />
            <MapSetup value={land} onChange={changeMap} minutes={roundMinutes} teamNames={shownNames} names={nameFields} note={payoffNote?.on === "MAP" ? payoffNote.text : null} />
            {me.cubeLines && <CubeSetup value={cube} onChange={changeCube} minutes={roundMinutes} look={look} teamNames={shownNames} names={nameFields} note={payoffNote?.on === "CUBE" ? payoffNote.text : null} />}
            {me.towerTeams && <TowerSetup value={tower} onChange={changeTower} minutes={roundMinutes} look={look} teamNames={shownNames} names={nameFields} note={payoffNote?.on === "TOWER" ? payoffNote.text : null} />}
            {me.globeTrek && <TrekSetup value={globe} onChange={changeGlobe} minutes={roundMinutes} questions={playable} note={payoffNote?.on === "GLOBE" ? payoffNote.text : null} />}
          </fieldset>
        )}
        {tileBoard && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Tiles")}</legend>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {TILE_SIZES.map((s) => (
                <label key={s.value} className="check">
                  <input type="radio" name="tile-count" value={s.value} checked={tileCount === s.value} onChange={() => setTileCount(s.value)} />
                  <span>{say("{n} tiles", { n: s.value })}{" "}<span className="muted">({say.known(s.label)})</span></span>
                </label>
              ))}
            </div>
            {fair.each > 0 && (
              <span className="muted" role="status">{say(fair.each === 1 ? "{n} turn for each team, so {m} tiles are used." : "{n} turns for each team, so {m} tiles are used.", { n: fair.each, m: fair.count })}</span>
            )}
            <label className="check">
              <input type="checkbox" checked={tileSteal} onChange={(e) => setTileSteal(e.target.checked)} />
              <span>{say("Let the next team steal")}{" "}<span className="muted">{say("(after a miss, for half the points)")}</span></span>
            </label>
            <label className="check">
              <input type="checkbox" checked={tileCover} onChange={(e) => setTileCover(e.target.checked)} />
              <span>{say("Cover the scores near the end")}{" "}<span className="muted">{say("(in the last two rounds, if each team has three turns or more)")}</span></span>
            </label>
          </fieldset>
        )}
        {canBoost && !confidenceGame && (
          // Its own class, so the "give Confidence its own entry" styling never depends on where the
          // other settings sit in this fieldset.
          <label className="check confidence-choice">
            <input type="checkbox" checked={confidence}
                   onChange={(e) => { setConfidence(e.target.checked); if (e.target.checked) setPowerUps(false); }} />
            <span>{say("Confidence")}{" "}<span className="muted">{say("(after answering, players may bet 150, 300 or 500 points that they're right: won if right, lost if wrong)")}</span></span>
          </label>
        )}
        {canBoost && !confidenceGame && (
          <label className="check">
            <input type="checkbox" checked={powerUps}
                   onChange={(e) => { setPowerUps(e.target.checked); if (e.target.checked) setConfidence(false); }} />
            <span>{say("Power-ups")}{" "}<span className="muted">{say("(each player holds four to use once each, one per question: Cross out a wrong answer, Star answer for half the points again, Safety net to keep a streak, and More time. Not with Confidence.)")}</span></span>
          </label>
        )}
        {raceAllowed(mode) && (
          <label className="check">
            <input type="checkbox" checked={race} onChange={(e) => setRace(e.target.checked)} />
            <span>{say("Race finish")}{" "}<span className="muted">{say("(ends with a boat race. Each player starts with one boat and gets one more for every right answer. A bit of luck decides the race; points and reports are not changed.)")}</span>{" "}<GradeChip game="RACE_FINISH" />
              {race && look >= 9 && <>{" "}<span className="muted">{say("Younger classes enjoy this most.")}</span></>}
              {race && (places === "HIDE" || (places === "GRADE" && look <= 2)) && <>{" "}<span className="muted">{say("No winner will be named.")}</span></>}
            </span>
          </label>
        )}
        {timedMode && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("Points")}</legend>
            <label className="check">
              <input type="radio" name="scoring" value="THINKING" checked={scoring === "THINKING"} onChange={() => setScoring("THINKING")} />
              <span>{say("Thinking time (recommended)")}{" "}<span className="muted">{say("(any right answer in the first few seconds earns full points, so careful readers aren't beaten by fast tappers; after that, points fall gently to 750)")}</span></span>
            </label>
            <label className="check">
              <input type="radio" name="scoring" value="SPEED" checked={scoring === "SPEED"} onChange={() => setScoring("SPEED")} />
              <span>{say("Classic speed")}{" "}<span className="muted">{say("(the faster a right answer, the more points: 1000 down to 500)")}</span></span>
            </label>
          </fieldset>
        )}
      </fieldset>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="game-look" style={{ fontWeight: 600 }}>{say("Game look")}</label>
        <select id="game-look" value={look} onChange={(e) => setLook(Number(e.target.value))} aria-describedby="game-look-hint">
          {looks.map((l) => <option key={l.value} value={l.value}>{say.known(l.label)}</option>)}
        </select>
        <span id="game-look-hint" className="muted">{say("The screens' pictures, fonts and motion suit this grade, in your school's colours.")}</span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="game-skin" style={{ fontWeight: 600 }}>{say("Skin")}</label>
        <select id="game-skin" value={skin} onChange={(e) => setSkin(e.target.value)} aria-describedby="game-skin-hint">
          {themed && <option value="QUIZ">{say("This quiz's own theme")}</option>}
          <option value="">{say("The look's own colours")}</option>
          {SKINS.map((k) => <option key={k.value} value={k.value}>{say.known(k.label)}</option>)}
        </select>
        <span id="game-skin-hint" className="muted">{say("Only the colours and backdrop change. Every skin is free.")}</span>
      </div>
      {canRank && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label htmlFor="game-places" style={{ fontWeight: 600 }}>{say("Leaderboard and places")}</label>
          <select id="game-places" value={places} onChange={(e) => { setPlaces(e.target.value as Places); remember({ places: e.target.value as Places }); }}
                  aria-describedby="game-places-hint">
            <option value="GRADE">{say("Suit the grade (recommended)")}</option>
            <option value="SHOW">{say("Show")}</option>
            <option value="HIDE">{say("Hide")}</option>
          </select>
          <span id="game-places-hint" className="muted">
            {places !== "GRADE" ? suggestions ? say("Kept for your next games with these grades.") : say("For this game only.")
              : tileBoard ? say(look <= 2 ? "K-2: no places at the end; the class celebrates together." : "The podium shows which team came first.")
              : look <= 2 ? say("K-2: no leaderboard or places; phones show stars and the class celebrates together.")
              : look <= 5 ? say("Grades 3-5: a player sees their place only while in the top 5.")
              : say("Grades 6-12: the leaderboard and places as usual.")}
          </span>
        </div>
      )}
      {!ownPace && (
        <label className="check">
          <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />
          <span>{say("Shuffle questions and answers")}{" "}<span className="muted">{say("(the same order for every player)")}</span></span>
        </label>
      )}
      {!unplugged && (
        <label className="check">
          <input type="checkbox" checked={hideNames} onChange={(e) => { setHideNames(e.target.checked); remember({ hideNames: e.target.checked }); }} />
          <span>{say("Hide student names on the class screen")}{" "}<span className="muted">{say("(players show as Player 1, Player 2… on the lobby, leaderboard and podium; phones and reports keep real names; you can switch it during the game)")}</span></span>
        </label>
      )}
      {!tileBoard && !howSure && !ownPace && <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>{say("When does the game end?")}</legend>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn btn-light" aria-pressed={isSpark({ endMinutes, shuffle, lateJoin })}
                  onClick={() => { setEndMinutes(SPARK.endMinutes); setShuffle(SPARK.shuffle); setLateJoin(SPARK.lateJoin); }}>{say("Make it a five-minute spark")}</button>
          <span className="muted">{say("Ends after 5 minutes, shuffled, late joining on. You can change each one below.")}</span>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label htmlFor="end-minutes">{say("After")}</label>
          <input id="end-minutes" type="number" min={1} max={180} step={1} inputMode="numeric" style={{ width: 90 }}
                 value={endMinutes} onChange={(e) => setEndMinutes(e.target.value)} aria-describedby="end-minutes-hint" />
          <span id="end-minutes-hint" className="muted">{say("minutes, to fit your lesson. Leave empty to play every question.")}</span>
        </div>
        {!building && (
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="score-goal">{say("Or when a player reaches")}</label>
            <input id="score-goal" type="number" min={1} max={1000000} step={100} inputMode="numeric" style={{ width: 110 }}
                   value={scoreGoal} onChange={(e) => setScoreGoal(e.target.value)} aria-describedby="score-goal-hint" />
            <span id="score-goal-hint" className="muted">{say("points. Leave empty for no goal.")}</span>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={mastery} onChange={(e) => setMastery(e.target.checked)} />
          <span>{say("Bring back questions the class got wrong")}{" "}<span className="muted">{say("(after the last question, worst first, three times at most each)")}</span></span>
        </label>
      </fieldset>}
      {teacherPaced && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label htmlFor="next-after">{say("Next question opens by itself")}</label>
          <select id="next-after" value={nextAfterSeconds} onChange={(e) => setNextAfterSeconds(Number(e.target.value))}
                  aria-describedby="next-after-hint">
            {NEXT_AFTER_SECONDS.map((s) => <option key={s} value={s}>{s === 0 ? say("Off: I press Next") : say("After {s} seconds", { s })}</option>)}
          </select>
          <span id="next-after-hint" className="muted">{say("The answers stay up this long, then the standings, then the next question opens. You can pause it or press Next early. After the last question it waits for you.")}</span>
        </div>
      )}
      {!unplugged && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>{say("Players")}</legend>
          <label className="check">
            <input type="checkbox" checked={lateJoin} onChange={(e) => setLateJoin(e.target.checked)} />
            <span>{say("Let players join after the game starts")}{" "}<span className="muted">{say("(off: only those in the lobby play")}{shared ? say("; teams sharing a device never join late") : ""})</span></span>
          </label>
          <label className="check">
            <input type="checkbox" checked={picking || showCorrect} disabled={picking} onChange={(e) => setShowCorrect(e.target.checked)} />
            <span>{say("Tell players if they were right")}{" "}<span className="muted">
              {picking ? say("(always on in this game: a pick follows each right answer, so it would give the answer away)")
                : say("(off: their phone says the answer is in, and only your screen shows the right one)")}
            </span></span>
          </label>
          {prizesOn && !shared && (
            <label className="check">
              <input type="checkbox" checked={wheel} onChange={(e) => setWheel(e.target.checked)} />
              <span>{say("Prize wheel at the end")}{" "}<span className="muted">{say("(signed-in students with a yes on file spin on their own device; off: they open a pack instead, with the same chances)")}</span></span>
            </label>
          )}
          {!ownPace && <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="wrong-penalty">{say("Pause after a wrong answer")}</label>
            <select id="wrong-penalty" value={wrongPenalty} onChange={(e) => setWrongPenalty(Number(e.target.value))}
                    aria-describedby="wrong-penalty-hint">
              {WRONG_PENALTY_SECONDS.map((s) => <option key={s} value={s}>{s === 0 ? say("None") : say("{s} seconds", { s })}</option>)}
            </select>
            <span id="wrong-penalty-hint" className="muted">{say("A player who was wrong waits this long before they can answer the next question.")}</span>
          </div>}
          {!shared && (
            <details>
              <summary>{say("Grade, course and your school's link")}{(linkGrade || linkCourse.trim() || requireLink) && <>{" "}{say("· on")}</>}</summary>
              <fieldset className="stack" style={{ border: 0, padding: "8px 0 0", margin: 0, gap: 6 }}>
                <legend className="muted" style={{ marginBottom: 4 }}>{say("The grade and course are kept with this game, so every player's result shows them. A student who joins from your school's link is named by the school system, so they need no nickname.")}</legend>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <label htmlFor="link-grade">{say("Grade")}</label>
                  <select id="link-grade" value={linkGrade} onChange={(e) => setLinkGrade(e.target.value)}>
                    <option value="">{say("Not set")}</option>
                    {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{say.known(g.label)}</option>)}
                  </select>
                  <label htmlFor="link-course">{say("Course")}</label>
                  <input id="link-course" type="text" maxLength={120} value={linkCourse} style={{ width: 200 }}
                         placeholder={say("e.g. Maths")} onChange={(e) => setLinkCourse(e.target.value)} />
                </div>
                <label className="check">
                  <input type="checkbox" checked={requireLink} onChange={(e) => setRequireLink(e.target.checked)} />
                  <span>{say("Only students who come from your school's link can join (anyone else is told to use it)")}</span>
                </label>
              </fieldset>
            </details>
          )}
          {!shared && (
            <details>
              <summary>{say("Ask players for details")}{(askGrade || askCourse || askKey) && <>{" "}{say("· on")}</>}</summary>
              <fieldset className="stack" style={{ border: 0, padding: "8px 0 0", margin: 0, gap: 6 }}>
                <legend className="muted" style={{ marginBottom: 4 }}>{say("Optional for players: nobody is stopped from joining. Only you and your school admin see what they give, and you can filter the results by it. What your school already knows about a signed-in student is used and never asked again.")}</legend>
                <label className="check">
                  <input type="checkbox" checked={askGrade} onChange={(e) => setAskGrade(e.target.checked)} />
                  <span>{say("Grade")}</span>
                </label>
                <label className="check">
                  <input type="checkbox" checked={askCourse} onChange={(e) => setAskCourse(e.target.checked)} />
                  <span>{say("Course")}</span>
                </label>
                <label className="check">
                  <input type="checkbox" checked={askKey} onChange={(e) => setAskKey(e.target.checked)} />
                  <span>{say("One more detail, such as a roll number or a section")}</span>
                </label>
                {askKey && (
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <label htmlFor="ask-key-label">{say("What players see it called")}</label>
                    <input id="ask-key-label" type="text" maxLength={30} value={keyLabel} style={{ width: 200 }}
                           onChange={(e) => setKeyLabel(e.target.value)} />
                  </div>
                )}
              </fieldset>
            </details>
          )}
          <details>
            <summary>{say("Characters players can pick")}{banned.length > 0 && <>{" "}{say("· {n} taken out", { n: banned.length })}</>}</summary>
            <fieldset className="stack" style={{ border: 0, padding: "8px 0 0", margin: 0, gap: 6 }}>
              <legend className="muted" style={{ marginBottom: 4 }}>{say("Tick a character to take it out of this game.")}</legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(150px, 100%), 1fr))", gap: 6 }}>
                {CHARACTERS.map((character, i) => (
                  <label key={character.name} className="check">
                    <input type="checkbox" checked={banned.includes(i)}
                           onChange={(e) => setBanned((old) => e.target.checked ? [...old, i] : old.filter((b) => b !== i))} />
                    <CharacterAvatar character={i} size={28} />
                    <span>{say.known(character.name)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </details>
        </fieldset>
      )}
      {!signedInOnly && !unplugged && (
        <label className="check">
          <input type="checkbox" checked={roomCheck} onChange={(e) => setRoomCheck(e.target.checked)} />
          <span>{say("Players must be in the room")}{" "}<span className="muted">{say("(they also tap a pattern from your screen, so a shared PIN is not enough)")}</span></span>
        </label>
      )}
      {school && !unplugged && !shared && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>{say("Who can join?")}</legend>
          <label className="check">
            <input type="radio" name="who" checked={!signedInOnly} disabled={gated} onChange={() => setSignedInOnly(false)} />
            <span>{say("Anyone with the PIN")}{" "}<span className="muted">
              {combat ? say("(not for Monster Brawl, Laser Tag, or Strike and Shield: a consent belongs to a signed-in student)")
                : taking ? say("(not for Chest Quest, Code Breaker or Gem Rush: a consent belongs to a signed-in student)")
                : hunting ? say("(not for Fossil Hunt: a consent belongs to a signed-in student)")
                : crewing ? say("(not for Trust No One: a consent belongs to a signed-in student)")
                : say("(players choose a nickname, no account needed)")}
            </span></span>
          </label>
          <label className="check">
            <input type="radio" name="who" checked={signedInOnly} onChange={() => setSignedInOnly(true)} />
            <span>{say("Only signed-in students of {name}", { name: me.school.name })}{" "}<span className="muted">{say("(results saved to each student)")}</span></span>
          </label>
        </fieldset>
      )}
      <div className="row" style={{ flexWrap: "wrap" }}>
        {school && signedInOnly && !unplugged && !shared && (
          <>
            <label htmlFor="class">{say("Batch")}</label>
            <select id="class" value={classCode} onChange={(e) => setClassCode(e.target.value)}>
              {myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
              <option value="">{say("Any student of my school")}</option>
            </select>
          </>
        )}
        <button className="btn btn-primary" type="button" onClick={() => host()} disabled={starting || playable === 0}>
          {starting ? say("Starting…") : say("Host live game")}
        </button>
        {!unplugged && (
          <button className="btn btn-secondary" type="button" onClick={() => host(true)} disabled={starting || playable === 0}
            title={say("Play this game yourself as one or two test students before your class does")}>{say("Test it yourself first")}</button>
        )}
        <CopyQuizUrl target={target} />
      </div>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
    </div>
  );
}

function CopyQuizUrl({ target }: { target: HostTarget }) {
  const say = useSay();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  async function copy() {
    setLoading(true);
    try {
      const body = "libraryQuizId" in target ? { libraryQuizId: target.libraryQuizId } : { quizId: target.quizId };
      const made = await api<{ link: string }>("/api/v1/assignments/practice-link", { method: "POST", body });
      await navigator.clipboard.writeText(made.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch { /* */ }
    setLoading(false);
  }
  return (
    <button className="btn btn-secondary" type="button" onClick={copy} disabled={loading} title={say("Create a practice link and copy it")} style={{ gap: 6 }}>
      {copied ? <><Check size={16} />{" "}{say("Copied!")}</> : <><Copy size={16} /> {loading ? say("Creating…") : say("Copy quiz URL")}</>}
    </button>
  );
}
