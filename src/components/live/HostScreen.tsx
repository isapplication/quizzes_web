"use client";

import { groupName } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { BoardTiles, Drawn } from "@/components/BoardTiles";
import { SharedBoard } from "@/components/SharedBoard";
import type { Stroke } from "@/lib/board";
import { type Key, translate } from "@/lib/i18n";
import { ClassPulse } from "@/components/ClassPulse";
import type { Struggling } from "@/lib/pulse";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { GAME_MODES, GameTimer, TeamBadge, useCountdown } from "@/components/Stage";
import { HowToPlay } from "@/components/HowToPlay";
import { demoScenesOfGame, howToPlayGame } from "@/lib/howToPlay";
import { MathText } from "@/components/MathText";
import { GameLook } from "@/components/live/GameLook";
import { Buddy, Confetti } from "@/components/live/LookArt";
import { FairGameNotices, type HeldGuest } from "@/components/live/FairGameNotices";
import { LastSecondsTicks, PlayerBadge, SoundToggle, TalkCountdown } from "@/components/live/GameBits";
import { finishLabel, lookBand, lookWords, type Band } from "@/lib/gameLook";
import { gameBackground, useGameSkin } from "@/lib/gameSkin";
import { readHideNames, shownName, writeHideNames } from "@/lib/hideNames";
import { readQuietMode, writeQuietMode } from "@/lib/quietMode";
import { useGameSound, useLobbyMusic } from "@/lib/gameSound";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { LobbyMusic } from "@/components/live/LobbyMusic";
import { api, ApiError } from "@/lib/api";
import type { AssignmentSummary } from "@/lib/assignments";
import { connectLive, LiveConnection, LiveMessage, LiveStatus } from "@/lib/live";
import { ownBrand, ShownBrand, useMe } from "@/lib/me";
import { GuestHostLink } from "@/components/live/GuestHostLink";
import { formatPin } from "@/lib/pin";
import { isCharacter } from "@/lib/characters";
import { OwnerBrandMark, useOwnerBrand } from "@/components/OwnerBrand";
import { JoinQr, RoomPatternCard } from "@/components/live/JoinExtras";
import { QuestionSound } from "@/components/AudioField";
import { PassageView } from "@/components/live/SlideExtras";
import { QuestionSolid } from "@/components/live/Solid";
import { HostOpenAnswers, HostQuestionPicture, HostResults, HostSlide, type HostClosed, type HostQuestion } from "@/components/live/HostQuestion";
import { embedUrl, NO_REACTIONS, reactionCounts, type ReactionCounts, type SlideVideo, type StoredVideo } from "@/lib/media";
import { isNextKey, NEXT_KEY_HINT } from "@/lib/hostKeys";
import { questionSpeech, ReadAloudButton, useAutoRead, useDeviceSwitch, useReadAloudSetting } from "@/lib/readAloud";
import { STOP_ON_REASON_KEY, stopsOnReason } from "@/lib/stopOnReason";
import { ReasonStop } from "@/components/live/ReasonStop";
import { AutoNextBar } from "@/components/live/AutoNextBar";
import { LobbyLockButton } from "@/components/live/LobbyLockButton";
import { type AutoNext, parseAutoNext } from "@/lib/autoNext";
import { type Pick, pickOf } from "@/lib/questionTypes";
import { BrainstormResults, BrainstormWall, ClassAnswerPanel, type IdeasState, LectureSummary, type SummaryRow }
  from "@/components/live/ClassAnswer";
import { QuestionImageView } from "@/components/ImageQuestion";
import { HostQuestions, HostQuestionsButton } from "@/components/live/ClassQuestions";
import { type HostQa, hostQaOf } from "@/lib/classQuestions";
import { BuildRail, Skyline } from "@/components/live/Skyline";
import { announcement, badgeText, blockCueTimes, type BuildState, goalOutcome, lobbyLine, parseBuild, statusLine }
  from "@/lib/build";
import WorldHost from "@/components/WorldHost";
import { EnergyBar, MonsterBrawl } from "@/components/live/MonsterBrawl";
import { LaserTag, TagRail } from "@/components/live/LaserTag";
import {
  brawlAnnouncement, brawlOutcome, brawlStatus, type CombatState, combatLobbyLine, litCueTimes, parseCombat, tagAnnouncement,
  tagOutcome, tagStatus,
} from "@/lib/combat";
import { TakeBoard, TakeRail } from "@/components/live/TakeBoard";
import {
  applyPicks, classAnnouncement, classOutcome, classStatus, type ClassTake, parseClassTake, picksText, takeLobbyLine, type TakeUnit,
} from "@/lib/take";
import { HuntRail, HuntSite } from "@/components/live/HuntSite";
import { CrewRail, CrewSite } from "@/components/live/CrewSite";
import {
  applyClassCrewReveal, applyCrewVotes, type ClassCrew, crewAnnouncement, crewLobbyLine, crewOutcome, crewStatus,
  hostNextLabel as crewNextLabel, parseClassCrew,
} from "@/lib/crew";
import { StrikeWalls } from "@/components/live/StrikeWalls";
import {
  applyHuntPicks, applyHuntReveal, type ClassHunt, hostNextLabel, huntLobbyLine, huntOutcome, huntPicksText, type HuntUnit,
  parseClassHunt, siteAnnouncement, siteButtonLabel, siteStatus,
} from "@/lib/hunt";
import { useSay } from "@/lib/say";
import { applyStrikePicks, type ClassStrike, parseClassStrike } from "@/lib/strike";
import { TileBoard } from "@/components/live/TileBoard";
import { parseTiles, type Tiles } from "@/lib/tileBoard";
import { parseRaceHost, parseRaceSummary, type RaceHost, type RaceSummary } from "@/lib/raceFinish";
import { RaceStream } from "@/components/live/RaceStream";
import { RaceResults } from "@/components/live/RaceResults";
import { HowSureCalls, HowSureMountain, HowSureProgress } from "@/components/live/HowSure";
import { type Climb, type HostVotes, parseClimb, parseHostVotes } from "@/lib/howSure";
import { OwnFirstList, OwnPaceHost } from "@/components/live/OwnPace";
import { PictureHost, PictureRevealEnd, PictureVoteHost } from "@/components/live/PictureReveal";
import { type HostCanvas, type HostVote, parseHostCanvas, parseHostVote, parseReveal, PICTURE_PAYOFF, type Reveal } from "@/lib/pictureReveal";
import { type OwnFirst, type OwnHost, parseOwnFirst, parseOwnHost } from "@/lib/ownPace";
import { EscapeEnd, EscapeHost } from "@/components/live/ClassEscape";
import { fetchTrekScreen, TrekEnd, TrekHost } from "@/components/live/GlobeTrekLazy";
import { CubeEnd, CubeHost } from "@/components/live/CubeLines";
import { TowerEnd, TowerHost } from "@/components/live/TowerTeams";
import { MapEnd, MapHost } from "@/components/live/MapTeams";
import { CUBE_PAYOFF, type CubeEnding, type HostCube, hostCubeAfter, lobbyCubeText, parseCubeEnding } from "@/lib/cubeLines";
import { type HostTowers, hostTowersAfter, lobbyTowerText, parseTowerEnding, TOWER_PAYOFF, type TowerEnding } from "@/lib/towerTeams";
import { type HostMap, hostMapAfter, lobbyBoardText, MAP_PAYOFF, type MapEnding, parseMapEnding } from "@/lib/mapTeams";
import { type Ending, ESCAPE_PAYOFF, type EscapeAward, GLOBE_PAYOFF, type HostEscape, hostEscapeAfter, parseAwards, parseEnding } from "@/lib/classEscape";

interface Hosted {
  gameId: string;
  pin: string;
  quizTitle: string;
  classCode: string | null;
  className?: string | null;
  cometdUrl: string;
  ticket: string;
  questionCount: number;
  brand: ShownBrand;
  /** The grade (0 to 12) whose game look the screens use; null for a game from before game looks. */
  lookGrade: number | null;
  /** Players must tap the pattern on this screen to join with the PIN. */
  roomCheck?: boolean;
  /** The picture of the quiz's own theme, when this game is shown in it. */
  quizBackgroundUrl?: string | null;
}

interface Player {
  id: string;
  name: string;
  connected: boolean;
  score: number;
  /** 1 to the team count in a team game; 0 otherwise. */
  team: number;
  /** Joined with the PIN and a nickname, not signed in. */
  guest?: boolean;
  /** A shared team device: the first names of the people on it. */
  members?: string[];
  /** The player's built-in character (0 to 23); missing for none. */
  character?: number;
  /** Part run P15: the item a signed-in student earned and wears (gap 37), by key; missing for none. */
  item?: string;
}

interface TeamStanding {
  rank: number;
  team: number;
  score: number;
  members: number;
  /** Wave 2d: the team's name. */
  name?: string;
}

/** One device per player: each team's best player, shown on the podium. */
interface BestPlayer {
  team: number;
  teamName: string;
  name: string;
  score: number;
}

interface Ranked {
  rank: number;
  id: string;
  name: string;
  score: number;
  /** The player's built-in character (0 to 23); missing for none. */
  character?: number;
  /** Part run P15: the item a signed-in student earned and wears (gap 37), by key; missing for none. */
  item?: string;
}

/** New gaps run N5: podium titles beyond the plain rank, each absent when nobody earned it. */
interface PodiumTitles {
  fastest?: { id: string; name: string };
  mostImproved?: { id: string; name: string };
}

interface Question extends HostQuestion {
  total: number;
  /** How sure are we?: this question moves a team (a one-answer question in that game). */
  howSure?: boolean;
  visual?: string | null;
  openedAt: number;
  closesAt: number;
  /** False in an accuracy game: no countdown, the teacher closes the question. */
  timed?: boolean;
  /** Team talk: answers open (and the timer starts) at this server time. */
  talkEndsAt?: number;
  /** Mastery ordering brought this question back: the class got it wrong earlier. */
  repeat?: boolean;
}

/** How this game ends and how it is paced, as the teacher set it when hosting. */
interface Pacing {
  endAfterMinutes: number;
  scoreGoal: number;
  lateJoin: boolean;
  showCorrect: boolean;
  wrongPenaltySeconds: number;
  mastery: boolean;
}

const NO_PACING: Pacing = { endAfterMinutes: 0, scoreGoal: 0, lateJoin: true, showCorrect: true,
  wrongPenaltySeconds: 0, mastery: false };

interface Closed extends HostClosed {
  answered: number;
  /** How many got it right. */
  correctCount?: number;
  leaderboard: Ranked[];
  teams?: TeamStanding[];
  /** Gap 24: who has missed the last scored questions in a row. */
  pulse?: Struggling[];
  last: boolean;
}

const pickFor = (q: { pick?: Pick; qtype?: string }): Pick => q.pick ?? pickOf(q.qtype);

type View = "lobby" | "intro" | "question" | "results" | "podium" | "world" | "tiles" | "race" | "round";

/**
 * The host screen of a live game. A signed-in teacher opens it with their own session; a guest (gap 60) opens it with the host
 * link's secret, which is sent as a header and never put in an address the server sees.
 */
/**
 * Part run P23 phase 4: `t`, when passed, speaks the chrome around the classroom screen (status, the Hide/Show names
 * and End game buttons, the shared whiteboard's controls) in the teacher's chosen language; the question and answer
 * content stays English, as phase 3 left it for the student's own screens. Omitted, this screen reads as before.
 */
export function HostScreen({ guestKey, t = (key, vars) => translate("en", key, vars) }: {
  guestKey?: string;
  t?: (key: Key, vars?: Record<string, string>) => string;
}) {
  const say = useSay();
  const { pin } = useParams<{ pin: string }>();
  const me = useMe();
  const [game, setGame] = useState<Hosted | null>(null);
  // The game's host school's look; your own school's until the game has loaded.
  const shown = game?.brand ?? ownBrand(me);
  useOwnerBrand(game?.brand);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  // New gaps run N21: the self-paced copy released when the teacher ends the game early for stragglers.
  const [released, setReleased] = useState<AssignmentSummary | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [worldMapIndex, setWorldMapIndex] = useState(1);
  const [worldPositions, setWorldPositions] = useState<Record<string, [number, number]>>({});
  const [worldOpenDoors, setWorldOpenDoors] = useState<string[]>([]);
  const [worldEnded, setWorldEnded] = useState<{ winnerName: string } | null>(null);
  const [view, setView] = useState<View>("lobby");
  const [players, setPlayers] = useState<Player[]>([]);
  // The server lists at most 200 names; the count is always the full number.
  const [playerCount, setPlayerCount] = useState(0);
  const [intro, setIntro] = useState<{ index: number; total: number; startsAt: number | null; clip?: StoredVideo | null } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [answered, setAnswered] = useState({ answered: 0, expected: 0 });
  // Students with extra time (wave 1, F4b) still answering after the class's time: a count, never names.
  const [waiting, setWaiting] = useState(0);
  // Fair game (wave 1, F11): guests held after a burst of look-alike names, a full guest limit.
  const [held, setHeld] = useState<HeldGuest[]>([]);
  const [fullAt, setFullAt] = useState<number | null>(null);
  const [closed, setClosed] = useState<Closed | null>(null);
  const [podium, setPodium] = useState<{ top: Ranked[]; leaderboard: Ranked[]; teams?: TeamStanding[];
    ranked?: boolean; summary?: SummaryRow[]; bestPlayers?: BestPlayer[]; titles?: PodiumTitles } | null>(null);
  const [teamNames, setTeamNames] = useState<string[]>([]);
  const [teamDevices, setTeamDevices] = useState("EACH");
  const [teamTalk, setTeamTalk] = useState(0);
  // A brainstorm question's wall (Wave 2i).
  const [ideas, setIdeas] = useState<IdeasState | null>(null);
  const [mode, setMode] = useState("CLASSIC");
  // Whether the game shows places (F4c): a game without them ends with a celebration, not a podium.
  const [ranked, setRanked] = useState(true);
  // Unplugged: nobody joins; the teacher answers for the class. Confidence: players may boost their answers.
  const [playersJoin, setPlayersJoin] = useState(true);
  const [confidence, setConfidence] = useState(false);
  const [teamCount, setTeamCount] = useState(0);
  // Build Together (build-together-plan.md): every team's blocks and the class goal, as the game server last sent them.
  const [build, setBuild] = useState<BuildState | null>(null);
  // The Combat games (consent-gated-games-plan.md C2): the monster's energy, or every team's targets. No player is in it.
  const [combat, setCombat] = useState<CombatState | null>(null);
  // The collect-and-take games (C3): what the class holds, the picks made, what the round's takes moved. Totals only:
  // the server's field for this screen holds no player, so this screen can never show whose take it was.
  const [take, setTake] = useState<ClassTake | null>(null);
  // Fossil Hunt (C4): the dig site by dinosaur name, the picks made, and the round's reveal. The server's field for this
  // screen holds no player and no student's name, so this screen can never say which student is which dinosaur.
  const [hunt, setHunt] = useState<ClassHunt | null>(null);
  // Trust No One (C6): each crew's aliases, the votes in, and the round's reveal. The server's field for this screen holds
  // aliases and numbers and no player, so this screen can never say which student is which alias, or who voted.
  const [crew, setCrew] = useState<ClassCrew | null>(null);
  // Strike and Shield (C5): every team's wall and this question's picks. The server's field for this screen holds
  // teams and numbers and no player, so this screen can never say who struck.
  const [strike, setStrike] = useState<ClassStrike | null>(null);
  // Tile Board: the board, every team's points and whose turn it is. Nobody has a device, so no player is in it.
  const [tiles, setTiles] = useState<Tiles | null>(null);
  // Race finish: the boats racing, the two results at the end, and whether this game has one at all.
  const [race, setRace] = useState<RaceHost | null>(null);
  const [raceResult, setRaceResult] = useState<RaceSummary | null>(null);
  const [raceOn, setRaceOn] = useState(false);
  // How sure are we?: the mountain, and how many of each team have voted on the open question (never which answer).
  const [climb, setClimb] = useState<Climb | null>(null);
  const [hsVotes, setHsVotes] = useState<HostVotes | null>(null);
  // Own-pace round: the clock and the anonymous boxes, and the podium's "most right the first time" line.
  const [own, setOwn] = useState<OwnHost | null>(null);
  const [ownFirst, setOwnFirst] = useState<OwnFirst[]>([]);
  // Picture reveal (a payoff on the Own-pace round): the vote between pictures, the canvas, and the ending.
  const [pictureOn, setPictureOn] = useState(false);
  const [picVote, setPicVote] = useState<HostVote | null>(null);
  const [picChosen, setPicChosen] = useState<number | null>(null);
  const [canvas, setCanvas] = useState<HostCanvas | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  // Map teams (another payoff, the one with teams): the board, and the count at the end.
  const [mapOn, setMapOn] = useState(false);
  const [land, setLand] = useState<HostMap | null>(null);
  const [landEnd, setLandEnd] = useState<MapEnding | null>(null);
  // Cube Lines (the other payoff with teams): the cube, and the count at the end.
  const [cubeOn, setCubeOn] = useState(false);
  const [cube, setCube] = useState<HostCube | null>(null);
  const [cubeEnd, setCubeEnd] = useState<CubeEnding | null>(null);
  // Tower teams (the third with teams): the towers, and the ending they go up in again.
  const [towerOn, setTowerOn] = useState(false);
  const [towers, setTowers] = useState<HostTowers | null>(null);
  const [towerEnd, setTowerEnd] = useState<TowerEnding | null>(null);
  // Class escape (the other payoff): the journey and its shared questions, the ending, and the points once the teacher asks.
  const [escapeOn, setEscapeOn] = useState(false);
  // Globe Trek: the same journey and messages as a class escape, on a globe, and with no awards or points at the end.
  const [trekOn, setTrekOn] = useState(false);
  useEffect(() => { if (trekOn) fetchTrekScreen(); }, [trekOn]);
  const [escape, setEscape] = useState<HostEscape | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [escapeAwards, setEscapeAwards] = useState<EscapeAward[]>([]);
  const [escapePoints, setEscapePoints] = useState<{ top: Ranked[]; leaderboard: Ranked[] } | null>(null);
  // "Show points" is gone once pressed, and the points open below the fold: the focus goes to them.
  useEffect(() => {
    if (escapePoints) document.getElementById("escape-points")?.focus();
  }, [escapePoints]);
  // Where this game ends (0: with its questions) and the settings the lobby lists.
  const [pacing, setPacing] = useState<Pacing>(NO_PACING);
  const [endsAt, setEndsAt] = useState(0);
  // After a question closes: its answers first, then the leaderboard when the teacher asks for it.
  const [showBoard, setShowBoard] = useState(false);
  const [lobbyLocked, setLobbyLocked] = useState(false);
  // "Next question opens by itself": the server's countdown on these results; null when the teacher presses Next.
  const [nextAfterSeconds, setNextAfterSeconds] = useState(0);
  const [autoNext, setAutoNext] = useState<AutoNext | null>(null);
  // How the class reacts to the slide on screen (part 2g), and whether questions are read aloud (part 2f; off until chosen).
  const [reactions, setReactions] = useState<ReactionCounts>(NO_REACTIONS);
  const [boards, setBoards] = useState<Drawn[]>([]);
  // Part run P25: the one shared board, open or not, independent of the lobby/question/results view underneath.
  const [sharedBoard, setSharedBoard] = useState<Stroke[] | null>(null);
  // Class questions (gap run row 9): the server's lists, and whether the panel is open on this screen.
  const [qa, setQa] = useState<HostQa | null>(null);
  const [qaPanel, setQaPanel] = useState(false);
  const [readAloud, setReadAloud] = useReadAloudSetting();
  // "Stop on the reason": the question whose reason has been read, so its results show.
  const [stopOnReason, setStopOnReason] = useDeviceSwitch(STOP_ON_REASON_KEY);
  const [reasonRead, setReasonRead] = useState<number | null>(null);
  // Gap 13: the class screen may hide student names (display only); each player is then "Player N" by join order.
  const [hideNames, setHideNames] = useState(false);
  useEffect(() => setHideNames(readHideNames(pin)), [pin]);
  // New gaps run N1: one switch that turns off sound, animation and decorative chrome at once.
  const [quiet, setQuiet] = useState(false);
  useEffect(() => setQuiet(readQuietMode(pin)), [pin]);
  // Gap 57, keyboard-only host: N or the right arrow presses the screen's main "next" button.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!isNextKey(e)) return;
      const next = document.querySelector<HTMLButtonElement>("button[data-host-next]");
      if (next && !next.disabled) {
        e.preventDefault();
        next.click();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const playerIds = players.map((p) => p.id);
  const nameOf = (id: string, name: string) => shownName(hideNames, id, name, playerIds);
  const toggleHideNames = () => { writeHideNames(pin, !hideNames); setHideNames(!hideNames); };
  const look = game?.lookGrade ?? null;
  const skin = useGameSkin(pin);
  const band = lookBand(look);
  const words = lookWords(band, say);
  const { sound, muted, toggle } = useGameSound(band);
  const toggleQuiet = () => {
    const next = !quiet;
    writeQuietMode(pin, next);
    setQuiet(next);
    if (next && !muted) toggle();
  };
  const lobbyMusic = useLobbyMusic(band, view === "lobby" && !!game, muted || quiet);
  const live = useRef<LiveConnection | null>(null);
  const serverNow = useCallback(() => live.current?.serverNow() ?? Date.now(), []);

  const onMessage = useCallback((m: LiveMessage) => {
    const followAutoNext = (next: AutoNext | null) => {
      setAutoNext(next);
      if (next) setShowBoard(next.standingsShown);
    };
    if (m.tiles) setTiles(parseTiles(m.tiles));
    if (m.climb) setClimb(parseClimb(m.climb));
    if (m.type === "question") setHsVotes(null);
    if (m.howSure && typeof m.howSure === "object") setHsVotes(parseHostVotes(m.howSure));
    // Map teams: every message that is the board's is folded into it (lib/mapTeams.ts).
    setLand((l) => hostMapAfter(l, m as Record<string, unknown>));
    // Cube Lines: the same for the cube (lib/cubeLines.ts).
    setCube((c) => hostCubeAfter(c, m as Record<string, unknown>));
    // Tower teams: the same for the towers (lib/towerTeams.ts).
    setTowers((t) => hostTowersAfter(t, m as Record<string, unknown>));
    // Class escape: every message that is the journey's is folded into it (lib/classEscape.ts).
    setEscape((e) => hostEscapeAfter(e, m as Record<string, unknown>));
    switch (m.type) {
      case "pictureVote":
      case "pictureVotes":
        setPictureOn(true);
        if (m.type === "pictureVote") setPicChosen(null);
        setPicVote((v) => parseHostVote(m, v) ?? v);
        setView("round");
        break;
      case "pictureChosen":
        setPicChosen(Number(m.picture ?? 0));
        break;
      case "pictureStart":
      case "canvas": {
        const c = parseHostCanvas(m);
        if (c) {
          setPictureOn(true);
          setCanvas(c);
          setPicVote(null);
          setView("round");
        }
        break;
      }
      case "pictureFinishing":
        setCanvas((c) => (c ? { ...c, finishing: true, finishEndsAt: Number(m.endsAt ?? 0) } : c));
        break;
      case "ownStart":
      case "ownHost": {
        const o = parseOwnHost(m);
        if (o) {
          setOwn(o);
          setView("round");
        }
        break;
      }
      case "howSureProgress":
        setHsVotes(parseHostVotes(m));
        break;
      case "extended":
        setHsVotes((v) => (v ? { ...v, extended: true, closesAt: Number(m.closesAt ?? v.closesAt) } : v));
        break;
      case "tiles":
        if (m.phase === "TILES") setView("tiles");
        break;
      case "state": {
        setMode(String(m.mode ?? "CLASSIC"));
        setRanked(m.ranked !== false);
        setTeamCount(Number(m.teamCount ?? 0));
        setPlayersJoin(m.playersJoin !== false);
        setConfidence(m.confidence === true);
        setTeamNames((m.teamNames as string[]) ?? []);
        setTeamDevices(String(m.teamDevices ?? "EACH"));
        setTeamTalk(Number(m.teamTalkSeconds ?? 0));
        setBuild(parseBuild(m.build));
        setCombat(parseCombat(m.combat));
        setTake(parseClassTake(m.take));
        setHunt(parseClassHunt(m.hunt));
        setCrew(parseClassCrew(m.crew));
        setStrike(parseClassStrike(m.strike));
        setPacing({ endAfterMinutes: Number(m.endAfterMinutes ?? 0), scoreGoal: Number(m.scoreGoal ?? 0),
          lateJoin: m.lateJoin !== false, showCorrect: m.showCorrect !== false,
          wrongPenaltySeconds: Number(m.wrongPenaltySeconds ?? 0), mastery: m.mastery === true });
        setEndsAt(Number(m.endsAt ?? 0));
        setPlayers((m.players as Player[]) ?? []);
        setPlayerCount(Number(m.count ?? (m.players as Player[] | undefined)?.length ?? 0));
        setHeld((m.held as HeldGuest[] | undefined) ?? []);
        setLobbyLocked(m.lobbyLocked === true);
        setNextAfterSeconds(Number(m.nextAfterSeconds ?? 0));
        followAutoNext(parseAutoNext(m.autoNext));
        const phase = String(m.phase);
        setRaceOn(m.raceFinish === true);
        if (phase === "RACE") {
          const r = parseRaceHost(m.race);
          if (r) {
            setRace(r);
            setView("race");
          }
        }
        if (phase === "PODIUM" && m.raceResult) setRaceResult(parseRaceSummary(m.raceResult));
        if (m.payoff !== undefined) {
          setPictureOn(m.payoff === PICTURE_PAYOFF);
          setEscapeOn(m.payoff === ESCAPE_PAYOFF);
          setMapOn(m.payoff === MAP_PAYOFF);
          setCubeOn(m.payoff === CUBE_PAYOFF);
          setTowerOn(m.payoff === TOWER_PAYOFF);
          setTrekOn(m.payoff === GLOBE_PAYOFF);
        }
        if (phase === "PODIUM" && m.payoff === MAP_PAYOFF) setLandEnd(parseMapEnding(m.map));
        if (phase === "PODIUM" && m.payoff === CUBE_PAYOFF) setCubeEnd(parseCubeEnding(m.cube));
        if (phase === "PODIUM" && m.payoff === TOWER_PAYOFF) setTowerEnd(parseTowerEnding(m.tower));
        if (phase === "PODIUM" && (m.payoff === ESCAPE_PAYOFF || m.payoff === GLOBE_PAYOFF)) {
          setEnding(parseEnding(m.escape));
          setEscapeAwards(parseAwards(m.awards));
        }
        if (phase === "ROUND") {
          const o = parseOwnHost(m.own);
          if (o) {
            setOwn(o);
            setView("round");
          }
          // A class screen that reconnects mid-vote or mid-painting gets the picture's state with the rest.
          const pic = m.picture as Record<string, unknown> | undefined;
          if (pic?.state === "vote") {
            setPicVote(parseHostVote(pic));
            setView("round");
          } else if (pic) {
            const c = parseHostCanvas(pic);
            if (c) {
              setCanvas(c);
              setPicVote(null);
              setView("round");
            }
          }
        }
        if (phase === "PODIUM") setOwnFirst(parseOwnFirst(m.ownFirst));
        if (phase === "PODIUM" && m.reveal) setReveal(parseReveal(m.reveal));
        if (phase === "LOBBY") setView("lobby");
        if (phase === "TILES") setView("tiles");
        // Gap 10: a clip holds the pause until the teacher asks the question, so a reconnecting host sees it again.
        if (phase === "INTRO" && m.intro) {
          const in_ = m.intro as Record<string, unknown>;
          setIntro({ index: Number(in_.index), total: Number(in_.total), startsAt: null, clip: (in_.clip as StoredVideo | undefined) ?? null });
          setView("intro");
        }
        if (phase === "QUESTION" && m.question) {
          setIdeas((m.ideas as IdeasState | undefined) ?? null);
          setQuestion(m.question as unknown as Question);
          setReactions(reactionCounts(m.reactions));
          setAnswered({ answered: Number(m.answered ?? 0), expected: Number(m.expected ?? 0) });
          setView("question");
        }
        if ((phase === "RESULTS" || phase === "INTRO") && m.lastQuestion) {
          const lq = m.lastQuestion as Record<string, unknown>;
          setQuestion({ index: Number(lq.index), total: Number(m.total), text: String(lq.text), visual: (lq.visual as string) ?? null,
            choices: (lq.choices as string[]) ?? [], openedAt: 0, closesAt: 0, qtype: lq.qtype as string | undefined,
            pick: lq.pick as Pick | undefined, slider: lq.slider as HostQuestion["slider"], title: lq.title as string | undefined,
            scale: lq.scale as HostQuestion["scale"], image: lq.image as HostQuestion["image"], reveal: lq.reveal === true,
            choiceImages: lq.choiceImages as HostQuestion["choiceImages"], solid: lq.solid });
          setClosed({ index: Number(lq.index), correctIndex: Number(lq.correctIndex), explanation: (lq.explanation as string) ?? null,
            counts: (lq.counts as number[]) ?? [], answered: 0, leaderboard: (m.leaderboard as Ranked[]) ?? [],
            teams: (m.teams as TeamStanding[]) ?? undefined,
            // The server knows whether anything follows: mastery can owe a question, and a goal can end the game early.
            last: typeof lq.last === "boolean" ? lq.last : Number(lq.index) + 1 >= Number(m.total),
            qtype: lq.qtype as string | undefined, correctIndexes: lq.correctIndexes as number[] | undefined,
            key: lq.key as HostClosed["key"], stats: lq.stats as HostClosed["stats"],
            shown: typeof lq.shown === "boolean" ? lq.shown : undefined });
          setView("results");
        }
        if (phase === "PODIUM") {
          setPodium({ top: ((m.leaderboard as Ranked[]) ?? []).slice(0, 3), leaderboard: (m.leaderboard as Ranked[]) ?? [],
            teams: (m.teams as TeamStanding[]) ?? undefined, ranked: m.ranked !== false, summary: m.summary as SummaryRow[] | undefined,
            bestPlayers: m.bestPlayers as BestPlayer[] | undefined });
          setView("podium");
        }
        if (phase === "WORLD" && m.worldState) {
          const ws = m.worldState as Record<string, unknown>;
          setWorldMapIndex(Number(ws.mapIndex ?? 1));
          setWorldPositions((ws.positions ?? {}) as Record<string, [number, number]>);
          setWorldOpenDoors(Array.isArray(ws.openDoors) ? (ws.openDoors as string[]) : []);
          setView("world");
        }
        break;
      }
      case "lobby":
        if (m.build) setBuild(parseBuild(m.build));
        if (m.combat) setCombat(parseCombat(m.combat));
        if (m.take) setTake(parseClassTake(m.take));
        if (m.hunt) setHunt(parseClassHunt(m.hunt));
        if (m.crew) setCrew(parseClassCrew(m.crew));
        if (m.strike) setStrike(parseClassStrike(m.strike));
        setPlayers((m.players as Player[]) ?? []);
        setPlayerCount(Number(m.count ?? (m.players as Player[] | undefined)?.length ?? 0));
        break;
      case "intro":
        setIntro({ index: Number(m.index), total: Number(m.total),
          startsAt: m.startsAt != null ? Number(m.startsAt) : null, clip: (m.clip as StoredVideo | undefined) ?? null });
        setAutoNext(null);
        setView("intro");
        break;
      case "question":
        setIdeas(null);
        setQuestion(m as unknown as Question);
        setReactions(NO_REACTIONS);
        setBoards([]);
        setAnswered({ answered: 0, expected: Number(m.expected ?? 0) });
        setWaiting(0);
        if (m.endsAt !== undefined) setEndsAt(Number(m.endsAt));
        setView("question");
        break;
      case "answers":
        setAnswered({ answered: Number(m.answered), expected: Number(m.expected) });
        break;
      case "waiting":
        setWaiting(Number(m.count ?? 0));
        break;
      case "held":
        setHeld((m.players as HeldGuest[] | undefined) ?? []);
        break;
      case "guestsFull":
        setFullAt(Number(m.cap));
        break;
      case "guestCap":
        setFullAt(null);
        break;
      case "lobbyLock":
        setLobbyLocked(m.locked === true);
        break;
      case "autoNext":
        followAutoNext(parseAutoNext(m));
        break;
      case "boards":
        setBoards((m.boards as Drawn[]) ?? []);
        break;
      case "boardOpen":
        setSharedBoard((m.strokes as Stroke[] | undefined) ?? []);
        break;
      case "boardStroke":
        setSharedBoard((b) => (b === null ? b : [...b, m.stroke as Stroke]));
        break;
      case "boardCleared":
        setSharedBoard((b) => (b === null ? b : []));
        break;
      case "boardClosed":
        setSharedBoard(null);
        break;
      case "reactions":
        setReactions(reactionCounts(m));
        break;
      case "qa":
        setQa(hostQaOf(m as Record<string, unknown>));
        break;
      case "closed":
        // A slide has no results: the server moves straight on to the next question.
        if (m.qtype === "SLIDE") break;
        if (m.build) setBuild(parseBuild(m.build));
        if (m.combat) setCombat(parseCombat(m.combat));
        if (m.take) setTake(parseClassTake(m.take));
        if (m.hunt) setHunt(parseClassHunt(m.hunt));
        if (m.crew) setCrew(parseClassCrew(m.crew));
        if (m.strike) setStrike(parseClassStrike(m.strike));
        setClosed(m as unknown as Closed);
        setShowBoard(false);
        setView("results");
        break;
      case "picks":
        // A pick came in (C3.5): the count moves, and says how many, never whose.
        setTake((t) => applyPicks(t, m as Record<string, unknown>));
        // Fossil Hunt (C4.6): the counts while picks are out, and the dig site once, when every pick is in.
        setHunt((h) => applyHuntPicks(h, m as Record<string, unknown>));
        // Strike and Shield (C5.3): the counts while picks are out, and every wall once, when the last pick is in.
        setStrike((st) => applyStrikePicks(st, m as Record<string, unknown>));
        // The board comes once, with the round's last pick, so the places agree with the class's total and no
        // place moves with one student's pick.
        if (Array.isArray(m.leaderboard)) {
          const rows = m.leaderboard as Ranked[];
          setClosed((c) => (c && c.index === Number(m.index) ? { ...c, leaderboard: rows } : c));
        }
        break;
      case "reveal": {
        // Fossil Hunt (C4.6): the round's reveal. It names a dinosaur and never a student; the named board comes
        // with it, since inside a round there is none.
        setHunt((h) => applyHuntReveal(h, m as Record<string, unknown>));
        if (Array.isArray(m.leaderboard)) {
          const rows = m.leaderboard as Ranked[];
          setClosed((c) => (c ? { ...c, leaderboard: rows } : c));
        }
        break;
      }
      case "votes":
        // Trust No One (C6.6): a vote or a skip came in. The count moves, and says how many, never whose or for whom.
        setCrew((c) => applyCrewVotes(c, m as Record<string, unknown>));
        break;
      case "crewReveal":
        // Trust No One (C6.6): the round's reveal. It names each crew's Decoy alias and never a student.
        setCrew((c) => applyClassCrewReveal(c, m as Record<string, unknown>));
        break;
      case "ideas":
        setIdeas(m as unknown as IdeasState);
        break;
      case "moderated":
        // The teacher hid an answer: the stats come again without it.
        setClosed((c) => (c && c.index === Number(m.index) ? { ...c, stats: m.stats as HostClosed["stats"], answered: Number(m.answered) } : c));
        break;
      case "shown":
        setClosed((c) => (c && c.index === Number(m.index) ? { ...c, shown: true } : c));
        break;
      case "race": {
        // Race finish: the boats race between the last results and the podium. The result is already drawn.
        const r = parseRaceHost(m);
        if (r) {
          setRace(r);
          setView("race");
        }
        break;
      }
      case "escapePoints":
        setEscapePoints({ top: (m.top as Ranked[]) ?? [], leaderboard: (m.leaderboard as Ranked[]) ?? [] });
        break;
      case "podium":
        setOwnFirst(parseOwnFirst(m.ownFirst));
        setLandEnd(parseMapEnding(m.map));
        setCubeEnd(parseCubeEnding(m.cube));
        setTowerEnd(parseTowerEnding(m.tower));
        setEnding(parseEnding(m.escape));
        setEscapeAwards(parseAwards(m.awards));
        if (m.reveal) setReveal(parseReveal(m.reveal));
        if (m.raceResult) setRaceResult(parseRaceSummary(m.raceResult));
        if (m.build) setBuild(parseBuild(m.build));
        if (m.combat) setCombat(parseCombat(m.combat));
        if (m.take) setTake(parseClassTake(m.take));
        if (m.hunt) setHunt(parseClassHunt(m.hunt));
        if (m.crew) setCrew(parseClassCrew(m.crew));
        if (m.strike) setStrike(parseClassStrike(m.strike));
        setPodium({ top: (m.top as Ranked[]) ?? [], leaderboard: (m.leaderboard as Ranked[]) ?? [], teams: (m.teams as TeamStanding[]) ?? undefined,
          ranked: m.ranked !== false, summary: m.summary as SummaryRow[] | undefined, bestPlayers: m.bestPlayers as BestPlayer[] | undefined,
          titles: m.titles as PodiumTitles | undefined });
        setView("podium");
        break;
      case "worldStart":
        setWorldMapIndex(Number(m.mapIndex ?? 1));
        setWorldPositions((m.positions ?? {}) as Record<string, [number, number]>);
        setWorldOpenDoors([]);
        setView("world");
        break;
      case "positions":
        setWorldPositions((m.p ?? {}) as Record<string, [number, number]>);
        break;
      case "doorOpen":
        setWorldOpenDoors(Array.isArray(m.openDoors) ? (m.openDoors as string[]) : []);
        break;
      case "worldEnd":
        setWorldEnded({ winnerName: String(m.winnerName ?? "") });
        break;
      case "error":
        setError(String(m.message));
        break;
    }
  }, []);

  useEffect(() => {
    let connection: LiveConnection | null = null;
    let cancelled = false;
    api<Hosted>(guestKey ? `/api/v1/live/guest-host/${pin}` : `/api/v1/live/games/${pin}/host`,
      guestKey ? { headers: { "X-Host-Key": guestKey } } : {})
      .then(async (g) => {
        if (cancelled) return;
        setGame(g);
        connection = await connectLive({
          url: g.cometdUrl,
          pin: g.pin,
          ticket: g.ticket,
          role: "host",
          onMessage,
          onStatus: (s, message) => {
            setStatus(s);
            if (message && s === "failed") setError(message);
          },
        });
        live.current = connection;
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      cancelled = true;
      connection?.close();
    };
  }, [pin, onMessage, guestKey]);

  const send = (type: string, extra: Record<string, unknown> = {}) => {
    setError(null);
    live.current?.send({ type, ...extra });
  };
  const goNext = () => send("next", autoNext ? { turn: autoNext.turn } : {});
  const openStandings = () => {
    setShowBoard(true);
    if (autoNext) send("showStandings", { turn: autoNext.turn });
  };

  // End now: a game with a race finish asks once whether to run the race or skip it (the default is to run it).
  const endGame = () => {
    if (!window.confirm(t("endGameConfirm"))) return;
    const run = view === "race" || !raceOn || window.confirm(say("Run the race finish? OK runs the race, Cancel skips it."));
    send("end", { skipRace: !run });
  };

  const [seating, setSeating] = useState(false);

  /**
   * New gaps run N39: builds this team game's teams from the class's saved seating chart (named groups of
   * students) instead of random or manual picks — one team per group, wrapping if there are more groups than
   * teams. Only matches signed-in players already joined (their player id is their user id); a guest, or a
   * student whose seat is empty or who hasn't joined yet, is left exactly where they are.
   */
  async function useSeatingChart() {
    const classCode = game?.classCode;
    if (!classCode || teamCount === 0) return;
    setSeating(true);
    setError(null);
    try {
      const chart = await api<{ groups: { userId: string }[][] }>(
        "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/seating");
      const byPlayer = new Map(players.map((p) => [p.id, p] as const));
      chart.groups.forEach((group, i) => {
        const team = (i % teamCount) + 1;
        for (const seat of group) {
          if (byPlayer.get(seat.userId)) {
            send("moveTeam", { playerId: seat.userId, team });
          }
        }
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not load this class's seating chart.");
    }
    setSeating(false);
  }

  /**
   * New gaps run N21 (a scoped partial of "convert a live game to self-paced"): ends the game and hands out a
   * self-paced, untimed copy of the SAME quiz for stragglers to finish on their own. It restarts the whole quiz
   * rather than resuming exactly what is left, and its results are a separate record from this game's report.
   */
  const releaseSelfPaced = async () => {
    if (!game || !window.confirm(t("releaseSelfPacedConfirm"))) return;
    setReleasing(true);
    setError(null);
    try {
      const summary = await api<AssignmentSummary>(`/api/v1/live/games/${game.gameId}/release-self-paced`, { method: "POST" });
      setReleased(summary);
      send("end");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReleasing(false);
    }
  };

  const tileGame = tiles !== null;
  // The family's sounds: the reveal, and a fanfare for the podium. The lobby music is useLobbyMusic's.
  useEffect(() => {
    if (view === "results" && !tileGame) sound("reveal");   // a Tile Board says right or wrong itself
    if (view === "podium") sound("fanfare");
  }, [view, sound, tileGame]);

  // Cube Lines: one sound for each new drop on the class screen, the longer one when it finished a line.
  const drop = cube?.last?.drop ?? 0;
  const dropMadeLine = (cube?.last?.lines ?? 0) > 0;
  const heardDrop = useRef(0);
  useEffect(() => {
    // A screen opened again in the middle of a round hears of an old drop first, and stays silent.
    if (heardDrop.current > 0 ? drop > heardDrop.current : drop === 1) sound(dropMadeLine ? "line" : "bead");
    heardDrop.current = drop;
  }, [drop, dropMadeLine, sound]);
  const countLine = useCallback(() => sound("bead"), [sound]);

  // Tower teams: a knock for each new block, and a rising pair when it finished a floor.
  const placed = towers?.last?.placed ?? 0;
  const placedFinished = towers?.last?.finishedFloor === true;
  const heardPlaced = useRef(0);
  useEffect(() => {
    if (heardPlaced.current > 0 ? placed > heardPlaced.current : placed === 1) sound(placedFinished ? "build" : "block");
    heardPlaced.current = placed;
  }, [placed, placedFinished, sound]);
  const countFloor = useCallback(() => sound("block"), [sound]);

  // The host's option "Read questions aloud": each new question is read on this screen, in this person's language.
  const spoken = view === "question" && question && pickFor(question) !== "none"
    ? questionSpeech(question.text, question.choices, question.choiceImages) : null;
  const canSpeak = useAutoRead(readAloud && view === "question", spoken, me.locale);

  // The build step: each team's "block" cue as its new blocks land, one after another (B11).
  const building = mode === "BUILD";
  const teamMode = mode === "TEAM" || mode === "RELAY" || building || mapOn || cubeOn || towerOn;
  const onSkyline = view === "results" && showBoard && building && !!build;
  useEffect(() => {
    if (!onSkyline || !build) return;
    const timers = blockCueTimes(build).map((at) => setTimeout(() => sound("block"), at));
    return () => timers.forEach(clearTimeout);
  }, [onSkyline, build, sound]);

  // The Combat games (C2): the monster, or every team's targets. Both ride above the leaderboard rather than replacing
  // it, because unlike Build Together these games are ranked.
  const brawl = combat?.game === "MONSTER_BRAWL" ? combat : null;
  const tag = combat?.game === "LASER_TAG" ? combat : null;
  const onTargets = view === "results" && showBoard && !!tag;
  useEffect(() => {
    if (!onTargets || !tag) return;
    const timers = litCueTimes(tag).map((at) => setTimeout(() => sound("block"), at));
    return () => timers.forEach(clearTimeout);
  }, [onTargets, tag, sound]);

  const joinUrl = typeof window === "undefined" ? "" : window.location.host + "/play";
  const lastQuestion = closed?.last ?? false;
  // Games with something to pick or decide on the results screen go straight to it.
  const onReason = stopOnReason && view === "results" && !showBoard && !tiles && !take && !hunt && !crew && !strike && !climb
    && closed !== null && question !== null && reasonRead !== closed.index && stopsOnReason(closed);
  // The reason stays up until the teacher clicks on, so the countdown stops while it is read.
  const heldByReason = onReason && autoNext !== null && !autoNext.paused && autoNext.waitingFor === null ? autoNext.turn : null;
  useEffect(() => {
    if (heldByReason !== null) live.current?.send({ type: "pauseNext", turn: heldByReason });
  }, [heldByReason]);
  const leaveReason = (index: number) => {
    setReasonRead(index);
    if (autoNext?.paused) send("carryOnNext", { turn: autoNext.turn });
  };
  const canLockLobby = playersJoin && (view === "lobby"
    || (pacing.lateJoin && teamDevices !== "SHARED" && view !== "podium" && view !== "race"));

  return (
    <GameLook grade={look} kind="host" className={mode === "HOW_SURE" ? "hs-teams" : ""} background={gameBackground(skin, shown.backgroundUrl, game?.quizBackgroundUrl)} skin={skin} quiet={quiet}>
      <header className="gl-bar">
        <OwnerBrandMark brand={shown} />
        <span className="gl-spacer" />
        {game && <span className="gl-pill">{game.quizTitle}{game.classCode && " · " + groupName(game)}</span>}
        <span className="gl-pill" role="status">{status === "connected" ? "● " + t("liveStatus") : status === "reconnecting" ? t("reconnecting") : say.known(status)}</span>
        {playersJoin && (
          <button type="button" className="gl-quiet" aria-pressed={hideNames} onClick={toggleHideNames}>
            {hideNames ? t("showNames") : t("hideNames")}
          </button>
        )}
        <SoundToggle muted={muted} onToggle={toggle} />
        <button type="button" className="gl-quiet" aria-pressed={quiet} onClick={toggleQuiet} title={say("Turn off sound, animation and decorative chrome at once")}>
          {quiet ? say("Quiet mode: on") : say("Quiet mode")}
        </button>
        {canSpeak && (
          <label className="gl-quiet gl-read-aloud-option">
            <input type="checkbox" checked={readAloud} onChange={(e) => setReadAloud(e.target.checked)} /> {t("readAloudOption")}
          </label>
        )}
        <label className="gl-quiet gl-read-aloud-option" title={say("After a question most of the class got wrong, show the right answer and the reason on their own before the results.")}>
          <input type="checkbox" checked={stopOnReason} onChange={(e) => {
            // Switched on while results are up: it starts with the next question.
            if (e.target.checked) setReasonRead(closed?.index ?? null);
            setStopOnReason(e.target.checked);
          }} /> {say("Stop on the reason")}
        </label>
        {canLockLobby && view !== "lobby" && (
          <LobbyLockButton locked={lobbyLocked} onChange={(locked) => send("lockLobby", { locked })} />
        )}
        {view !== "podium" && view !== "lobby" && sharedBoard === null && (
          <button type="button" className="gl-quiet" onClick={() => send("openBoard")}>{t("openSharedBoard")}</button>
        )}
        {view !== "podium" && playersJoin && <HostQuestionsButton qa={qa} open={qaPanel} onToggle={() => setQaPanel((o) => !o)} />}
        {view !== "podium" && view !== "lobby" && (
          <button type="button" className="gl-quiet" onClick={endGame}>
            {t("endGameBtn")}
          </button>
        )}
        {view !== "podium" && view !== "lobby" && (
          <button type="button" className="gl-quiet" disabled={releasing} onClick={() => void releaseSelfPaced()}>
            {t("releaseSelfPacedBtn")}
          </button>
        )}
        {(view === "podium" || view === "lobby") && (
          <a className="gl-quiet" href="/home?tab=games"
             onClick={(e) => { if (view === "lobby" && !window.confirm(t("leaveLobbyConfirm"))) e.preventDefault(); }}>
            {t("backToQuizzes")}
          </a>
        )}
      </header>
      <main className="gl-main">
        {error && <div className="gl-alert danger" role="alert">{say.known(error)}</div>}
        {released && (
          <div className="gl-alert" role="status">
            {t("releaseSelfPacedDone", { code: released.code })}{" "}
            <a href={released.link} target="_blank" rel="noreferrer">{released.link}</a>
          </div>
        )}
        {sharedBoard !== null && (
          <SharedBoard strokes={sharedBoard} label={t("sharedBoard")} clearLabel={t("clearForEveryone")} closeLabel={t("closeTheBoard")}
                       onClear={() => send("clearBoard")} onClose={() => send("closeBoard")} />
        )}
        <FairGameNotices held={held} fullAt={fullAt} hideNames={hideNames}
          onAdmit={() => send("admitHeld")} onRemoveHeld={() => send("removeHeld")}
          onRaise={(cap) => send("guestCap", { cap })} />
        {qaPanel && view !== "podium" && (
          <HostQuestions qa={qa} onClose={() => setQaPanel(false)} onOpen={(open) => send("questionsOpen", { open })}
            onApprove={(id) => send("approveQuestion", { id })} onAnswered={(id) => send("questionAnswered", { id })}
            onRemove={(id) => send("removeQuestion", { id })} />
        )}

        {view === "world" && (
          <WorldHost mapIndex={worldMapIndex} positions={worldPositions} openDoors={worldOpenDoors}
                     ended={worldEnded} onEnd={() => send("end")} />
        )}

        {tiles && game && view !== "intro" && view !== "world" && view !== "race" && view !== "round" && (
          <TileBoard view={view} tiles={tiles} question={question} closed={closed}
                     ranked={ranked} band={band} quiet={quiet} locale={me.locale}
                     reportHref={guestKey ? null : "/teacher/games/" + game.gameId} send={send} sound={sound} />
        )}

        {view === "lobby" && game && !playersJoin && !tiles && (
          <div className="gl-center gl-in">
            <Buddy grade={look} />
            <h1 className="gl-title">{say("Unplugged game")}</h1>
            <p style={{ margin: 0, maxWidth: 640, textAlign: "center" }}>{say("No devices for students: show each question, let the class talk it over, then tap the class's answer on this screen and reveal it. Nobody joins with a PIN.")}</p>
            <button type="button" className="gl-btn gl-btn-big" onClick={() => send("start")}>{say("Start game")}</button>
          </div>
        )}

        {view === "lobby" && game && playersJoin && (
          <>
            <div className="gl-lobby-top gl-in">
              <div className="gl-card gl-join" style={{ "--i": 0 } as CSSProperties}>
                <span>{say("Join on any device at")}</span>
                <b>{joinUrl}</b>
              </div>
              <div className="gl-card gl-pin-card" style={{ "--i": 1 } as CSSProperties}>
                <div className="lbl">{say("Game PIN")}</div>
                <div className="gl-pin" aria-label={say("Game PIN {pin}", { pin: game.pin.split("").join(" ") })}>{formatPin(game.pin)}</div>
              </div>
              <div className="gl-card gl-qr-card" style={{ "--i": 2 } as CSSProperties}>
                <JoinQr url={window.location.origin + "/play?pin=" + game.pin} pin={game.pin} />
              </div>
              {game.roomCheck && !guestKey && <RoomPatternCard pin={game.pin} />}
              {!guestKey && <GuestHostLink pin={game.pin} />}
              <Buddy grade={look} className="gl-buddy-lobby" />
            </div>
            <p style={{ textAlign: "center", margin: 0 }}>
              {building && build ? say.known(lobbyLine(build)) : combat ? say.known(combatLobbyLine(combat)) : take ? takeLobbyLine(take.game, say)
                : hunt ? huntLobbyLine(say) : crew ? crewLobbyLine(say)
                : <>{say("{mode} game", { mode: say.known(GAME_MODES.find((g) => g.value === mode)?.label) ?? say("Classic") })}</>}
              {teamMode && teamDevices !== "SHARED" && <>{" "}{say("· {teamCount} teams, filled as players join", { teamCount })}</>}
              {teamMode && teamDevices === "SHARED" && <>{" "}{say("· {teamCount} teams, one device each", { teamCount })}</>}
              {teamMode && teamTalk > 0 && <>{" "}{say("· {teamTalk} seconds of team talk per question", { teamTalk })}</>}
              {building && <>{" "}{say("· no timer: you close each question")}</>}
              {mode === "ACCURACY" && <>{" "}{say("· no timer: you close each question")}</>}
              {mode === "LECTURE" && <>{" "}{say("· no timer, no points: you close each question")}</>}
              {confidence && <>{" "}{say("· Confidence on: players may boost their answers")}</>}
              {pacing.endAfterMinutes > 0 && <>{" "}{pacing.endAfterMinutes === 1 ? say("· ends after 1 minute") : say("· ends after {n} minutes", { n: pacing.endAfterMinutes })}</>}
              {pacing.scoreGoal > 0 && <>{" "}{say("· ends at {scoreGoal} points", { scoreGoal: pacing.scoreGoal.toLocaleString(pageTag()) })}</>}
              {!pacing.lateJoin && <>{" "}{say("· nobody joins once it starts")}</>}
              {!pacing.showCorrect && <>{" "}{say("· players aren't told if they were right")}</>}
              {pacing.wrongPenaltySeconds > 0 && <>{" "}{say("· {wrongPenaltySeconds}-second pause after a wrong answer", { wrongPenaltySeconds: pacing.wrongPenaltySeconds })}</>}
              {pacing.mastery && <>{" "}{say("· questions the class gets wrong come back")}</>}
              {nextAfterSeconds > 0 && <>{" "}{say("· the next question opens by itself")}</>}
            </p>
            {mapOn && land && lobbyBoardText(land, say) && <p style={{ textAlign: "center", margin: 0 }}>{lobbyBoardText(land, say)}</p>}
            {cubeOn && cube && lobbyCubeText(cube, say) && <p style={{ textAlign: "center", margin: 0 }}>{lobbyCubeText(cube, say)}</p>}
            {towerOn && towers && lobbyTowerText(towers, say) && <p style={{ textAlign: "center", margin: 0 }}>{lobbyTowerText(towers, say)}</p>}
            <HowToPlay game={pictureOn ? "Picture reveal" : escapeOn ? "Class escape" : mapOn ? "Map teams" : cubeOn ? "Cube Lines" : towerOn ? "Tower teams" : trekOn ? "Globe Trek" : confidence && mode === "CLASSIC" ? "Confidence" : GAME_MODES.find((g) => g.value === mode)?.label ?? "Classic"}
                       how={howToPlayGame(mode, confidence, pictureOn ? PICTURE_PAYOFF : escapeOn ? ESCAPE_PAYOFF : mapOn ? MAP_PAYOFF : cubeOn ? CUBE_PAYOFF : towerOn ? TOWER_PAYOFF : trekOn ? GLOBE_PAYOFF : null)}
                       scenes={demoScenesOfGame(mode, confidence, pictureOn ? PICTURE_PAYOFF : escapeOn ? ESCAPE_PAYOFF : mapOn ? MAP_PAYOFF : cubeOn ? CUBE_PAYOFF : towerOn ? TOWER_PAYOFF : trekOn ? GLOBE_PAYOFF : null)} folded />
            {building && build && <Skyline build={build} band={band} variant="lobby" />}
            {brawl && <MonsterBrawl brawl={brawl} band={band} variant="lobby" />}
            {tag && <LaserTag tag={tag} band={band} variant="lobby" />}
            {take && <TakeBoard take={take} band={band} variant="lobby" />}
            {hunt && <HuntSite hunt={hunt} band={band} variant="lobby" />}
            {crew && <CrewSite crew={crew} band={band} variant="lobby" />}
            {strike && <StrikeWalls strike={strike} band={band} variant="lobby" />}
            {teamMode && !building && teamCount > 0 && (
              <div className="gl-row center">
                {Array.from({ length: teamCount }, (_, i) => i + 1).map((t) => (
                  <span key={t} className="gl-row" style={{ gap: 6 }}>
                    <TeamBadge team={t} name={teamNames[t - 1]} /> {players.filter((p) => p.team === t).length}
                  </span>
                ))}
              </div>
            )}
            <LobbyMusic tune={lobbyMusic.tune} volume={lobbyMusic.volume} muted={muted}
                        onTune={lobbyMusic.setTune} onVolume={lobbyMusic.setVolume} />
            <div className="gl-row">
              <span className="gl-pill">{playerCount} {playerCount === 1 ? say("player") : say("players")}</span>
              {lobbyLocked && <span className="gl-pill" role="status">{say("Locked: nobody new can join")}</span>}
              <span className="gl-spacer" />
              {canLockLobby && <LobbyLockButton locked={lobbyLocked} onChange={(locked) => send("lockLobby", { locked })} />}
              <button type="button" className="gl-btn gl-btn-big" disabled={playerCount === 0} onClick={() => send("start")}>{say("Start game")}</button>
            </div>
            {teamMode && teamCount > 0 && players.length > 0 && (
              <>
                {game?.classCode && teamDevices !== "SHARED" && (
                  <div className="gl-row">
                    <button type="button" className="gl-btn" disabled={seating} onClick={useSeatingChart}
                            title={say("Builds teams from this class's saved seating chart (set up on its roster page), one team per group.")}>
                      {seating ? say("Seating…") : say("Use seating chart")}
                    </button>
                  </div>
                )}
                <TeamLobby players={players} teamCount={teamCount} names={teamNames} canMove={teamDevices !== "SHARED"}
                           nameOf={nameOf} hideNames={hideNames}
                           onMove={(playerId, team) => send("moveTeam", { playerId, team })}
                           onKick={(p) => window.confirm(say("Remove {name} from the game?", { name: nameOf(p.id, p.name) })) && send("kick", { playerId: p.id })} />
              </>
            )}
            <ul className="gl-chips gl-in" aria-label={say("Players")} hidden={teamMode && teamCount > 0}>
              {players.map((p, i) => (
                <li key={p.id} className={"gl-chip" + (p.connected ? "" : " away")} style={{ "--i": Math.min(i, 20) } as CSSProperties}>
                  {isCharacter(p.character) ? <CharacterAvatar character={p.character} item={p.item} size={30} /> : <PlayerBadge name={hideNames ? "?" : p.name} size={26} />}
                  {p.team > 0 && <TeamBadge team={p.team} />}
                  {nameOf(p.id, p.name)}
                  {p.guest && <span className="gl-guest">{say("Guest")}</span>}
                  <button type="button" title={say("Remove {name}", { name: nameOf(p.id, p.name) })} aria-label={say("Remove {name}", { name: nameOf(p.id, p.name) })}
                    onClick={() => window.confirm(say("Remove {name} from the game?", { name: nameOf(p.id, p.name) })) && send("kick", { playerId: p.id })}>
                    ×
                  </button>
                </li>
              ))}
              {playerCount > players.length && <li className="gl-chip away">{say("+{n} more", { n: playerCount - players.length })}</li>}
            </ul>
            {playerCount === 0 && !lobbyLocked && <p style={{ textAlign: "center", margin: 0 }}>{say("Waiting for students to join with the PIN…")}</p>}
          </>
        )}

        {view === "intro" && intro && <Intro intro={intro} serverNow={serverNow} grade={look} onAsk={() => send("next")} />}

        {view === "question" && question && pickFor(question) === "none" && (
          <HostSlide question={question} last={question.index + 1 >= question.total} lastLabel={finishLabel(ranked, mode)}
                     onNext={() => send("next")} reactions={reactions} />
        )}

        {view === "question" && question && pickFor(question) === "none" && (
          <BoardTiles boards={boards} nameOf={nameOf} />
        )}

        {view === "question" && question && !tiles && pickFor(question) !== "none" && (
          <>
            {building && build && <BuildRail build={build} />}
            {brawl && <EnergyBar brawl={brawl} />}
            {take && <TakeRail take={take} />}
            {hunt && <HuntRail hunt={hunt} />}
            {crew && <CrewRail crew={crew} />}
            <div className="gl-row">
              <span className="gl-pill">{say("Question {index} of {total}", { index: question.index + 1, total: question.total })}</span>
              {question.repeat && <span className="gl-pill">{say("Again · the class got this one wrong")}</span>}
              <EndsIn endsAt={endsAt} serverNow={serverNow} />
              <span className="gl-spacer" />
              {question.timed !== false && band !== "h912" && (
                <GameTimer band={band} openedAt={question.openedAt} closesAt={question.closesAt} serverNow={serverNow} />
              )}
              {playersJoin && !(climb && question.howSure) && <div className="gl-answered" aria-live="polite">{say.parts("{answered} of {expected} answered", { answered: <b>{answered.answered}</b>, expected: answered.expected })}</div>}
              {playersJoin && waiting > 0 && !(climb && question.howSure) && (
                <div className="gl-answered" role="status">{say("Waiting for {waiting} more", { waiting })}</div>
              )}
              {!playersJoin ? <button type="button" className="gl-quiet" onClick={() => send("skip")}>{say("Skip")}</button>
                : climb && question.howSure === true ? <button type="button" className="gl-btn" onClick={() => send("skip")}>{say("Lock now")}</button>
                : question.timed === false
                ? <button type="button" className="gl-btn" onClick={() => send("skip")}>{say("Close question")}</button>
                : <button type="button" className="gl-quiet" onClick={() => send("skip")}>{say("Skip")}</button>}
            </div>
            {question.timed !== false && band === "h912" && (
              <GameTimer band={band} openedAt={question.openedAt} closesAt={question.closesAt} serverNow={serverNow} />
            )}
            {question.timed !== false && <LastSecondsTicks until={question.closesAt} serverNow={serverNow} tick={() => sound("tick")} />}
            {question.talkEndsAt && <TalkCountdown until={question.talkEndsAt} serverNow={serverNow} host />}
            <div className="gl-q-row gl-in">
              <h1 className="gl-card gl-q">
                {question.visual && <span className="gl-visual" aria-hidden="true">{question.visual}</span>}<MathText text={question.text} />
              </h1>
              <ReadAloudButton text={questionSpeech(question.text, question.choices, question.choiceImages)} locale={me.locale} />
              <Buddy grade={look} className="gl-buddy-side" />
            </div>
            {question.image && pickFor(question) !== "point" && pickFor(question) !== "label" && (question.reveal
              ? <QuestionImageView image={question.image} reveal openedAt={question.talkEndsAt ?? question.openedAt}
                                   closesAt={question.closesAt} serverNow={serverNow} />
              : <HostQuestionPicture question={question} />)}
            <QuestionSound audio={question.audio} />
            <PassageView passage={question.passage} />
            <QuestionSolid key={"solid" + question.index} solid={question.solid} host />
            {pickFor(question) === "ideas" && playersJoin && ideas && ideas.index === question.index ? (
              <BrainstormWall state={ideas} onHide={(id) => send("hide", { index: question.index, id })}
                              onApprove={(id) => send("approveIdea", { index: question.index, id })}
                              onMerge={(ids) => send("merge", { index: question.index, ids })}
                              onShow={() => send("show", { index: question.index })} onNext={() => send("next")} />
            ) : climb && question.howSure === true ? (
              <div className="hs">
                {hsVotes && <HowSureProgress votes={hsVotes} />}
                {hsVotes?.extended && <p className="hs-notice" role="status">{say("Ten more seconds for any team that is tied. A team still tied then passes.")}</p>}
                <HowSureMountain climb={climb} />
              </div>
            ) : playersJoin ? <HostOpenAnswers question={question} />
              : <ClassAnswerPanel key={question.index} question={question}
                                  onAnswer={(answer) => send("classAnswer", { index: question.index, answer })} />}
          </>
        )}

        {onReason && <ReasonStop key={closed.index} question={question} closed={closed} onNext={() => leaveReason(closed.index)} />}
        {view === "results" && autoNext && !tiles && !onReason && (
          <AutoNextBar next={autoNext} serverNow={serverNow} onPause={() => send("pauseNext", { turn: autoNext.turn })}
                       onCarryOn={() => send("carryOnNext", { turn: autoNext.turn })} />
        )}
        {view === "results" && closed && question && !tiles && !showBoard && !onReason && (
          <>
            <div className="gl-row">
              <span className="gl-pill">{say("Question {index} of {total}", { index: closed.index + 1, total: question.total })}</span>
              {take && <span className="gl-pill">{say.known(picksText(take))}</span>}
              {hunt && <span className="gl-pill">{say.known(huntPicksText(hunt))}</span>}
              {crew && crew.voting && !crew.revealed && <span className="gl-pill">{say.known(crewStatus(crew))}</span>}
              <EndsIn endsAt={endsAt} serverNow={serverNow} />
              <span className="gl-spacer" />
              {/* Build Together: the answers first, then the skyline with the new blocks (polls add none: straight on).
                  Fossil Hunt: the answers first, then the dig site, which stands in for the board inside a round (C4.3). */}
              <button type="button" className="gl-btn gl-btn-big" data-host-next aria-keyshortcuts="N ArrowRight" title={say.known(NEXT_KEY_HINT)}
                      onClick={() => (crew && crew.ends && !crew.revealed ? goNext()
                        : hunt || closed.leaderboard.length > 0 || (building && build?.scored) ? openStandings() : goNext())}>
                {crew && crew.ends && !crew.revealed ? say.known(crewNextLabel(crew, "Next question"))
                  : hunt ? say.known(siteButtonLabel(hunt))
                  : closed.leaderboard.length > 0 ? (band === "m68" ? say("High scores") : say("Leaderboard"))
                  : building && build?.scored ? say("See the skyline") : lastQuestion ? say.known(finishLabel(ranked, mode)) : say("Next question")}
              </button>
            </div>
            <div className="gl-q-row gl-in">
              <h1 className="gl-card gl-q">
                <MathText text={question.text} />
                {closed.explanation && <span className="gl-explain"><MathText text={closed.explanation} /></span>}
              </h1>
              <Buddy grade={look} mood="happy" className="gl-buddy-side" />
            </div>
            {pickFor(question) !== "point" && pickFor(question) !== "label" && <HostQuestionPicture question={question} />}
            <QuestionSolid key={"solid" + question.index} solid={question.solid} host />
            {(closed.qtype ?? question.qtype) === "BRAINSTORM" ? (
              <BrainstormResults ideas={((closed.stats as { ideas?: { id: string; text: string; votes: number }[] } | undefined)?.ideas) ?? []} />
            ) : climb?.scored && closed.correctIndex >= 0 ? (
              // How sure are we?: the team calls below say what each team chose, so the answer is one line, not a bar for each.
              <p className="gl-card hs-text hs-answer-line">{say("The answer was {answer}", { answer: question.choices[closed.correctIndex] ?? "" })}</p>
            ) : <HostResults question={question} closed={closed}
                         moderation={{ onHide: (id) => send("hide", { index: closed.index, id }), onShow: () => send("show", { index: closed.index }) }} />}
            {/* A question that moves nobody keeps its usual results above and says so in a line: no mountain squeezed under them. */}
            {climb && !climb.scored && question.howSure !== true && (
              <p className="hs-text" role="status">{say("This question moves no team: it was answered the usual way.")}</p>
            )}
            {climb && (climb.scored || question.howSure === true) && (
              <div className="hs">
                <HowSureCalls climb={climb} choices={question.choices} eligible={question.howSure === true} />
                <HowSureMountain climb={climb} />
                {climb.reached && closed.index + 1 < question.total && (
                  <div className="gl-row center">
                    <p className="hs-text" role="status">{say("A team reached the summit! Keep playing, or end the game here.")}</p>
                    <button type="button" className="gl-quiet" onClick={() => send("end")}>{say("End the game")}</button>
                  </div>
                )}
              </div>
            )}
            {closed.pulse && <ClassPulse pulse={closed.pulse} nameOf={nameOf} />}
            {/* Trust No One: while the round's votes are out, and once it is revealed (C6.3). Aliases and counts only. */}
            {crew && (crew.voting || crew.revealed) && (
              <>
                <p className="hunt-status crew-status" aria-hidden="true">{say.known(crewStatus(crew))}</p>
                <p className="sr-only" role="status">{say.known(crewAnnouncement(crew))}</p>
                <CrewSite crew={crew} band={band} />
              </>
            )}
          </>
        )}

        {onSkyline && closed && question && build && (
          <>
            <div className="gl-row">
              <span className="gl-pill">{say("After question {index} of {total}", { index: closed.index + 1, total: question.total })}</span>
              <span className="gl-spacer" />
              <button type="button" className="gl-btn gl-btn-big" data-host-next aria-keyshortcuts="N ArrowRight" title={say.known(NEXT_KEY_HINT)} onClick={goNext}>
                {lastQuestion ? say("Show the finished skyline") : say("Next question")}
              </button>
            </div>
            <p className="sky-status" aria-hidden="true">{say.known(statusLine(build))}</p>
            <p className="sr-only" role="status">{say.known(announcement(build))}</p>
            <Skyline build={build} band={band} lit />
          </>
        )}

        {view === "results" && closed && question && showBoard && !building && (
          <>
            <div className="gl-row">
              <span className="gl-pill">{say("After question {index} of {total}", { index: closed.index + 1, total: question.total })}</span>
              <span className="gl-spacer" />
              {/* Fossil Hunt: while the round's last picks are out this press asks for the reveal. It sends the same
                  "next": the server answers it with the reveal and stays on the question (C4.6). */}
              <button type="button" className="gl-btn gl-btn-big" data-host-next aria-keyshortcuts="N ArrowRight" title={say.known(NEXT_KEY_HINT)} onClick={goNext}>
                {say.known(crewNextLabel(crew, hostNextLabel(hunt, lastQuestion ? finishLabel(ranked, mode) : "Next question")))}
              </button>
            </div>
            {brawl && (
              <>
                <p className="brawl-status" aria-hidden="true">{say.known(brawlStatus(brawl))}</p>
                <p className="sr-only" role="status">{say.known(brawlAnnouncement(brawl))}</p>
                <MonsterBrawl brawl={brawl} band={band} lit />
              </>
            )}
            {tag && (
              <>
                <p className="tag-status" aria-hidden="true">{say.known(tagStatus(tag))}</p>
                <p className="sr-only" role="status">{say.known(tagAnnouncement(tag))}</p>
                <LaserTag tag={tag} band={band} lit />
              </>
            )}
            {take && (
              <>
                <p className="take-status" aria-hidden="true">{say.known(classStatus(take))}</p>
                <p className="sr-only" role="status">{say.known(classAnnouncement(take))}</p>
                <TakeBoard take={take} band={band} />
              </>
            )}
            {hunt && (
              <>
                <p className="hunt-status" aria-hidden="true">{say.known(siteStatus(hunt))}</p>
                <p className="sr-only" role="status">{say.known(siteAnnouncement(hunt))}</p>
                <HuntSite hunt={hunt} band={band} />
              </>
            )}
            {crew && (
              <>
                <p className="hunt-status crew-status" aria-hidden="true">{say.known(crewStatus(crew))}</p>
                <p className="sr-only" role="status">{say.known(crewAnnouncement(crew))}</p>
                <CrewSite crew={crew} band={band} />
              </>
            )}
            {/* Strike and Shield (C5.3): the walls, which moved once, when every pick of this question was in. */}
            {strike && <StrikeWalls strike={strike} band={band} />}
            {closed.teams && closed.teams.length > 0 && <TeamStandings teams={closed.teams} title={say("Teams")} />}
            {/* Fossil Hunt shows no named board inside a round: it comes with the reveal, and only then (C4.3). */}
            {(!hunt || (hunt.revealed && closed.leaderboard.length > 0)) && (
              <>
                <h2 className="gl-title">{closed.teams && closed.teams.length > 0 ? say("Top players") : say.known(words.leaderboard)}</h2>
                <Board rows={closed.leaderboard} nameOf={nameOf} unit={take?.unit ?? hunt?.unit} />
              </>
            )}
          </>
        )}

        {view === "round" && pictureOn && picVote && !canvas && (
          <PictureVoteHost vote={picVote} chosen={picChosen} serverNow={serverNow} onSkip={() => send("skipVote")} />
        )}
        {view === "round" && pictureOn && canvas && (
          <PictureHost canvas={canvas} own={own} serverNow={serverNow} onFinish={() => send("finishPicture")} onEnd={endGame} />
        )}
        {view === "round" && escapeOn && escape && (
          <EscapeHost escape={escape} own={own} band={band} serverNow={serverNow} onAddMinute={() => send("addMinute")} onEnd={endGame} />
        )}
        {view === "round" && trekOn && escape && (
          <TrekHost escape={escape} own={own} band={band} serverNow={serverNow} onAddMinute={() => send("addMinute")} onEnd={endGame} />
        )}
        {view === "round" && mapOn && land?.board && <MapHost map={land} own={own} serverNow={serverNow} onEnd={endGame} />}
        {view === "round" && cubeOn && cube?.board && <CubeHost cube={cube} own={own} serverNow={serverNow} nameOf={nameOf} onEnd={endGame} />}
        {view === "round" && towerOn && towers?.board && <TowerHost tower={towers} own={own} serverNow={serverNow} nameOf={nameOf} onEnd={endGame} />}
        {view === "round" && !pictureOn && !escapeOn && !mapOn && !cubeOn && !towerOn && !trekOn && own && <OwnPaceHost own={own} serverNow={serverNow} onEnd={endGame} />}

        {view === "race" && race && <RaceStream race={race} serverNow={serverNow} onSkip={() => send("next")} />}

        {view === "podium" && podium && raceResult && <RaceResults race={raceResult} />}

        {view === "podium" && podium && ownFirst.length > 0 && !pictureOn && !escapeOn && !mapOn && !cubeOn && !towerOn && !trekOn && <OwnFirstList first={ownFirst} />}

        {view === "podium" && podium && building && build && (
          <>
            {build.reached && !quiet && <Confetti band={band} />}
            <h1 className="gl-title">{say("The finished skyline")}</h1>
            <p className="sky-outcome" role="status">{goalOutcome(build, say)}</p>
            <Skyline build={build} band={band} caption={(t) => t.badgeLabel && (
              <span className="sky-badge"><span aria-hidden="true">🏅 </span><b>{say.known(t.badgeLabel)}</b>: {badgeText(t.badge, say)}</span>
            )} />
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {view === "podium" && podium && climb && (
          <>
            {climb.reached && !quiet && <Confetti band={band} />}
            <h1 className="gl-title">{climb.reached ? say("A team reached the summit!") : say("The climb is over")}</h1>
            <div className="hs"><HowSureMountain climb={climb} /></div>
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* A picture reveal ends on the picture and its question. No names, no places and no questions are shown. */}
        {view === "podium" && podium && pictureOn && (
          <>
            {reveal ? <PictureRevealEnd reveal={reveal} quiet={quiet} />
              : <h1 className="gl-title">{say("The game ended before a picture was painted.")}</h1>}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* Map teams ends on the count: the teams and the board, and no student's name, place or points. */}
        {view === "podium" && podium && mapOn && (
          <>
            {landEnd ? <MapEnd ending={landEnd} quiet={quiet} cheer={quiet ? null : <Confetti band={band} />} /> : <h1 className="gl-title">{say("The game ended before the board was laid out.")}</h1>}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* Cube Lines ends the same way, on each team's lines. */}
        {view === "podium" && podium && cubeOn && (
          <>
            {cubeEnd ? <CubeEnd ending={cubeEnd} quiet={quiet} cheer={quiet ? null : <Confetti band={band} />} onLine={countLine} /> : <h1 className="gl-title">{say("The game ended before the cube was set up.")}</h1>}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* Tower teams too, on the tallest tower. */}
        {view === "podium" && podium && towerOn && (
          <>
            {towerEnd ? <TowerEnd ending={towerEnd} quiet={quiet} cheer={quiet ? null : <Confetti band={band} />} onFloor={countFloor} /> : <h1 className="gl-title">{say("The game ended before the first floor was laid.")}</h1>}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* A Globe Trek ends on how far the class travelled together: no awards, places or points. */}
        {view === "podium" && podium && trekOn && (
          <>
            {ending?.place.escaped && !quiet && <Confetti band={band} />}
            {ending ? <TrekEnd ending={ending} /> : <h1 className="gl-title">{say("The game ended before the journey began.")}</h1>}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {/* A class escape ends on the class's journey and three awards. Places and points show only when the teacher chose them. */}
        {view === "podium" && podium && escapeOn && (
          <>
            {ending?.place.escaped && !quiet && <Confetti band={band} />}
            {ending ? <EscapeEnd ending={ending} awards={escapeAwards} hideNames={hideNames}
                                 onShowPoints={podium.ranked === false && !escapePoints ? () => send("showPoints") : null} />
              : <h1 className="gl-title">{say("The game ended before the journey began.")}</h1>}
            {(podium.ranked !== false || escapePoints) && (
              <section className="ce" aria-labelledby="escape-points">
                <h2 id="escape-points" className="gl-sub" tabIndex={-1}>{say("Points")}</h2>
                <Podium top={(escapePoints ?? podium).top} grade={look} band={band} nameOf={nameOf} />
                <Board rows={(escapePoints ?? podium).leaderboard} nameOf={nameOf} />
              </section>
            )}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {view === "podium" && podium && !tiles && !climb && podium.ranked === false && !building && !pictureOn && !escapeOn && !mapOn && !cubeOn && !towerOn && !trekOn && (
          <>
            {/* Grade-fit (wave 1, F4c): a game with no places ends with a class celebration. */}
            {mode !== "LECTURE" && !quiet && <Confetti band={band} />}
            <h1 className="gl-title">{mode === "LECTURE" ? <>{say("That's the end of the lecture")}</> : say("Well done, everyone!")}</h1>
            <LectureSummary rows={podium.summary ?? []} />
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
          </>
        )}

        {view === "podium" && podium && !tiles && !climb && podium.ranked !== false && !escapeOn && !mapOn && !cubeOn && !towerOn && !trekOn && (
          <>
            {!quiet && <Confetti band={band} />}
            <h1 className="gl-title">{!playersJoin ? say("The class finished!") : say.known(words.podium)}</h1>
            {/* The Combat games end on what the class or the teams did together, above the places (C2). */}
            {brawl && (
              <>
                <p className="brawl-outcome" role="status">{brawlOutcome(brawl, say)}</p>
                <MonsterBrawl brawl={brawl} band={band} />
              </>
            )}
            {tag && (
              <>
                <p className="tag-status" role="status">{say.known(tagOutcome(tag))}</p>
                <LaserTag tag={tag} band={band} />
              </>
            )}
            {/* A collect-and-take game ends on what the class holds between them: no taker, no giver (C3). */}
            {take && (
              <>
                <p className="take-status" role="status">{say.known(classOutcome(take))}</p>
                <TakeBoard take={take} band={band} variant="final" />
              </>
            )}
            {/* Trust No One ends on what the class holds, and on the last round's reveal when the game stopped on one (C6). */}
            {crew && (
              <>
                <p className="hunt-status crew-status" role="status">{say.known(crewOutcome(crew))}</p>
                <CrewSite crew={crew} band={band} variant="final" />
              </>
            )}
            {/* Fossil Hunt ends on what the class holds, and on the last round's reveal when the game stopped on one (C4). */}
            {hunt && (
              <>
                <p className="hunt-status" role="status">{say.known(huntOutcome(hunt))}</p>
                <HuntSite hunt={hunt} band={band} variant="final" />
              </>
            )}
            {strike && <StrikeWalls strike={strike} band={band} variant="final" />}
            {podium.summary && podium.summary.length > 0 && <ClassSnapshot rows={podium.summary} />}
            {podium.teams && podium.teams.length > 0 && (
              <div style={{ maxWidth: 900, margin: "0 auto", width: "100%" }}>
                <TeamStandings teams={podium.teams.slice(0, 3)}
                               title={say("{name} wins!", { name: podium.teams[0].name ?? say("Team {n}", { n: podium.teams[0].team }) })} />
                {podium.bestPlayers && podium.bestPlayers.length > 0 && (
                  <>
                    <h2 style={{ margin: "16px 0 8px" }}>{say("Each team's best player")}</h2>
                    <ul className="team-standings">
                      {podium.bestPlayers.map((b) => (
                        <li key={b.team}>
                          <TeamBadge team={b.team} name={b.teamName} />
                          <span>{hideNames ? say("Best player") : b.name}</span>
                          <span className="spacer" />
                          <span>{b.score.toLocaleString(pageTag())}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            <Podium top={podium.top} grade={look} band={band} nameOf={nameOf} unit={take?.unit ?? hunt?.unit} />
            {podium.titles && (podium.titles.fastest || podium.titles.mostImproved) && (
              <ul className="gl-row center podium-titles" aria-label={say("Other podium titles")}>
                {podium.titles.fastest && <li className="chip chip-ok">{say("⚡ Fastest:")}{" "}{hideNames ? say("a player") : podium.titles.fastest.name}</li>}
                {podium.titles.mostImproved && <li className="chip chip-ok">{say("📈 Most improved:")}{" "}{hideNames ? say("a player") : podium.titles.mostImproved.name}</li>}
              </ul>
            )}
            <div className="gl-row center">
              {game && !guestKey && <Link className="gl-btn" href={"/teacher/games/" + game.gameId}>{say("See the full report")}</Link>}
            </div>
            {podium.leaderboard.length > 3 && <Board rows={podium.leaderboard} nameOf={nameOf} unit={take?.unit ?? hunt?.unit} />}
          </>
        )}
      </main>
    </GameLook>
  );
}

/**
 * How long the game has left when the teacher set a time limit: the open question closes and the podium comes up when
 * it runs out. Nothing is drawn for a game that ends with its questions.
 */
/**
 * New gaps run N15: a one-line "what the class got right" snapshot shown right as the game ends, before the
 * podium — the overall share right and the hardest question, from the same per-question summary the server
 * already sends for a Lecture's end screen.
 */
function ClassSnapshot({ rows }: { rows: SummaryRow[] }) {
  const say = useSay();
  const scored = rows.filter((r) => r.percentCorrect !== null);
  if (scored.length === 0) return null;
  const overall = Math.round(scored.reduce((sum, r) => sum + (r.percentCorrect ?? 0), 0) / scored.length);
  const hardest = scored.reduce((worst, r) => (r.percentCorrect! < worst.percentCorrect! ? r : worst));
  return (
    <div className="gl-card gl-host-panel gl-in" style={{ maxWidth: 560, margin: "0 auto 16px" }}>
      <div className="gl-host-panel-big">{say("{overall}% right overall", { overall })}</div>
      {hardest.percentCorrect! < 50 && <p className="muted">{say("Hardest: {text} ({percentCorrect}% right)", { text: hardest.text, percentCorrect: hardest.percentCorrect! })}</p>}
    </div>
  );
}

function EndsIn({ endsAt, serverNow }: { endsAt: number; serverNow: () => number }) {
  const say = useSay();
  const left = useCountdown(endsAt || null, serverNow);
  if (!endsAt) return null;
  return <span className="gl-pill">{say("Game ends in {left}:{left2}", { left: Math.floor(left / 60), left2: String(left % 60).padStart(2, "0") })}</span>;
}

/** {@code unit}: what the number counts in a collect-and-take game (gold, credits, gems) or in Fossil Hunt (fossils); points when there is none. */
function Board({ rows, nameOf, unit }: { rows: Ranked[]; nameOf: (id: string, name: string) => string; unit?: TakeUnit | HuntUnit }) {
  const say = useSay();
  return (
    <ol className="gl-board gl-in">
      {rows.map((r, i) => (
        <li key={r.id} style={{ "--i": Math.min(i, 10) } as CSSProperties}>
          <span className="rk gl-on">{r.rank}</span>
          <span className="nm">{isCharacter(r.character) && <CharacterAvatar character={r.character} item={r.item} size={36} className="gl-char-row" />}{nameOf(r.id, r.name)}</span>
          <span className="sc">{r.score.toLocaleString(pageTag())}{unit && <span className="sc-unit"> {say.known(unit)}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

/** First place in the middle, second on the left, third on the right; each block says its place in words too. */
function Podium({ top, grade, band, nameOf, unit }: {
  top: Ranked[]; grade: number | null; band: Band; nameOf: (id: string, name: string) => string; unit?: TakeUnit | HuntUnit;
}) {
  const say = useSay();
  const places = [say("First place"), say("Second place"), say("Third place")];
  return (
    <div className="gl-podium gl-in">
      {[1, 0, 2].map((i) => top[i] && (
        <div key={top[i].id} className={"col p" + (i + 1)} style={{ "--i": [1, 0, 2][i] } as CSSProperties}>
          {isCharacter(top[i].character) ? <CharacterAvatar character={top[i].character} item={top[i].item} size={96} className="gl-char-podium" />
            : i === 0 && band === "k2" && <Buddy grade={grade} mood="happy" />}
          <div className="who">{nameOf(top[i].id, top[i].name)}</div>
          <div className="pts">{top[i].score.toLocaleString(pageTag())} {say.known(unit) ?? say("points")}</div>
          <div className="block gl-on-large" aria-label={places[i]}>{top[i].rank}</div>
        </div>
      ))}
    </div>
  );
}

/** Teams in order of their average score; each row shows the team's badge, so colour is never the only cue. */
function TeamStandings({ teams, title }: { teams: TeamStanding[]; title: string }) {
  const say = useSay();
  return (
    <div>
      <h2 style={{ marginBottom: 10 }}>{say.known(title)}</h2>
      <ol className="team-standings">
        {teams.map((t) => (
          <li key={t.team}>
            <span>{t.rank}.</span>
            <TeamBadge team={t.team} name={t.name} big />
            <span style={{ opacity: 0.8, fontSize: 16 }}>{t.members} {t.members === 1 ? say("player") : say("players")}</span>
            <span className="spacer" />
            <span>{t.score} <span style={{ fontSize: 14 }}>{say("average")}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * One device per player: the lobby grouped by team, with a "Move to" menu (a native select, so it works from the
 * keyboard and a screen reader) on each player. One device per team: each device with its first names.
 */
function TeamLobby({ players, teamCount, names, nameOf, hideNames, canMove, onMove, onKick }: {
  players: Player[];
  teamCount: number;
  names: string[];
  nameOf: (id: string, name: string) => string;
  hideNames: boolean;
  canMove: boolean;
  onMove: (playerId: string, team: number) => void;
  onKick: (p: Player) => void;
}) {
  const say = useSay();
  return (
    <div className="gl-team-lobby gl-in">
      {Array.from({ length: teamCount }, (_, i) => i + 1).map((t) => {
        const here = players.filter((p) => p.team === t);
        const name = names[t - 1] ?? say("Team {n}", { n: t });
        return (
          <section key={t} className="gl-card gl-team-col" aria-label={name}>
            <h2><TeamBadge team={t} name={name} /> <span className="gl-sub">{here.length}</span></h2>
            <ul>
              {here.map((p) => (
                <li key={p.id} className={p.connected ? "" : "away"}>
                  {isCharacter(p.character) && <CharacterAvatar character={p.character} item={p.item} size={30} />}
                  <span className="nm">{nameOf(p.id, p.name)}</span>
                  {!hideNames && p.members && p.members.length > 0 && <span className="gl-sub">{p.members.join(", ")}</span>}
                  {canMove && (
                    <select aria-label={say("Move {name} to another team", { name: nameOf(p.id, p.name) })} value={t}
                            onChange={(e) => onMove(p.id, Number(e.target.value))}>
                      {Array.from({ length: teamCount }, (_, k) => k + 1).map((o) => (
                        <option key={o} value={o}>{o === t ? say("Move to…") : names[o - 1] ?? say("Team {o}", { o })}</option>
                      ))}
                    </select>
                  )}
                  <button type="button" className="gl-quiet" aria-label={say("Remove {name}", { name: nameOf(p.id, p.name) })} onClick={() => onKick(p)}>×</button>
                </li>
              ))}
              {here.length === 0 && <li className="gl-sub">{say("Nobody yet")}</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Intro({ intro, serverNow, grade, onAsk }: {
  intro: { index: number; total: number; startsAt: number | null; clip?: StoredVideo | null };
  serverNow: () => number; grade: number | null; onAsk: () => void;
}) {
  const say = useSay();
  const left = useCountdown(intro.startsAt ?? 0, serverNow);
  if (intro.clip) {
    // Gap 10: the clip to watch before this question holds the pause; the teacher presses play, then Ask the question.
    return (
      <div className="gl-intro gl-in gl-intro-clip">
        <h2>{say("Question {index} of {total}", { index: intro.index + 1, total: intro.total })}</h2>
        <div className="slide-video">
          <iframe src={embedUrl(intro.clip)} title={say("Video for question {index}", { index: (intro.index + 1) })} loading="lazy" allowFullScreen
                  allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation" />
        </div>
        <button type="button" className="btn btn-primary" onClick={onAsk}>{say("Ask the question")}</button>
      </div>
    );
  }
  return (
    <div className="gl-intro gl-in">
      <h2>{say("Question {index} of {total}", { index: intro.index + 1, total: intro.total })}</h2>
      <div className="n" aria-live="polite">{left || "…"}</div>
      <p style={{ margin: 0 }}>{say("Get ready")}</p>
      <Buddy grade={grade} className="gl-buddy-side" />
    </div>
  );
}
