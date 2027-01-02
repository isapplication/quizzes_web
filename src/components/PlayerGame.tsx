"use client";

import { QuizStars, SkillMarks } from "@/components/skill/SkillMarks";
import { BoardPad } from "@/components/BoardPad";
import { SharedBoard } from "@/components/SharedBoard";
import type { Stroke } from "@/lib/board";
import { QuestionSound } from "@/components/AudioField";
import { PowerUpBar } from "@/components/live/PowerUpBar";
import { resultText as powerUpResult } from "@/lib/powerUps";
import { heldTexts, withHeld } from "@/lib/relay";
import type { QuestionAudio } from "@/lib/media";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameTile, GameTimer, JumpToSlideButton, ordinal, TeamBadge, useCountdown } from "./Stage";
import { AnswerShape, shapeNumber } from "./AnswerShape";
import { useNumberKeys } from "@/lib/numberKeys";
import { MathText } from "./MathText";
import { OrderList } from "./ActivityRound";
import { BlanksForm, type BlanksShown, CategoriseForm, type CategoriseShown, FreeTextForm, IdeasForm, MultiSelectForm, ScaleForm, type ScaleShown, type SliderShown,
  SliderForm, TypeAnswerForm, VotesForm } from "./AnswerInputs";
import { type AnswerKey, formatNumber, keyText, outcomeOf, type Pick, pickOf } from "@/lib/questionTypes";
import { GameLook } from "@/components/live/GameLook";
import { PinForm, QuestionImageView } from "@/components/ImageQuestion";
import { DiagramForm, type DiagramShown } from "@/components/LabelDiagram";
import { DragWordsForm, type DragWordsShown } from "@/components/DragWords";
import { HotTextForm } from "@/components/HotText";
import { Buddy, Confetti } from "@/components/live/LookArt";
import { LastSecondsTicks, PlayerBadge, SoundToggle, TalkCountdown } from "@/components/live/GameBits";
import { PlayerQuestions, type QaAck } from "@/components/live/ClassQuestions";
import { type PlayerQa, playerQaOf } from "@/lib/classQuestions";
import { lookBand, lookWords } from "@/lib/gameLook";
import { gameBackground, useGameSkin } from "@/lib/gameSkin";
import { type GameSoundName, useGameSound } from "@/lib/gameSound";
import { connectLive, LiveConnection, LiveMessage, LiveStatus } from "@/lib/live";
import { OwnerBrandMark, useOwnerBrand } from "@/components/OwnerBrand";
import { Picture } from "@/components/Picture";
import { PassageView, ReactionButtons } from "@/components/live/SlideExtras";
import { QuestionSolid } from "@/components/live/Solid";
import { type ShownPicture } from "@/lib/media";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ReaderSettings } from "@/components/ReaderSettings";
import { CalculatorButton } from "@/components/Calculator";
import { questionSpeech, ReadAloudButton, useAutoRead } from "@/lib/readAloud";
import type { ShownBrand } from "@/lib/me";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { GamePrize } from "@/components/Prizes";
import { isCharacter } from "@/lib/characters";
import { type Key, translate } from "@/lib/i18n";
import { Skyline } from "@/components/live/Skyline";
import { HowSureMountain, HowSureVote } from "@/components/live/HowSure";
import { type Level, moveText, parseClimb, parseVote, type PlayerVote } from "@/lib/howSure";
import { badgeText, type BuildState, goalOutcome, parseBuild, progressText, teamAddedText } from "@/lib/build";
import WorldGame from "./WorldGame";
import { MonsterBrawl } from "@/components/live/MonsterBrawl";
import { LaserTag } from "@/components/live/LaserTag";
import { brawlOutcome, brawlPlayerText, type CombatState, parseCombat, tagPlayerText } from "@/lib/combat";
import { TakePick } from "@/components/live/TakePick";
import {
  afterPick, givenLine, holdingText, type LastPick, openedItself, parsePickAck, parsePlayerTake, type PickAck,
  type PlayerTake, shieldText, takeLobbyLine,
} from "@/lib/take";
import { HuntPick, type HuntSent } from "@/components/live/HuntPick";
import { forgetGame, markFinished, resumeAfterJoin } from "@/lib/playResume";
import { CrewHints, CrewPhone, type CrewVoteSent, ShareHint } from "@/components/live/CrewPhone";
import { StrikePick } from "@/components/live/StrikePick";
import {
  ackText, afterHuntPick, afterHuntReveal, finalRevealLine, type HuntAck, huntFor, huntHoldingText, huntLobbyLine, type HuntReveal,
  isHuntKind, parseHuntAck, parsePlayerHunt, parseReveal, pickRefused, type PlayerHunt, YOU_ARE,
} from "@/lib/hunt";
import {
  addHint, afterCrewReveal, afterHintAck, afterVoteAck, type CrewHint, crewFor, crewHoldingText, crewLobbyLine, type CrewReveal,
  finalRevealLine as crewFinalLine, hintRefused, hintsFor, parseCrewHint, parseCrewHints, parseCrewReveal, parseHintAck,
  parsePlayerCrew, parseVoteAck, type PlayerCrew, setHintsFor, voteRefused, YOU_ARE as CREW_YOU_ARE,
} from "@/lib/crew";
import {
  afterStrikePick, parsePlayerStrike, parseStrikeAck, type PlayerStrike, type StrikeAck, strikeGave,
} from "@/lib/strike";
import { hasLongWord } from "@/lib/longWords";
import { parseRacePhone, type RacePhone } from "@/lib/raceFinish";
import { OwnResultCard, OwnRoundBar, OwnWait } from "@/components/live/OwnPace";
import { PictureAward, PicturePhoneBar, PictureVotePhone } from "@/components/live/PictureReveal";
import { JourneyBeatBar, JourneyFinal, JourneyPush, JourneyStep, JourneyStop, JourneyThrough } from "@/components/live/JourneyPhone";
import { CubeFinal, CubePhoneBar } from "@/components/live/CubeLines";
import { TowerFinal, TowerPhoneBar } from "@/components/live/TowerTeams";
import { MapFinal, MapPhoneBar } from "@/components/live/MapTeams";
import { cubeAfter, type CubePhone, parseCubeEnding, parseCubeMine } from "@/lib/cubeLines";
import { parseTowerEnding, parseTowerMine, towerAfter, type TowerPhone } from "@/lib/towerTeams";
import { mapAfter, type MapPhone, parseMapEnding, parseMapMine } from "@/lib/mapTeams";
import { answerWords, escapeAfter, type EscapePhone, parseEnding, parseMine, stageOf } from "@/lib/classEscape";
import { paintNoteText, parseAward, parseReveal as parsePictureReveal, phoneAfter, type PicturePhone } from "@/lib/pictureReveal";
import { type OwnProgress, type OwnResult, parseOwnProgress, parseOwnResult } from "@/lib/ownPace";
import { RacePhoneCard } from "@/components/live/RaceResults";
import { type Say, useSay } from "@/lib/say";
import { SkillRoundLazy } from "@/components/skill/SkillRoundLazy";
import { FULL_MARKS, type RoundSoFar, type SkillChecked, type SkillGameShown } from "@/lib/skillGames/round";

/** Longer than a slow school network takes; after it the learner may press Check again. */
const CHECK_WAIT_MS = 10_000;

interface Question {
  index: number;
  total: number;
  text: string;
  visual?: string | null;
  choices: string[];
  openedAt: number;
  closesAt: number;
  /** How sure are we?: this question moves a team, so the phone shows the team vote and how sure it is. */
  howSure?: boolean;
  /** Own-pace round: which showing this is (1, or a return), when it is shown, and this student's own end of the round. */
  attempt?: number;
  back?: boolean;
  showAt?: number;
  startsAt?: number;
  endsAt?: number;
  progress?: unknown;
  /** False in an accuracy game: there is no countdown. */
  timed?: boolean;
  /** Wave 1b: the question's type and how it is answered; missing from an older game server (a quiz question). */
  qtype?: string;
  pick?: Pick;
  /** SLIDER: the scale, without the answer. */
  slider?: SliderShown;
  /** CATEGORISE: categories and shuffled items, without the correct assignments. */
  categorise?: CategoriseShown;
  /** FILL_BLANKS: how many gaps, and the longest answer per gap. */
  blanks?: BlanksShown;
  /** LABEL_DIAGRAM (gap 7): the numbered spots and the labels in the game's shuffle, never which goes where. */
  diagram?: DiagramShown;
  /** DRAG_WORDS (gap 8): how many gaps and the list of words, never which goes where. */
  dragWords?: DragWordsShown;
  /** SLIDE: its title (the text is the body). */
  title?: string;
  /** Confidence (Wave 2c): the boosts this question takes, as the server lists them; missing when it takes none. */
  boosts?: number[];
  /** Team talk (Wave 2d): answers open (and the timer starts) at this server time. */
  talkEndsAt?: number;
  /** SKILL_GAME: the game and its level without the secret; round: this player's own checks so far. */
  game?: SkillGameShown;
  round?: RoundSoFar;
  /** SCALE (Wave 2e): its ends and labels. */
  scale?: ScaleShown;
  /** WORD_CLOUD, OPEN_ENDED: the longest answer in characters. */
  maxLength?: number;
  /** Wave 2f: the question's picture (pin questions draw on it) and each answer's picture (null where an answer has none). */
  image?: ShownPicture;
  /** Gap 5: the question's sound clip; the student presses play (handy with headphones). */
  audio?: QuestionAudio | null;
  /** Gap 11: a passage of text beside the question (any type). */
  passage?: { title?: string; text: string } | null;
  /** Turn and find: the 3D object beside the question, never which answer is right (lib/solids.ts). */
  solid?: unknown;
  choiceImages?: (ShownPicture | null)[];
  /** Wave 2h: whether the picture uncovers in steps (quiz, type answer). */
  reveal?: boolean;
  /** Wave 2i: a brainstorm's limits. */
  brainstorm?: { maxIdeas: number; maxLength: number; maxVotes: number };
  /** Wave 1 F4a: Thinking time's reading time in ms (0 with classic speed or no timer): full points within it. */
  readingMs?: number;
  /** Wave 1 F4b, this player only: the wrong answer their teacher's "fewer choices" takes away. */
  hide?: number;
  /** Gap 44, this player only (Team relay): the options this player holds; the others are held by teammates. */
  hold?: number[];
  /** Part run P9, this player only (Team relay): the words of the options they hold; the shared message has none. */
  heldTexts?: Record<number, string>;
  /** Gap 6: the power-ups this question takes (a game with power-ups only). */
  powerUps?: string[];
  /** Gap 6, this player only: the wrong answer their Cross out crossed out. */
  crossOut?: number;
}

/** What reading the question aloud says: its text and the answers this player sees. */
function speechOf(q: Question): string {
  const keep = (_: unknown, i: number) => i !== q.hide && i !== q.crossOut;
  return questionSpeech(q.text, withHeld(q.choices, q.heldTexts).filter(keep), q.choiceImages?.filter(keep));
}

/** What a quiet adjustment (wave 1, F4b) changes on this player's question: their own close time and a hidden answer. */
function adjustedPatch(m: Record<string, unknown>): Partial<Question> {
  return {
    ...(m.closesAt != null ? { closesAt: Number(m.closesAt) } : {}),
    ...(typeof m.hide === "number" ? { hide: m.hide } : {}),
    ...(Array.isArray(m.hold) ? { hold: m.hold.filter((n): n is number => typeof n === "number") } : {}),
    ...(heldTexts(m.choiceTexts) ? { heldTexts: heldTexts(m.choiceTexts) ?? undefined } : {}),
  };
}

/** A brainstorm's votes round, as the server sends it to this player (their own ideas marked). */
interface VoteRound {
  index: number;
  ideas: { id: string; text: string; mine: boolean }[];
  maxVotes: number;
  closesAt: number;
  voted?: boolean;
}

/** How this question is answered, read from {@code pick}, else from its type. */
const pickFor = (q: Question): Pick => q.pick ?? pickOf(q.qtype);

interface Result {
  index: number;
  /** Fair game (wave 1, F11): answered sooner than anyone could read the question, so it scored nothing. */
  tooFast?: boolean;
  answered: boolean;
  correct: boolean;
  points: number;
  streakBonus: number;
  streak: number;
  score: number;
  rank: number;
  players: number;
  /** Team games: the player's team, its name, its place and its average score. */
  team?: number;
  teamName?: string;
  teamRank?: number;
  teamScore?: number;
  teams?: number;
  /** Wave 1b: the judged share from 0 to 1 (partial points), and false for a poll, which is never right or wrong. */
  fraction?: number;
  counted?: boolean;
  /** Wave 2c: the Confidence boost won (positive) or lost (negative); false for a Lecture, which has no ranks. */
  boost?: number;
  ranked?: boolean;
  /** Wave 1 F4c: false when this player's place isn't shown (3-5: only the top few see theirs). */
  rankShown?: boolean;
  /** Build Together: the class's buildings after this question (absent when the teacher keeps correctness back). */
  build?: unknown;
  /** How sure are we?: the mountain and each team's call after this question. */
  climb?: unknown;
  /** A Combat game: the monster's energy or the team targets after this question (C2). No player is named in it. */
  combat?: unknown;
  /** A collect-and-take game: what this player holds, and a pick if they were fully right (C3). Never on a plain device. */
  take?: unknown;
  /** Fossil Hunt: this player's dinosaur name, card, holding and a pick if they were fully right (C4). Never on a plain device. */
  hunt?: unknown;
  /** Trust No One: this player's alias, card, crew, trust and vote (C6). Never on a plain device. */
  crew?: unknown;
}

/** The key of the question that just closed (Wave 1b "closed" message). */
interface ClosedKey {
  index: number;
  qtype: string;
  correctIndexes: number[];
  key: AnswerKey;
  /** Wave 3: the worked solution, sent only once the question has closed; null when there is none. */
  solution: string | null;
}

/** A place in the order: "2nd" in English, the number alone elsewhere. */
const placeIn = (n: number, say: Say) => (say.tag ? String(n) : ordinal(n));

/** What this player sent, shown while they wait: a shape for a single choice, otherwise words. */
interface Sent {
  shape: number | null;
  text: string;
}

interface Final {
  rank: number;
  players: number;
  score: number;
  correct: number;
  questions: number;
  top: { rank: number; name: string; score: number }[];
  /** A quiz with skill games: the share of the whole quiz, for its stars. */
  percent?: number;
  team?: number;
  teamName?: string;
  teamRank?: number;
  teams?: number;
  /** False for a Lecture: no ranks and no points. */
  ranked?: boolean;
  /** Picture reveal: the picture the class painted, and this student's own award. Neither has a place in it. */
  reveal?: unknown;
  award?: unknown;
  /** Class escape: how the class's journey ended, and this student's own part in it. */
  escape?: unknown;
  escapeMine?: unknown;
  /** Map teams: the finished board with the teams' figures, and this student's own part in it. */
  map?: unknown;
  mapMine?: unknown;
  /** Cube Lines: the ending every screen gets, and this student's own part. */
  cube?: unknown;
  cubeMine?: unknown;
  /** Tower teams: the same two. */
  tower?: unknown;
  towerMine?: unknown;
  /** Wave 1 F4c: false when this player's place isn't shown. */
  rankShown?: boolean;
  /** Build Together: the finished skyline, the class outcome and each team's badge. */
  build?: unknown;
  /** How sure are we?: where each team finished on the mountain. */
  climb?: unknown;
  /** Own-pace round: how far this student got and how many they got right the first time. */
  own?: unknown;
  /** A Combat game: how the class or the teams finished (C2). */
  combat?: unknown;
  /** A collect-and-take game: what this player finished holding (C3). */
  take?: unknown;
  /** Fossil Hunt: what this player finished holding, with the last round's reveal when the game ended inside one (C4). */
  hunt?: unknown;
  /** Trust No One: what this player finished holding, with the last round's reveal when the game ended inside one (C6). */
  crew?: unknown;
  /** Race finish: this player's boats, right answers and (where places are shown) place. */
  race?: unknown;
}

type View = "connecting" | "lobby" | "held" | "intro" | "question" | "slide" | "answered" | "result" | "final" | "out" | "world" | "race" | "own" | "picture" | "escape";

/**
 * Own-pace round: what this phone is on between its questions. The question itself is shown by the ordinary question view,
 * so every kind of answer works as it does in any game; {@code pending} is the next question, waiting for its pause to end.
 */
interface OwnPhone {
  screen: "countdown" | "checking" | "result" | "timeUp" | "done" | "gap";
  startsAt: number;
  endsAt: number;
  progress: OwnProgress | null;
  result: OwnResult | null;
  pending: Question | null;
  closing: boolean;
}

/** Where a team payoff's bar stands in this student's round: beside a question or its result, or after the last one. */
function payoffStage(view: string, screen: OwnPhone["screen"]): "question" | "result" | "done" | "closed" {
  if (view === "question") return "question";
  return screen === "done" ? "done" : screen === "timeUp" ? "closed" : screen === "result" ? "result" : "question";
}

/**
 * A student's device in a live game. The question and options come from the server without the key;
 * after the question closes the server says whether the answer was right and how many points it earned.
 */
export function PlayerGame({ url, pin, ticket, name, quizTitle, brand, lookGrade = null, compact = false, backUrl = null,
                            character = null, onRejected, prizeGameId = null, t = (key, vars) => translate("en", key, vars) }: {
  url: string;
  pin: string;
  ticket: string;
  name: string;
  quizTitle?: string;
  /** The hosting school's look (or IS Quiz's): a game follows whoever hosts it. */
  brand?: ShownBrand | null;
  /** The grade (0 to 12) whose game look this game uses; null shows the default look. */
  lookGrade?: number | null;
  compact?: boolean;
  /** For a student who came from their school's own system: their dashboard there, offered when the game ends. */
  backUrl?: string | null;
  /** The player's built-in character (0 to 23) from the join page; the game server confirms it. Null for none. */
  character?: number | null;
  /** A signed-in player's game: when it ends, their own screen asks the Quiz API for a prize from it. Null for a guest. */
  prizeGameId?: string | null;
  /** Called when the game server refuses this seat (the game ended or expired): the page can offer the join page again. */
  onRejected?: (message: string) => void;
  /**
   * Part run P23 phase 3: the student's own language for this screen's shared chrome (header, lobby). Defaults to
   * English; question text, the teacher's words and most question-type screens stay as written (later phases).
   */
  t?: (key: Key, vars?: Record<string, string>) => string;
}) {
  const say = useSay();
  useOwnerBrand(brand);
  const rejected = useRef(onRejected);
  rejected.current = onRejected;
  const [myCharacter, setMyCharacter] = useState<number | null>(isCharacter(character) ? character : null);
  // Part run P15: the earned item the game server read from the ticket; drawn with the character.
  const [myItem, setMyItem] = useState<string | null>(null);
  // The game server may add a number to a guest's nickname to keep names different ("Sam 2").
  const [shownName, setShownName] = useState(name);
  const [view, setView] = useState<View>("connecting");
  // The game has started (a refreshed or late-joining phone): the lobby's "game starts soon" text is for before that.
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [message, setMessage] = useState<string | null>(null);
  // Class questions (gap run row 9): the lists this player sees, and the answer to their last question or vote.
  const [qa, setQa] = useState<PlayerQa | null>(null);
  const [qaAck, setQaAck] = useState<QaAck | null>(null);
  const [title, setTitle] = useState(quizTitle ?? "");
  const [score, setScore] = useState(0);
  const [team, setTeam] = useState(0);
  const [howSureGame, setHowSureGame] = useState(false);
  const [teamName, setTeamName] = useState<string | null>(null);
  // Team talk: true until answers open on this question (the server refuses answers before then anyway).
  const [talking, setTalking] = useState(false);
  const [intro, setIntro] = useState<{ index: number; total: number; startsAt: number | null; clip: boolean } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [own, setOwn] = useState<OwnPhone | null>(null);
  /** Picture reveal: this phone's vote, canvas and brushes; null in a game without one. */
  const [picture, setPicture] = useState<PicturePhone | null>(null);
  /** Map teams: the board, this student's tiles and the last thing they planted; null in a game without it. */
  const [land, setLand] = useState<MapPhone | null>(null);
  /** Cube Lines: the cube, this student's beads and the last one they dropped; null in a game without it. */
  const [cube, setCube] = useState<CubePhone | null>(null);
  /** Tower teams: the towers, this student's blocks and the last one they placed; null in a game without it. */
  const [tower, setTower] = useState<TowerPhone | null>(null);
  // Class escape (the other payoff): the journey line and the class's shared questions. The ref is what a message handler
  // reads: messages that arrive together must each see what the one before it did.
  const [escape, setEscape] = useState<EscapePhone | null>(null);
  const escapeNow = useRef<EscapePhone | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [final, setFinal] = useState<Final | null>(null);
  // Race finish: this player's boats while the race runs, and the same with the place (where shown) at the end.
  const [race, setRace] = useState<RacePhone | null>(null);
  // A Combat game (C2): the monster or the team targets, as the game server last sent them. `plain` is this one device:
  // the student has no consent, so their phone plays the ordinary quiz and nobody else is told.
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [plain, setPlain] = useState(false);
  // A collect-and-take game (C3): what this player holds, as the game server last said. The pick they pressed and are
  // waiting to hear about; the server's answer to it; and a pick they left, which opened itself when the class moved on.
  const [take, setTake] = useState<PlayerTake | null>(null);
  const [pickSent, setPickSent] = useState<{ index: number; choice: number } | null>(null);
  const [pickAck, setPickAck] = useState<PickAck | null>(null);
  const [selfOpened, setSelfOpened] = useState<LastPick | null>(null);
  // The pick last offered to this device and the one last pressed on it, for the message handler.
  const pickOffered = useRef<number | null>(null);
  const pickPressed = useRef<number | null>(null);
  // Fossil Hunt (C4): this player's own dinosaur name, card and holding, as the game server last said. The pick they
  // pressed and are waiting to hear about; the server's answer to it (or to one that opened itself); whether the list
  // of dinosaurs is open; and the round's reveal, which says how this player's own guess came out and nobody else's.
  const [hunt, setHunt] = useState<PlayerHunt | null>(null);
  const [huntSent, setHuntSent] = useState<(HuntSent & { index: number }) | null>(null);
  const [huntAck, setHuntAck] = useState<HuntAck | null>(null);
  const [huntGuessing, setHuntGuessing] = useState(false);
  const [huntReveal, setHuntReveal] = useState<HuntReveal | null>(null);
  // Whether this device is in a Fossil Hunt, for the message handler: a refused pick has no kind to tell the games apart.
  const hunting = useRef(false);
  // Trust No One (C6): this player's own alias, card, crew and trust, as the game server last said; the hints their crew
  // shared (every question's, shown by index); the hint and the vote they pressed and are waiting to hear about; the
  // option their own hint sent on the open question; and the round's reveal, which says how this player's own vote came
  // out and nobody else's.
  const [crew, setCrew] = useState<PlayerCrew | null>(null);
  const [crewHints, setCrewHints] = useState<CrewHint[]>([]);
  const [crewVoteSent, setCrewVoteSent] = useState<CrewVoteSent | null>(null);
  const [hintPending, setHintPending] = useState<number | null>(null);
  const [hintSentOption, setHintSentOption] = useState<{ index: number; option: number } | null>(null);
  const [crewReveal, setCrewReveal] = useState<CrewReveal | null>(null);
  // Strike and Shield (C5): this player's own team, its wall and every team's wall, as the game server last said. The
  // pick they pressed and are waiting to hear about, and the server's answer to it (or to one that opened itself).
  const [strike, setStrike] = useState<PlayerStrike | null>(null);
  const [strikeSent, setStrikeSent] = useState<{ index: number; choice: number } | null>(null);
  const [strikeAck, setStrikeAck] = useState<StrikeAck | null>(null);
  // Whether this device is in a Strike and Shield, for the message handler, as `hunting` is for Fossil Hunt.
  const striking = useRef(false);
  // The right answer of the question that just closed, so a wrong answer can show it.
  const [closedKey, setClosedKey] = useState<ClosedKey | null>(null);
  // Confidence: the answer is in and the boost not chosen yet (null: no choice to make); the boost once chosen.
  const [boostPending, setBoostPending] = useState(false);
  // How sure are we?: this team's vote on the open question, and the mountain as it last stood.
  const [teamVote, setTeamVote] = useState<PlayerVote | null>(null);
  // The host switched Confidence on: said in the lobby, so the bet after an answer is no surprise (Part item G4).
  const [confidenceOn, setConfidenceOn] = useState(false);
  const [boost, setBoost] = useState<number | null>(null);
  // Power-ups (gap 6): on in this game, the ones used so far, and the one used on the question on screen.
  const [powerUpsOn, setPowerUpsOn] = useState(false);
  const [powerUpsUsed, setPowerUpsUsed] = useState<string[]>([]);
  const [powerUpHere, setPowerUpHere] = useState<string | null>(null);
  const [worldMapIndex, setWorldMapIndex] = useState<number | null>(null);
  const [worldPositions, setWorldPositions] = useState<Record<string, [number, number]>>({});
  const [worldOpenDoors, setWorldOpenDoors] = useState<string[]>([]);
  const [worldEnded, setWorldEnded] = useState<{ winnerId: string; winnerName: string } | null>(null);
  const myUserId = useRef<string | null>(null);
  // A Lecture has no points or ranks.
  const [ranked, setRanked] = useState(true);
  // K-2 (wave 1, F4c): stars instead of points.
  const [stars, setStars] = useState(false);
  // Free text the server refused (a rude word, too long): its reason and what was sent, to change and send again.
  const [refused, setRefused] = useState<{ message: string; text: string } | null>(null);
  const [votes, setVotes] = useState<VoteRound | null>(null);
  // The reaction this player chose on the slide on screen (part 2g): one each, a new one replaces it.
  const [reaction, setReaction] = useState<number | null>(null);
  // Part run P25: the one shared board, open or not, independent of the question/lobby/results view underneath.
  const [sharedBoard, setSharedBoard] = useState<Stroke[] | null>(null);
  // The question on screen, for the message handler (a slide's closing sends no result to show).
  const shownQuestion = useRef<Question | null>(null);
  // Quiet adjustments (wave 1, F4b), from this player's own ticket: only this device knows.
  const [readAloudOn, setReadAloudOn] = useState(false);
  const [hideTimer, setHideTimer] = useState(false);
  // An "adjusted" message that came before its question.
  const pendingAdjust = useRef<Record<string, unknown> | null>(null);
  // The text of the last free-text answer sent, for the message handler.
  const sentText = useRef("");
  const band = lookBand(lookGrade);
  const skin = useGameSkin(pin);
  const words = lookWords(band, say);
  const { sound: playSound, buzz, muted, toggle } = useGameSound(band);
  // The class simulator shows many players on one screen: they stay silent.
  const sound = useCallback((name: GameSoundName) => { if (!compact) playSound(name); }, [compact, playSound]);
  const live = useRef<LiveConnection | null>(null);
  // A skill game's check that waits for the server's word.
  const checkWaiting = useRef<{ index: number; attempt: number; take: (checked: SkillChecked) => void; refuse: (why: Error) => void } | null>(null);
  const isSolving = useRef(false);
  const [isCelebrating, setCelebrating] = useState(false);
  const resultInWaiting = useRef<Parameters<typeof onMessage>[0] | null>(null);
  const serverNow = useCallback(() => live.current?.serverNow() ?? Date.now(), []);

  // Read aloud (F4b): each question is read as it opens on this device, without the answer "fewer choices" takes away.
  const spoken = question ? speechOf(question) : null;
  useAutoRead(readAloudOn && !compact && view === "question", spoken);

  // An accepted power-up (gap 6): marks it used and applies what it changes on this phone.
  const powerUpTook = useCallback((m: Record<string, unknown>) => {
    const name = String(m.powerUp ?? "");
    setPowerUpHere(name);
    setPowerUpsUsed((used) => (used.includes(name) ? used : [...used, name]));
    const patch: Partial<Question> = {
      ...(typeof m.crossOut === "number" && m.crossOut >= 0 ? { crossOut: m.crossOut } : {}),
      ...(m.closesAt != null ? { closesAt: Number(m.closesAt) } : {}),
    };
    if (shownQuestion.current) shownQuestion.current = { ...shownQuestion.current, ...patch };
    setQuestion((q) => (q ? { ...q, ...patch } : q));
  }, []);

  /** The solved game is this player's answer; the class's result comes when the question closes. */
  const answeredByGame = useCallback(({ marks }: SkillChecked) => {
    setSent({ shape: null, text: marks == null ? say("Done") : say("Solved: {n} of {total} marks", { n: marks, total: FULL_MARKS }) });
    setView("answered");
  }, [say]);

  const onMessage = useCallback((m: LiveMessage) => {
    // Picture reveal: every message that is the picture's is folded into this phone's picture state (lib/pictureReveal.ts).
    setPicture((p) => phoneAfter(p, m as Record<string, unknown>));
    if (m.type === "pictureVote") setView("picture");
    // Map teams: the same for the board and this student's tiles (lib/mapTeams.ts).
    setLand((l) => mapAfter(l, m as Record<string, unknown>));
    if (m.type === "mapPlanted" && m.ok === true) sound("tap");
    // Cube Lines: the same for the cube and this student's beads (lib/cubeLines.ts).
    setCube((c) => cubeAfter(c, m as Record<string, unknown>));
    if (m.type === "cubeDropped" && m.ok === true) sound(Array.isArray(m.lines) && m.lines.length > 0 ? "line" : "bead");
    // Tower teams: the same for the towers and this student's blocks (lib/towerTeams.ts).
    setTower((t) => towerAfter(t, m as Record<string, unknown>));
    if (m.type === "towerPlaced" && m.ok === true) sound(m.finishedFloor === true ? "build" : "block");
    // Class escape: the same for the journey and its shared questions (lib/classEscape.ts).
    const atEscape = escapeAfter(escapeNow.current, m as Record<string, unknown>);
    if (atEscape !== escapeNow.current) {
      escapeNow.current = atEscape;
      setEscape(atEscape);
    }
    // The class has stopped at an oasis: this student's own question is kept by the game server, so nothing of theirs opens here.
    const stopIn = () => {
      setOwn((o) => (o ? { ...o, pending: null, screen: "gap" } : o));
      setMessage(null);
      setSent(null);
      setRefused(null);
      if (stageOf(escapeNow.current) === "OPEN" && escapeNow.current?.beat) {
        const q = escapeNow.current.beat.question as unknown as Question;
        setQuestion(q);
        setTalking(false);
        setView("question");
      } else setView("escape");
      shownQuestion.current = null;
    };
    if (m.type === "question") setTeamVote(null);
    if (m.type === "howSure") {
      const v = parseVote(m);
      if (v && Number(m.index) === shownQuestion.current?.index) setTeamVote(v);
    }
    if (m.type === "extended") {
      const closesAt = Number(m.closesAt);
      setQuestion((q) => (q && Number.isFinite(closesAt) ? { ...q, closesAt } : q));
      if (shownQuestion.current && Number.isFinite(closesAt)) shownQuestion.current = { ...shownQuestion.current, closesAt };
      setTeamVote((v) => (v ? { ...v, extended: true, closesAt } : v));
    }
    if (m.type === "sureAck" && m.accepted === false && m.message) setMessage(String(m.message));
    // A question opens: a slide shows "Look at the screen"; everything else is answered.
    const opened = (shown: Question) => {
      const early = pendingAdjust.current;
      pendingAdjust.current = null;
      const q = early && Number(early.index) === shown.index ? { ...shown, ...adjustedPatch(early) } : shown;
      setQuestion(q);
      shownQuestion.current = q;
      setSent(null);
      setBoostPending(false);
      setBoost(null);
      setPowerUpHere(null);
      setRefused(null);
      setVotes(null);
      setTalking(!!q.talkEndsAt && q.talkEndsAt > (live.current?.serverNow() ?? Date.now()));
      setReaction(null);
      setView(pickFor(q) === "none" ? "slide" : "question");
    };
    // A collect-and-take game (C3): this player's own `take` field. A pick that was offered here and never pressed has
    // opened itself by the time the next message says what it gave (C3.4), so the device says so, once.
    const tookIn = (raw: unknown, movedOn: boolean) => {
      const t = parsePlayerTake(raw);
      setTake(t);
      if (movedOn) {
        const left = t?.last && pickOffered.current === t.last.index && pickPressed.current !== t.last.index ? t.last : null;
        setSelfOpened(left);
        setPickSent(null);
        setPickAck(null);
      }
      pickOffered.current = t?.pick ?? null;
    };
    // Strike and Shield (C5): this player's own `strike` field, which carries every team's wall and this player's
    // own pick. A new one starts the pick afresh from what the server says.
    const strikeIn = (raw: unknown) => {
      const st = parsePlayerStrike(raw);
      striking.current = st !== null;
      setStrike(st);
      setStrikeSent(null);
    };
    // Fossil Hunt (C4): this player's own `hunt` field. A new one starts the pick afresh from what the server says.
    const huntIn = (raw: unknown) => {
      const h = parsePlayerHunt(raw);
      hunting.current = h !== null;
      setHunt(h);
      setHuntSent(null);
      setHuntGuessing(false);
    };
    // Trust No One (C6): this player's own `crew` field. What it says replaces what was held, as the game server keeps it.
    const crewIn = (raw: unknown) => {
      const c = parsePlayerCrew(raw);
      setCrew(c);
      setCrewHints(c ? c.hints : []);
      setCrewVoteSent(null);
      setHintPending(null);
      setHintSentOption(c?.hint && c.hint.sent !== null ? { index: c.hint.index, option: c.hint.sent } : null);
      setCrewReveal(c ? c.reveal : null);
    };
    // Own-pace round: a question for this student only, shown once its pause is over (the effect below opens it).
    const ownQuestion = (raw: Record<string, unknown>): Question => ({
      ...(raw as unknown as Question), openedAt: Number(raw.showAt ?? 0), closesAt: Number(raw.endsAt ?? 0), timed: false,
    });
    const ownIn = (o: Record<string, unknown>) => {
      const state = String(o.state ?? "");
      const progress = parseOwnProgress(o.progress);
      const base = { startsAt: Number(o.startsAt ?? 0), endsAt: Number(o.endsAt ?? 0), progress, result: null, pending: null, closing: false };
      if (state === "question" && o.question && typeof o.question === "object") {
        const q = ownQuestion(o.question as Record<string, unknown>);
        setOwn({ ...base, screen: "gap", pending: q, endsAt: q.endsAt ?? base.endsAt, startsAt: Number(q.startsAt ?? 0) });
      } else {
        setOwn({ ...base, screen: state === "done" ? "done" : state === "timeUp" ? "timeUp" : "countdown" });
      }
      setView("own");
    };
    switch (m.type) {
      case "ownStart":
        setOwn({ screen: "countdown", startsAt: Number(m.startsAt ?? 0), endsAt: Number(m.endsAt ?? 0), progress: null, result: null, pending: null, closing: false });
        setRunning(true);
        setView("own");
        break;
      case "ownQuestion": {
        const q = ownQuestion(m as Record<string, unknown>);
        setOwn((o) => ({ screen: "gap", startsAt: Number(q.startsAt ?? o?.startsAt ?? 0), endsAt: q.endsAt ?? o?.endsAt ?? 0,
          progress: parseOwnProgress(m.progress), result: o?.result ?? null, pending: q, closing: o?.closing ?? false }));
        break;
      }
      case "ownResult": {
        if (isSolving.current) {
          resultInWaiting.current = m;
          break;
        }
        const r = parseOwnResult(m as Record<string, unknown>);
        const next = m.next && typeof m.next === "object" ? ownQuestion(m.next as Record<string, unknown>) : null;
        setOwn((o) => ({ screen: "result", startsAt: o?.startsAt ?? 0,
          endsAt: next?.endsAt ?? o?.endsAt ?? 0, progress: r.progress, result: r, pending: next, closing: o?.closing ?? false }));
        if (r.progress) setScore(r.progress.points);
        sound(r.correct ? "correct" : "wrong");
        if (!compact) buzz(r.correct ? 60 : [40, 60, 40]);
        setMessage(null);
        setView("own");
        break;
      }
      case "ownClosing":
        setOwn((o) => (o ? { ...o, closing: true } : o));
        break;
      case "ownTimeUp":
        setOwn((o) => ({ screen: "timeUp", startsAt: o?.startsAt ?? 0, endsAt: o?.endsAt ?? 0, progress: parseOwnProgress(m.progress) ?? o?.progress ?? null,
          result: o?.result ?? null, pending: null, closing: true }));
        if (!stageOf(escapeNow.current)) setView("own");
        break;
      case "ownDone":
        setOwn((o) => (o ? { ...o, screen: "done", progress: parseOwnProgress(m.progress) ?? o.progress } : o));
        if (!stageOf(escapeNow.current)) setView("own");
        break;
      case "escapeHeld":
        sound("reveal");
        stopIn();
        break;
      case "escapeBeat":
      case "escapeBeatResult":
        if (!atEscape) break;
        if (m.type === "escapeBeatResult" && atEscape.result?.mine) {
          if (m.score !== undefined) setScore(Number(m.score));
          sound(atEscape.result.opens ? "correct" : "tap");
        }
        stopIn();
        break;
      case "escapeResume":
        // Everyone's own question comes back as it was, on a clock that stood still.
        if (m.own && typeof m.own === "object") ownIn(m.own as Record<string, unknown>);
        break;
      case "escapeAdded": {
        // During a shared question the clock is stopped and the new end comes with escapeResume.
        const until = typeof m.endsAt === "number" ? m.endsAt : null;
        if (until === null) break;
        setOwn((o) => (o ? { ...o, endsAt: until, closing: false, pending: o.pending ? { ...o.pending, endsAt: until } : null } : o));
        setQuestion((q) => (q && q.endsAt !== undefined ? { ...q, endsAt: until } : q));
        break;
      }
      case "ownRefused":
        // Class escape: the class had already stopped at an oasis. The phone shows that, and the question comes back by itself.
        if (stageOf(escapeNow.current)) break;
        // The answer was not taken (it did not fit, or the question had moved on): back to the question to try again.
        setMessage(String(m.message ?? ""));
        setOwn((o) => (o && o.screen === "checking" ? { ...o, screen: "gap" } : o));
        setView((v) => (v === "own" && shownQuestion.current ? "question" : v));
        setSent(null);
        break;
      case "joined": {
        const resume = resumeAfterJoin(m as Record<string, unknown>);
        setRunning(resume.running);
        if (m.name) setShownName(String(m.name));
        if (isCharacter(m.character)) setMyCharacter(m.character);
        setMyItem(typeof m.item === "string" ? m.item : null);
        setTitle(String(m.quizTitle ?? ""));
        setScore(Number(m.score ?? 0));
        setTeam(Number(m.team ?? 0));
        setTeamName((m.teamName as string) ?? null);
        setHowSureGame(m.mode === "HOW_SURE");
        setRanked(m.ranked !== false);
        setStars(m.stars === true);
        setConfidenceOn(m.confidence === true);
        setPowerUpsOn(m.powerUps === true);
        setPowerUpsUsed(Array.isArray(m.powerUpsUsed) ? (m.powerUpsUsed as string[]) : []);
        setReadAloudOn(m.readAloud === true);
        setCombat(parseCombat(m.combat));
        setPlain(m.plain === true);
        tookIn(m.take, false);
        // A rejoin starts the pick afresh from what the server says is waiting: nothing pressed, nothing answered.
        setPickSent(null);
        setPickAck(null);
        huntIn(m.hunt);
        crewIn(m.crew);
        strikeIn(m.strike);
        setStrikeAck(null);
        setHuntAck(null);
        setHuntReveal(null);
        setHideTimer(m.hideTimer === true);
        setReaction(typeof m.reaction === "number" ? m.reaction : null);
        if (m.own && typeof m.own === "object") {
          // Rejoined or joined late during an Own-pace round: this student's own question, wherever they are in it.
          ownIn(m.own as Record<string, unknown>);
        } else if (m.votes && !(m.votes as VoteRound).voted) {
          // Rejoined during a brainstorm's votes round.
          setQuestion(m.question as unknown as Question);
          shownQuestion.current = m.question as unknown as Question;
          setVotes(m.votes as unknown as VoteRound);
          setSent(null);
          setView("question");
        } else if (m.question && (!m.answered || (m.question as { howSure?: boolean }).howSure === true)) {
          opened(m.question as unknown as Question);
          // Rejoined in How sure are we?: the team's vote as it stands, and this player's own pick and level.
          if (m.howSure && typeof m.howSure === "object") setTeamVote(parseVote(m.howSure));
          // Rejoined after using a power-up on this question: it still holds (the crossed-out answer, the longer clock).
          if (m.powerUp) powerUpTook(m.powerUp as Record<string, unknown>);
        } else if (m.question && m.answered) {
          setQuestion(m.question as unknown as Question);
          shownQuestion.current = m.question as unknown as Question;
          setBoostPending(m.boostPending === true);
          setView("answered");
        } else if (m.worldState) {
          const ws = m.worldState as Record<string, unknown>;
          setWorldMapIndex(Number(ws.mapIndex ?? 1));
          setWorldPositions((ws.positions ?? {}) as Record<string, [number, number]>);
          setWorldOpenDoors(Array.isArray(ws.openDoors) ? (ws.openDoors as string[]) : []);
          setView("world");
        } else if (resume.view === "result") {
          // Between questions: the question just closed, its answer and this player's result, as the game server kept them.
          const cq = m.closedQuestion as unknown as Question;
          setQuestion(cq);
          shownQuestion.current = cq;
          onMessage(m.closed as LiveMessage);
          onMessage(m.result as LiveMessage);
        } else {
          setView(resume.view === "final" ? "final" : "lobby");
        }
        // A rejoin while the class is stopped at an oasis goes back to it: "Look up!", the shared question with this
        // student's own answer, or how it went. The game server holds their own question until it resumes.
        if (stageOf(escapeNow.current)) stopIn();
        // A rejoin while the class votes for its picture goes back to the vote, with this student's own pick.
        if ((m.picture as Record<string, unknown> | undefined)?.state === "vote" && resume.view !== "final") setView("picture");
        if (m.race) {
          // A rejoin while the boats race: look up, and the boats are counted.
          setRace(parseRacePhone(m.race));
          setView("race");
        }
        if (m.userId || m.playerId) myUserId.current = String(m.userId ?? m.playerId);
        break;
      }
      case "race":
        // Race finish: the game ends with a boat race on the class screen. The phone only counts its boats.
        setRace(parseRacePhone(m));
        setView("race");
        break;
      case "team":
        // The teacher moved this player to another team in the lobby.
        setTeam(Number(m.team ?? 0));
        setTeamName((m.teamName as string) ?? null);
        break;
      case "intro":
        setRunning(true);
        setIntro({ index: Number(m.index), total: Number(m.total),
          startsAt: m.startsAt != null ? Number(m.startsAt) : null, clip: m.clip === true });
        setResult(null);
        setView("intro");
        break;
      case "question":
        setRunning(true);
        if (m.take !== undefined) tookIn(m.take, true);
        if (m.hunt !== undefined) huntIn(m.hunt);
        if (m.strike !== undefined) {
          strikeIn(m.strike);
          setStrikeAck((a) => (a && a.auto ? a : null));
        }
        // The class moved on: the reveal and a pressed pick's answer leave the screen. A pick that opened itself stays
        // for one line above the question, so a slow student sees what it gave.
        setHuntReveal(null);
        setHuntSent(null);
        setHuntGuessing(false);
        setHuntAck((a) => (a && a.auto ? a : null));
        // Trust No One: the last round's reveal leaves with the class moving on; a new question has no hint sent yet.
        setCrewReveal(null);
        setHintPending(null);
        setCrewVoteSent(null);
        opened(m as unknown as Question);
        break;
      case "strike":
        // Strike and Shield (C5.3): the walls moved, now that every pick of the question was in. This device learns
        // what its own pick did and how every team's wall stands; no player is named in it.
        strikeIn(m.strike);
        break;
      case "hunt":
        // Fossil Hunt (C4.6): a round was dealt. This device learns its own dinosaur name and its own card, and
        // nobody else's.
        huntIn(m.hunt);
        break;
      case "reveal": {
        // Fossil Hunt (C4.6): the round's reveal. It names the Trickster's dinosaur, and says how this player's own
        // guess came out. A plain-look device is sent none, and would draw none (the `plain` guard below).
        const r = parseReveal(m);
        if (!r) break;
        setHuntReveal(r);
        setHunt((h) => (h ? afterHuntReveal(h, r) : h));
        setHuntSent(null);
        setHuntGuessing(false);
        break;
      }
      case "crew":
        // Trust No One (C6.6): a round was dealt. This device learns its own alias, its own card and its own crew's
        // aliases, and nobody else's.
        crewIn(m.crew);
        break;
      case "crewHint": {
        // A crewmate's hint, under their alias, on a question this player has not answered. Never a plain-look device's.
        const h = parseCrewHint(m as Record<string, unknown>);
        if (h) setCrewHints((all) => addHint(all, h));
        break;
      }
      case "crewHints": {
        // The question closed: the crew's whole list of hints, to every member.
        const l = parseCrewHints(m as Record<string, unknown>);
        if (l) setCrewHints((all) => setHintsFor(all, l.index, l.hints));
        break;
      }
      case "hintAck": {
        const a = parseHintAck(m as Record<string, unknown>);
        setHintPending(null);
        if (a.accepted && a.option !== null) {
          setHintSentOption({ index: a.index, option: a.option });
          setCrew((c) => (c ? afterHintAck(c, a) : c));
        } else {
          // Refused: the button comes back, and the server's reason is shown as it wrote it.
          setMessage(hintRefused(a));
        }
        break;
      }
      case "voteAck": {
        const a = parseVoteAck(m as Record<string, unknown>);
        setCrewVoteSent(null);
        if (a.accepted) setCrew((c) => (c ? afterVoteAck(c, a) : c));
        else setMessage(voteRefused(a));
        break;
      }
      case "crewReveal": {
        // The round's reveal: this crew's Decoy alias and how many votes found it, and how this player's own vote came
        // out. A plain-look device is sent none, and would draw none (the `plain` guard below).
        const r = parseCrewReveal(m);
        if (!r) break;
        setCrewReveal(r);
        setCrew((c) => (c ? afterCrewReveal(c, r) : c));
        setCrewVoteSent(null);
        break;
      }
      case "adjusted": {
        const at = Number(m.index);
        const patch = adjustedPatch(m as Record<string, unknown>);
        if (shownQuestion.current?.index === at) {
          shownQuestion.current = { ...shownQuestion.current, ...patch };
          setQuestion((q) => (q && q.index === at ? { ...q, ...patch } : q));
        } else {
          pendingAdjust.current = m as Record<string, unknown>;
        }
        break;
      }
      case "closed": {
        const ci = Number(m.correctIndex);
        // Part run P9, team relay: the closed question brings every option's words, which the phone did not have.
        if (Array.isArray(m.choices) && m.choices.every((c: unknown) => typeof c === "string")) {
          const words = m.choices as string[];
          const at = Number(m.index);
          setQuestion((q) => (q && q.index === at && q.choices.length === words.length ? { ...q, choices: words } : q));
        }
        setClosedKey({
          index: Number(m.index),
          qtype: String(m.qtype ?? "QUIZ"),
          correctIndexes: Array.isArray(m.correctIndexes) ? (m.correctIndexes as number[]) : ci >= 0 ? [ci] : [],
          key: (m.key as AnswerKey) ?? {},
          solution: typeof m.solution === "string" && m.solution.trim() ? m.solution : null,
        });
        break;
      }
      case "checkAck": {
        const waiting = checkWaiting.current;
        if (!waiting || waiting.index !== m.index || waiting.attempt !== m.attempt) {
          // The word came after this phone gave up waiting: the solved game is this player's answer all the same.
          const isLateSolve = m.solved === true && shownQuestion.current?.index === m.index && !isSolving.current;
          if (isLateSolve) answeredByGame(m as unknown as SkillChecked);
          break;
        }
        checkWaiting.current = null;
        if (m.accepted !== true) {
          waiting.refuse(new Error(String(m.message ?? "That check did not count. Try again.")));
          break;
        }
        // The celebration plays first: an Own-pace result that comes meanwhile waits for it.
        isSolving.current = m.solved === true;
        setCelebrating(isSolving.current);
        waiting.take(m as unknown as SkillChecked);
        break;
      }
      case "answerAck":
        if (m.accepted === false && m.rejected === true) {
          // Back to the question with the reason, so the player can change the answer (W10, W11).
          setRefused({ message: String(m.message ?? "Try a different answer."), text: sentText.current });
          setSent(null);
          setView("question");
          break;
        }
        if (m.accepted === false && m.message) setMessage(String(m.message));
        if (m.accepted === true) setBoostPending(m.boostPending === true);
        break;
      case "drawAck":
        setMessage(m.accepted === false && m.message ? String(m.message) : null);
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
      case "sharedDrawAck":
        if (m.accepted === false && m.message) setMessage(String(m.message));
        break;
      case "reactAck":
        if (m.accepted === false && m.message) setMessage(String(m.message));
        break;
      case "reportAck":
        // New gaps run N19: a reported idea is pulled from the vote list for everyone, so no extra update here.
        setMessage(m.accepted === true ? "Reported to the teacher." : m.message ? String(m.message) : null);
        break;
      case "qa":
        setQa(playerQaOf(m as Record<string, unknown>));
        break;
      case "qaAck":
        setQaAck({ accepted: m.accepted === true, message: m.message ? String(m.message) : null, at: Date.now() });
        break;
      case "votes":
        // A brainstorm's votes round has started.
        setVotes(m as unknown as VoteRound);
        setQuestion((q) => (q ? { ...q, closesAt: Number(m.closesAt), openedAt: q.closesAt } : q));
        setSent(null);
        setMessage(null);
        setView("question");
        break;
      case "powerUpAck":
        if (m.accepted === true) powerUpTook(m as Record<string, unknown>);
        else if (m.message) setMessage(String(m.message));
        break;
      case "pickAck": {
        if (striking.current || m.kind === "STRIKE" || m.kind === "SHIELD") {
          // Strike and Shield (C5.4): the same message. No amount is in it: the walls move when every pick is in.
          const a = parseStrikeAck(m as Record<string, unknown>);
          if (a.accepted && a.kind) {
            setStrike((st) => (st ? afterStrikePick(st, a) : st));
            setStrikeAck(a);
            setStrikeSent(null);
          } else {
            setStrikeSent(null);
            setMessage(a.message ?? strikeGave(a));
          }
          break;
        }
        if (hunting.current || isHuntKind(m.kind)) {
          // Fossil Hunt (C4.6): the same message, with this game's kinds.
          const a = parseHuntAck(m as Record<string, unknown>);
          if (a.accepted && a.kind) {
            setHunt((h) => (h ? afterHuntPick(h, a) : h));
            setHuntAck(a);
            setHuntSent(null);
            setHuntGuessing(false);
          } else {
            // Refused: the buttons come back, and the server's reason is shown as it wrote it.
            setHuntSent(null);
            setMessage(pickRefused(a));
          }
          break;
        }
        const ack = parsePickAck(m as Record<string, unknown>);
        if (ack.accepted && ack.kind) {
          setTake((t) => (t ? afterPick(t, ack) : t));
          if (m.auto === true) {
            // C3.4: nobody pressed it, so it opened itself as the class moved on. The device says so, once; the pick
            // stays "offered and not pressed", so the last message of the game can say it too.
            setSelfOpened({ index: ack.index, kind: ack.kind, gained: ack.gained });
          } else {
            setPickAck(ack);
            pickOffered.current = null;
          }
        } else {
          // Refused (the class had moved on, or it was sent twice): the buttons come back and the reason is shown.
          setPickSent(null);
          setMessage(ack.message ?? "That pick didn't go through. Try it once more.");
        }
        break;
      }
      case "boostAck":
        if (m.accepted === true) {
          setBoost(Number(m.boost));
          setBoostPending(false);
        } else if (m.message) {
          setMessage(String(m.message));
          setBoostPending(false);
        }
        break;
      case "result": {
        setScore(Number(m.score));
        // Nobody answers a slide: if a result comes for one, there is nothing to show.
        const q = shownQuestion.current;
        if (q && q.index === Number(m.index) && pickFor(q) === "none") break;
        if (m.take !== undefined) {
          tookIn(m.take, false);
          setSelfOpened(null);
          setPickSent(null);
          setPickAck(null);
        }
        if (m.strike !== undefined) {
          strikeIn(m.strike);
          setStrikeAck(null);
        }
        if (m.hunt !== undefined) {
          huntIn(m.hunt);
          setHuntAck(null);
          setHuntReveal(null);
        }
        if (m.crew !== undefined) crewIn(m.crew);
        setResult(m as unknown as Result);
        setMessage(null);
        setView("result");
        break;
      }
      case "final":
        if (m.take !== undefined) tookIn(m.take, true);
        if (m.strike !== undefined) {
          strikeIn(m.strike);
          setStrikeAck((a) => (a && a.auto ? a : null));
        }
        if (m.hunt !== undefined) {
          huntIn(m.hunt);
          setHuntAck((a) => (a && a.auto ? a : null));
        }
        if (m.crew !== undefined) crewIn(m.crew);
        setFinal(m as unknown as Final);
        // Own-pace round ended by the teacher just after an answer: the next question must not open over the ending.
        setOwn((o) => (o?.pending ? { ...o, pending: null } : o));
        setRace(parseRacePhone(m.race));
        // The game is over: this tab still shows its podium on a refresh, but a bare /play no longer returns here.
        if (!compact) markFinished(window.sessionStorage);
        setScore(Number(m.score ?? 0));
        // A phone reloaded after the end gets this message alone, with no "joined": the top bar needs both from here.
        if (m.ranked !== undefined) setRanked(m.ranked !== false);
        if (m.team !== undefined && m.team !== null) {
          setTeam(Number(m.team));
          setTeamName((m.teamName as string) ?? null);
        }
        setView("final");
        break;
      case "held":
        // Fair game (F11): one of a burst of look-alike guest names, waiting for the teacher to let them in.
        setView("held");
        break;
      case "kicked":
        setMessage(String(m.message));
        setView("out");
        live.current?.close();
        break;
      case "error":
        setMessage(String(m.message));
        if (m.code === "join_refused" || m.code === "no_game") {
          // A refused rejoin (the game ended, expired or no longer knows this seat): forget it and offer the join page.
          if (!compact) forgetGame(window.sessionStorage);
          rejected.current?.(String(m.message));
          setView("out");
          live.current?.close();
        }
        break;
      case "worldStart":
        setWorldMapIndex(Number(m.mapIndex ?? 1));
        setWorldPositions((m.positions ?? {}) as Record<string, [number, number]>);
        setWorldOpenDoors([]);
        setWorldEnded(null);
        setView("world");
        break;
      case "positions":
        setWorldPositions((m.p ?? {}) as Record<string, [number, number]>);
        break;
      case "doorOpen":
        setWorldOpenDoors(Array.isArray(m.openDoors) ? (m.openDoors as string[]) : []);
        setView("world");
        break;
      case "worldEnd":
        setWorldEnded({ winnerId: String(m.winnerId ?? ""), winnerName: String(m.winnerName ?? "") });
        break;
    }
  }, [powerUpTook, compact]);

  useEffect(() => {
    let connection: LiveConnection | null = null;
    let cancelled = false;
    connectLive({
      url, pin, ticket, role: "player", onMessage,
      onStatus: (s, msg) => {
        setStatus(s);
        if (s === "failed") {
          setMessage(msg ?? null);
          setView("out");
        }
      },
    }).then((c) => {
      if (cancelled) c.close();
      connection = c;
      live.current = c;
    });
    return () => {
      cancelled = true;
      connection?.close();
    };
  }, [url, pin, ticket, onMessage]);

  // Own-pace round: the next question opens when its pause is over, on the game server's clock.
  const ownPending = own?.pending ?? null;
  useEffect(() => {
    if (!ownPending) return;
    const open = () => {
      setQuestion(ownPending);
      shownQuestion.current = ownPending;
      setSent(null);
      setRefused(null);
      setTalking(false);
      setView("question");
      setOwn((o) => (o && o.pending === ownPending ? { ...o, pending: null, screen: "gap", closing: false } : o));
    };
    const wait = (ownPending.showAt ?? 0) - serverNow();
    if (wait <= 0) {
      open();
      return;
    }
    const id = window.setTimeout(open, wait);
    return () => window.clearTimeout(id);
  }, [ownPending, serverNow]);

  // Each player's own sounds: joining, their answer's result, and how they finished.
  useEffect(() => {
    if (view === "lobby") sound("joined");
    if (view === "result" && result) {
      const o = outcomeOf(result);
      if (o === "vote") sound("tap");
      else sound(o === "correct" || o === "partial" ? "correct" : "wrong");
      if (!compact && o !== "vote") buzz(o === "correct" || o === "partial" ? 60 : [40, 60, 40]);
    }
    if (view === "final" && final) {
      const b = parseBuild(final.build);
      sound((b ? b.reached : final.rank <= 3) ? "fanfare" : "joined");
    }
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Class escape and Globe Trek: the question on screen is the one the whole class answers together, not this student's own.
  const atBeat = view === "question" && stageOf(escape) === "OPEN";
  const beatChoice = atBeat && typeof escape?.yours?.choice === "number" ? escape.yours.choice : null;

  /** Sends one answer in its contract form: {choice} for one pick, {answer: {...}} for the other kinds. */
  function send(given: { choice: number } | { answer: Record<string, unknown> }, shown: Sent) {
    if (!question || sent !== null) return;
    if (atBeat) {
      sendBeat(given);
      return;
    }
    sound("tap");
    setSent(shown);
    setMessage(null);
    sentText.current = shown.text;
    if (own) {
      // Own-pace round: the answer names the showing it is for, and the result comes back with the next question.
      live.current?.send({ type: "ownAnswer", index: question.index, attempt: question.attempt ?? 1, ...given });
      setOwn({ ...own, screen: "checking" });
      setView("own");
      return;
    }
    live.current?.send({ type: "answer", index: question.index, ...given });
    setView("answered");
  }

  /** Asks the game server about this player's work in a skill game. */
  function checkGame(work: Record<string, unknown>): Promise<SkillChecked> {
    return new Promise((take, refuse) => {
      if (!question) return;
      const attempt = question.attempt ?? 1;
      const waiting = { index: question.index, attempt, take, refuse };
      checkWaiting.current = waiting;
      live.current?.send({ type: "check", index: question.index, attempt, work });
      window.setTimeout(() => {
        if (checkWaiting.current !== waiting) return;
        checkWaiting.current = null;
        refuse(new Error("The check did not reach us. Your work is still here: try again."));
      }, CHECK_WAIT_MS);
    });
  }

  /** Ends the celebration and gives back the result that waited for it, if one did. */
  function endCelebration() {
    isSolving.current = false;
    setCelebrating(false);
    const result = resultInWaiting.current;
    resultInWaiting.current = null;
    return result;
  }

  function gameSolved(checked: SkillChecked) {
    const result = endCelebration();
    if (result) return onMessage(result);
    if (own) return;
    sound("correct");
    answeredByGame(checked);
  }

  // A game can leave the screen while it celebrates (a reconnect, time up, a stop of the whole class). Whatever took its
  // place knows more than the result that waited, so only the points of that result still count.
  const gameOnScreen = view === "question" && question?.game ? question.index + ":" + (question.attempt ?? 1) : null;
  useEffect(() => {
    if (!gameOnScreen) return;
    return () => {
      const progress = parseOwnResult((endCelebration() ?? {}) as Record<string, unknown>).progress;
      if (progress) setScore(progress.points);
    };
  }, [gameOnScreen]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Turn and find: the answers this player may tap on the 3D object, named as they read them (a hidden or crossed-out answer is no longer one). */
  const wordsHere = question ? withHeld(question.choices, question.heldTexts) : [];
  const tappableLetters = question ? wordsHere.filter((_, i) => i !== question.hide && i !== question.crossOut && (!question.hold || question.hold.includes(i))) : [];

  function answerByLetter(letter: string) {
    const choice = wordsHere.indexOf(letter);
    if (choice >= 0) send({ choice }, { shape: choice, text: letter });
  }

  /** Class escape: the answer to the shared question. It may change until the question closes. */
  function sendBeat(given: { choice: number } | { answer: Record<string, unknown> }) {
    if (!escape?.beat) return;
    sound("tap");
    setMessage(null);
    escapeNow.current = escapeAfter(escapeNow.current, { type: "beatSent" });
    setEscape(escapeNow.current);
    live.current?.send({ type: "beatAnswer", index: escape.beat.index, ...given });
  }

  /** Own-pace round: gives up this showing for now; it comes back after a few others. */
  function passForNow() {
    if (!question || !own || sent !== null) return;
    sound("tap");
    setSent({ shape: null, text: "" });
    live.current?.send({ type: "ownPass", index: question.index, attempt: question.attempt ?? 1 });
    setOwn({ ...own, screen: "checking" });
    setView("own");
  }

  /** How sure are we?: this player's vote for the team's answer. They may change it until the team locks. */
  function chooseTeamAnswer(choice: number) {
    if (!question) return;
    sound("tap");
    setMessage(null);
    setTeamVote((v) => ({ counts: [], voted: 0, members: 0, ready: 0, extended: false, tied: false, closesAt: 0, ...v, mine: choice, level: v && v.mine === choice ? v.level : null }));
    live.current?.send({ type: "answer", index: question.index, choice });
  }

  /** How sure are we?: how sure this player says the team should be: Maybe, Yes or Totally. */
  function chooseSureness(level: Level) {
    if (!question) return;
    sound("tap");
    setTeamVote((v) => (v ? { ...v, level } : v));
    live.current?.send({ type: "sure", index: question.index, level });
  }

  /** Power-ups (gap 6): asks the server to use one on the open question; its answer says what it did. */
  function usePowerUp(name: string) {
    if (!question || sent !== null || powerUpHere) return;
    sound("tap");
    live.current?.send({ type: "powerUp", index: question.index, powerUp: name });
  }

  /** Confidence: sends this player's boost (0 is "No boost") for the question they just answered. */
  function chooseBoost(value: number) {
    if (!question || !boostPending) return;
    sound("tap");
    setBoostPending(false);
    setBoost(value);
    live.current?.send({ type: "boost", index: question.index, boost: value });
  }

  /** A collect-and-take game (C3.4): sends this player's pick, one of three. The server's answer says what it gave. */
  function choosePick(choice: number) {
    if (plain || !take || take.pick === null || pickSent !== null || pickAck !== null) return;
    sound("tap");
    setMessage(null);
    pickPressed.current = take.pick;
    setPickSent({ index: take.pick, choice });
    live.current?.send({ type: "pick", index: take.pick, choice });
  }

  /**
   * Strike and Shield (C5.4): sends this player's pick. 0 strikes every other team's wall; 1 shields their own. No
   * target goes with it, because there is none to choose.
   */
  function chooseStrikePick(choice: number) {
    if (plain || !strike || strike.pick === null || strikeSent !== null || strikeAck?.index === strike.pick) return;
    sound("tap");
    setMessage(null);
    setStrikeSent({ index: strike.pick, choice });
    live.current?.send({ type: "pick", index: strike.pick, choice });
  }

  /**
   * Fossil Hunt (C4.2): sends this player's pick. 0 is a dig; 1 is a digger's guess, with the key of the dinosaur it
   * names, or a Trickster's dig and paint. The server's answer says what it did.
   */
  function chooseHuntPick(choice: number, target?: string) {
    if (plain || !hunt || hunt.pick === null || huntSent !== null || huntAck?.index === hunt.pick || huntReveal) return;
    sound("tap");
    setMessage(null);
    setHuntSent({ index: hunt.pick, choice, target: target ?? null });
    // The key goes back as the whole number the server sent, not as text.
    live.current?.send(target === undefined ? { type: "pick", index: hunt.pick, choice }
      : { type: "pick", index: hunt.pick, choice, target: Number(target) });
  }

  /**
   * Trust No One (C6.2): sends this player's hint on the open question, after their own answer is locked. No option goes
   * with it: the game picks it, and its answer says which one it sent.
   */
  function shareHint() {
    if (plain || !crew || crew.key === null || !question || hintPending !== null) return;
    if (hintSentOption?.index === question.index) return;
    sound("tap");
    setMessage(null);
    setHintPending(question.index);
    live.current?.send({ type: "hint", index: question.index });
  }

  /**
   * Trust No One (C6.3): sends this player's vote, an alias in their own crew (the key goes back as the whole number the
   * server sent), or null to skip. The last vote counts until the reveal.
   */
  function chooseCrewVote(target: string | null) {
    if (plain || !crew || !crew.voting || crewVoteSent !== null || crewReveal) return;
    sound("tap");
    setMessage(null);
    setCrewVoteSent({ key: target });
    live.current?.send({ type: "vote", target: target === null ? null : Number(target) });
  }

  // Keyboard-only play (Part item A1): a number key answers a one-pick question (1 is the first answer) and, while a
  // Confidence boost is offered, picks it (0 is "No boost"). Typing in a field is never taken over (lib/numberKeys).
  useNumberKeys((n) => {
    // A waiting pick (C3.4): 1, 2 or 3 makes it, as pressing its button would.
    if ((view === "result" || view === "lobby") && !plain && take && take.pick !== null && pickSent === null && pickAck === null
        && n >= 1 && n <= 3) {
      choosePick(n - 1);
      return true;
    }
    // Strike and Shield's waiting pick (C5.4): 1 strikes, 2 shields.
    if ((view === "result" || view === "lobby") && !plain && strike && strike.pick !== null && strikeSent === null
        && strikeAck?.index !== strike.pick && (n === 1 || n === 2)) {
      chooseStrikePick(n - 1);
      return true;
    }
    // Fossil Hunt's waiting pick (C4.2): 1 digs; 2 is a Trickster's dig and paint, or opens a digger's list of
    // dinosaurs, as pressing the button would. Inside the list the names are buttons, reached with Tab.
    if ((view === "result" || view === "lobby") && !plain && hunt && hunt.pick !== null && huntSent === null
        && huntAck?.index !== hunt.pick && !huntReveal && !huntGuessing && (n === 1 || n === 2)) {
      if (n === 2 && hunt.card === null) return false;
      if (n === 2 && hunt.card === "DIGGER") setHuntGuessing(true);
      else chooseHuntPick(n - 1);
      return true;
    }
    if (!question) return false;
    if (view === "answered" && boostPending && question.boosts && question.boosts.length > 0) {
      if (n === 0) chooseBoost(0);
      else if (n <= question.boosts.length) chooseBoost(question.boosts[n - 1]);
      else return false;
      return true;
    }
    if (view === "question" && pickFor(question) === "one" && !question.howSure && !talking && sent === null && n >= 1 && n <= question.choices.length
        && n - 1 !== question.crossOut) {
      send({ choice: n - 1 }, { shape: n - 1, text: question.heldTexts?.[n - 1] ?? question.choices[n - 1] });
      return true;
    }
    return false;
  });

  // Build Together (build-together-plan.md): the team's building on the result and at the end.
  const resultBuild: BuildState | null = result ? parseBuild(result.build) : null;
  const finalBuild: BuildState | null = final ? parseBuild(final.build) : null;
  const resultClimb = result ? parseClimb(result.climb) : null;
  const finalClimb = final ? parseClimb(final.climb) : null;
  const myCall = resultClimb?.calls.find((c) => c.team === team);
  // A Combat game (C2). A device playing plain shows none of it: not the monster, not the targets, not a word about
  // why. The student answers every question and scores exactly as the rest of the class does. The game server already
  // leaves `combat` out of that device's own messages, so this guard is what keeps the shared broadcast out too.
  const shownCombat: CombatState | null = plain ? null
    : (result ? parseCombat(result.combat) : null) ?? (final ? parseCombat(final.combat) : null) ?? combat;
  const resultCombat: CombatState | null = plain || !result ? null : parseCombat(result.combat);
  const finalCombat: CombatState | null = plain || !final ? null : parseCombat(final.combat);
  // A collect-and-take game (C3). A plain-look device is sent no `take` at all, and this guard keeps it that way: it
  // shows points, never the game, and no word about why.
  const shownTake: PlayerTake | null = plain ? null : take;
  const given = shownTake ? givenLine(shownTake, say) : null;
  // The pick on screen: one that is waiting, or the one just answered. It follows the question that just closed.
  const pickIndex = shownTake ? shownTake.pick ?? pickAck?.index ?? null : null;
  const pickPanel = shownTake && pickIndex !== null && (
    <TakePick game={shownTake.game} unit={shownTake.unit} band={band}
              sent={pickSent && pickSent.index === pickIndex ? pickSent.choice : null}
              ack={pickAck && pickAck.index === pickIndex ? pickAck : null} onPick={choosePick} />
  );
  // Fossil Hunt (C4). A plain-look device is sent no `hunt` at all, and this guard keeps it that way: it shows points
  // and the ordinary quiz, never a dinosaur name, a card or the reveal, and no word about why.
  const shownHunt: PlayerHunt | null = huntFor(plain, hunt);
  // What a player holds in either kind of game, in place of points; null in every other mode.
  // Strike and Shield (C5). A plain-look device is sent no `strike` at all, and this guard keeps it that way.
  const shownStrike: PlayerStrike | null = plain ? null : strike;
  const strikeIndex = shownStrike ? shownStrike.pick ?? strikeAck?.index ?? null : null;
  const strikePanel = shownStrike && strikeIndex !== null && (
    <StrikePick strike={shownStrike} band={band}
                sent={strikeSent && strikeSent.index === strikeIndex ? strikeSent.choice : null}
                ack={strikeAck && strikeAck.index === strikeIndex ? strikeAck : null} onPick={chooseStrikePick} />
  );
  const holding: string | null = shownTake ? holdingText(shownTake, say) : shownHunt ? huntHoldingText(shownHunt, say) : null;
  // A pick that opened itself as the class moved on (C4.2), said once above the next question and at the end.
  const huntOpened = shownHunt && huntAck?.auto ? ackText(huntAck, say) : null;
  const huntPanel = shownHunt && (
    <HuntPick hunt={shownHunt} band={band} guessing={huntGuessing} reveal={huntReveal}
              sent={huntSent && huntSent.index === shownHunt.pick ? huntSent : null}
              ack={huntAck && shownHunt.pick === null ? huntAck : null}
              onPick={chooseHuntPick} onGuessing={setHuntGuessing} />
  );
  const huntFinal = shownHunt?.reveal ?? huntReveal;
  // Trust No One (C6). A plain-look device is sent no `crew` at all, and this guard keeps it that way: it shows the
  // ordinary quiz, never an alias, a card, a hint or a vote, and no word about why. Its trust is not points, so the
  // pill beside the points never replaces them.
  const shownCrew: PlayerCrew | null = crewFor(plain, crew);
  const hintsHere = (index: number | null): CrewHint[] => (shownCrew ? hintsFor(crewHints, index) : []);
  const crewPanel = (index: number | null) => shownCrew && (
    <CrewPhone crew={shownCrew} band={band} reveal={crewReveal} hints={hintsHere(index)}
               sent={crewVoteSent} onVote={chooseCrewVote} />
  );
  const crewFinal = shownCrew?.reveal ?? crewReveal;
  const myBadge = finalBuild?.teams.find((t) => t.team === team);
  const pick = question ? pickFor(question) : "one";
  const outcome = result ? outcomeOf(result) : null;
  const key = result && closedKey && question && closedKey.index === result.index && question.index === result.index ? closedKey : null;
  const oneRight = key && key.correctIndexes.length === 1 && pickOf(key.qtype) === "one" ? key.correctIndexes[0] : null;
  const shownAnswer = key && question && (outcome === "wrong" || outcome === "partial" || outcome === "none")
    ? keyText(key.qtype, key.key, question.choices, key.correctIndexes, question.slider?.step ?? 1, say) : null;
  /** What they hold in a collecting game, else their points. */
  const pointsText = (n: number) => holding ?? say("{n} points", { n: n.toLocaleString() });

  return (
    <GameLook grade={lookGrade} kind={compact ? "compact" : "player"} className={howSureGame || finalClimb ? "hs-teams" : ""}
              background={gameBackground(skin, brand?.backgroundUrl)} skin={skin}>
      <header className="gl-bar">
        {compact ? <span className="brand">{shownName}</span> : <OwnerBrandMark brand={brand} />}
        <span className="gl-spacer" />
        {!compact && <span className="gl-who" dir="auto">{shownName}</span>}
        {team > 0 && <TeamBadge team={team} name={teamName} />}
        {ranked && !holding && <span className="gl-pill">{say("{n} pts", { n: score.toLocaleString() })}</span>}
        {shownHunt && <span className="gl-pill hunt-hold">{huntHoldingText(shownHunt, say)}</span>}
        {shownCrew && <span className="gl-pill hunt-hold crew-hold">{crewHoldingText(shownCrew, say)}</span>}
        {shownTake && <span className="gl-pill take-hold">{holdingText(shownTake, say)}</span>}
        {shownTake && shieldText(shownTake, say) && (
          <span className="gl-pill take-shield"><span aria-hidden="true">🛡</span><span className="take-shield-words"> {shieldText(shownTake, say)}</span></span>
        )}
        {status === "reconnecting" && <span className="gl-pill" role="status">{t("reconnecting")}</span>}
        {!compact && view !== "final" && (
          <PlayerQuestions qa={qa} ack={qaAck} onAsk={(text) => live.current?.send({ type: "ask", text })}
                           onVote={(id) => live.current?.send({ type: "vote", id })} />
        )}
        {!compact && <SoundToggle muted={muted} onToggle={toggle} compact />}
        {!compact && (
          <a className="gl-quiet" href="/home"
             onClick={(e) => { if (!window.confirm(t("leaveConfirm"))) e.preventDefault(); else forgetGame(window.sessionStorage); }}>
            {t("leaveGame")}
          </a>
        )}
      </header>
      {view === "final" && final && (finalBuild ? finalBuild.reached : final.ranked !== false && final.rank <= 3) && <Confetti band={band} />}
      <main className="gl-main">
        <OfflineBanner where="game" />
        {message && <div className="gl-alert" role="alert">{say.known(message)}</div>}
        {sharedBoard !== null && (
          <SharedBoard strokes={sharedBoard} label={t("sharedBoard")}
                       onStroke={(stroke) => live.current?.send({ type: "sharedDraw", stroke })} />
        )}
        {view === "world" && worldMapIndex !== null && (
          <WorldGame mapIndex={worldMapIndex} positions={worldPositions} openDoors={worldOpenDoors}
                     myUserId={myUserId.current ?? ""} ended={worldEnded}
                     onMove={(x, y) => live.current?.send({ type: "move", x, y })}
                     onEnterDoor={(doorId) => live.current?.send({ type: "enterDoor", doorId })} />
        )}
        {view === "connecting" && <div className="gl-center"><p className="gl-sub">{t("joiningGame", { pin })}</p></div>}
        {view === "lobby" && (
          <div className="gl-center gl-in">
            {myCharacter !== null ? <CharacterAvatar character={myCharacter} item={myItem} size={120} className="gl-char-big" />
              : lookGrade !== null && lookGrade <= 5 ? <Buddy grade={lookGrade} /> : <PlayerBadge name={shownName} size={96} />}
            <div>
              <div className="gl-sub">{t("youreIn")}</div>
              <div className="gl-big gl-name" dir="auto">{shownName}</div>
            </div>
            {team > 0 && <TeamBadge team={team} name={teamName} big />}
            <div className="gl-card gl-waiting">
              <span className="gl-waiting-title">{title}</span>
              <span>{running ? t("nextComingUp") : t("lookForName")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
            </div>
            {powerUpsOn && (
              <p className="gl-card gl-boost-rule">
                {t("powerUpsRule")}
              </p>
            )}
            {confidenceOn && (
              <p className="gl-card gl-boost-rule">
                {t("confidenceRule")}
              </p>
            )}
            {shownCombat?.game === "MONSTER_BRAWL" && <MonsterBrawl brawl={shownCombat} band={band} variant="mine" />}
            {shownCombat?.game === "LASER_TAG" && team > 0 && (
              <LaserTag tag={shownCombat} band={band} variant="mine" team={team} />
            )}
            {shownTake && !pickPanel && <p className="gl-card gl-boost-rule">{takeLobbyLine(shownTake.game, say)}</p>}
            {/* Rejoined after a question closed, with a pick still waiting (C3.4). */}
            {pickPanel}
            {shownHunt && <p className="gl-card gl-boost-rule">{huntLobbyLine(say)}</p>}
            {huntPanel}
            {shownCrew && <p className="gl-card gl-boost-rule">{crewLobbyLine(say)}</p>}
            {/* Rejoined during a round, or after its last question, with a vote still to make (C6.3). */}
            {crewPanel(null)}
            {/* Rejoined after a question closed, with a strike or a shield still to pick (C5.4). */}
            {strikePanel}
          </div>
        )}
        {view === "intro" && intro && <IntroCountdown intro={intro} serverNow={serverNow} tick={() => sound("tick")} />}
        {/* Map teams: one bar for the question and its result, so a garden that is open stays open when the next question comes. */}
        {own && land?.board && (view === "question" || (view === "own" && own.screen !== "countdown")) && (
          <MapPhoneBar phone={land} onPlant={(cell) => live.current?.send({ type: "mapPlant", cell })}
                       stage={payoffStage(view, own.screen)} />
        )}
        {/* Cube Lines: the same, for the cube. */}
        {own && cube?.board && (view === "question" || (view === "own" && own.screen !== "countdown")) && (
          <CubePhoneBar phone={cube} stage={payoffStage(view, own.screen)} onDrop={(peg, n) => live.current?.send({ type: "cubeDrop", peg, cube: n })} />
        )}
        {/* Tower teams: the same, for the student's own team's tower. */}
        {own && tower?.board && (view === "question" || (view === "own" && own.screen !== "countdown")) && (
          <TowerPhoneBar phone={tower} stage={payoffStage(view, own.screen)} onPlace={(floor, place, kind) => live.current?.send({ type: "towerPlace", floor, place, kind })} />
        )}
        {view === "question" && question && (
          <>
            {own && !atBeat && <OwnRoundBar endsAt={question.endsAt ?? own.endsAt} progress={own.progress ?? parseOwnProgress(question.progress)}
                                 back={question.back === true} closing={own.closing} serverNow={serverNow} through={escape?.place.escaped === true} />}
            {escape && !atBeat && <JourneyStep place={escape.place} />}
            {escape && atBeat && <JourneyBeatBar phone={escape} answer={answerWords(escape.yours, escape.beat?.question ?? null, say)} serverNow={serverNow} />}
            {own && picture?.canvas && (
              <PicturePhoneBar phone={picture} serverNow={serverNow} onPaint={(piece) => live.current?.send({ type: "paint", piece })} />
            )}
            <div className="gl-row" style={{ justifyContent: "space-between" }}>
              {!own && <span className="gl-pill">{t("nOfTotal", { n: String(question.index + 1), total: String(question.total) })}</span>}
              {question.timed !== false && !talking && !hideTimer && (
                <GameTimer band={band} openedAt={question.talkEndsAt ?? question.openedAt} closesAt={question.closesAt} serverNow={serverNow} />
              )}
            </div>
            {shownTake && selfOpened && !compact && (
              <p className="take-note" role="status">{openedItself(shownTake.game, selfOpened, shownTake.unit, say)}</p>
            )}
            {given && !compact && <p className="take-note" role="status">{given}</p>}
            {/* Fossil Hunt: the dinosaur name only. The card stays off the question screen, which a neighbour can see. */}
            {shownHunt?.name && !compact && <p className="hunt-note">{say(YOU_ARE)} <b>{shownHunt.name}</b></p>}
            {huntOpened && !compact && <p className="hunt-note" role="status">{huntOpened}</p>}
            {/* Trust No One: the alias only, never the card (a neighbour can see this screen), and the hints that have come. */}
            {shownCrew?.name && !compact && <p className="hunt-note">{say(CREW_YOU_ARE)} <b>{shownCrew.name}</b></p>}
            {!compact && <CrewHints hints={hintsHere(question.index)} band={band} />}
            {talking && question.talkEndsAt && (
              <TalkUntil until={question.talkEndsAt} serverNow={serverNow} onDone={() => setTalking(false)} />
            )}
            {!talking && (question.readingMs ?? 0) > 0 && (
              <ReadingTime key={"reading" + question.index} from={question.talkEndsAt ?? question.openedAt}
                           ms={question.readingMs ?? 0} serverNow={serverNow} />
            )}
            {question.timed !== false && !compact && !hideTimer && <LastSecondsTicks until={question.closesAt} serverNow={serverNow} tick={() => sound("tick")} />}
            {/* The self-test's small phones leave the words to the class screen, but an Own-pace round's class screen
                shows no question: there the phone is the only place the teacher can read what they are answering. */}
            {(!compact || !!own) && (
              <div className="gl-q-with-speaker">
                <h1 className="gl-card gl-q">
                  {question.visual && <span className="gl-visual" aria-hidden="true">{question.visual}</span>}<MathText text={question.text} />
                </h1>
                <ReadAloudButton text={speechOf(question)} />
              </div>
            )}
            {!compact && <ReaderSettings />}
            {!compact && <CalculatorButton />}
            {!compact && !ranked && <JumpToSlideButton t={t} />}
            {question.image && pick !== "point" && pick !== "label" && !compact && (question.reveal
              ? <QuestionImageView image={question.image} reveal openedAt={question.talkEndsAt ?? question.openedAt}
                                   closesAt={question.closesAt} serverNow={serverNow} />
              : <Picture picture={question.image} className="gl-q-picture" main />)}
            {!compact && <QuestionSound audio={question.audio} />}
            {!compact && <PassageView passage={question.passage} />}
            {!compact && (
              <QuestionSolid key={"solid" + question.index + ":" + (question.attempt ?? 1)} solid={question.solid} letters={tappableLetters}
                             onAnswer={pick === "one" && !question.howSure && !talking ? answerByLetter : undefined} />
            )}
            {powerUpsOn && !compact && !talking && (
              <PowerUpBar onQuestion={question.powerUps} used={powerUpsUsed} usedHere={powerUpHere} onUse={usePowerUp} />
            )}
            {pick === "point" && question.image && (
              <PinForm key={question.index} variant="game" image={question.image}
                       onSubmit={(point) => send({ answer: { point } }, { shape: null, text: say("Pin at {x}% across, {y}% down", { x: Math.round(point.x * 100), y: Math.round(point.y * 100) }) })} />
            )}
            {pick === "one" && question.hold && !compact && (
              <p className="gl-sub" role="status">
                {question.hold.length === 0 ? say("You hold no answers this time. Help your team decide who should answer.")
                  : say(question.hold.length === 1 ? "Team relay: you hold {n} answer. Talk with your team, and answer only if you think one of yours is right."
                    : "Team relay: you hold {n} answers. Talk with your team, and answer only if you think one of yours is right.", { n: question.hold.length })}
              </p>
            )}
            {pick === "one" && question.howSure && !talking && (
              <HowSureVote choices={question.choices} vote={teamVote} onVote={chooseTeamAnswer} onLevel={chooseSureness} />
            )}
            {pick === "one" && !question.howSure && (
              <div className="gl-tiles gl-in" data-count={question.choices.length - (question.hide !== undefined ? 1 : 0)}
                   data-long={!compact && !question.choiceImages && hasLongWord(withHeld(question.choices, question.heldTexts)) ? "" : undefined}
                   data-answer-ms={question.closesAt - (question.talkEndsAt ?? question.openedAt)}>
                {question.choices.map((c, i) => i === question.hide ? null : question.hold && !question.hold.includes(i) ? (
                  // Gap 44, Team relay: an option a teammate holds. Its words stay hidden, so the team has to talk.
                  <GameTile key={i} index={i} text={compact ? "" : say("A teammate holds this")} picture={null} state="crossed" />
                ) : i === question.crossOut ? (
                  // Gap 6: Cross out keeps the answer in its place, crossed out and not to be picked.
                  <GameTile key={i} index={i} text={compact ? "" : c} picture={compact ? null : question.choiceImages?.[i]}
                            state="crossed" />
                ) : (
                  <GameTile key={i} index={i} text={compact && !own ? "" : question.heldTexts?.[i] ?? c} picture={compact ? null : question.choiceImages?.[i]}
                            state={beatChoice === i ? "chosen" : undefined} keyNumber={i + 1} onClick={talking ? undefined : () => send({ choice: i }, { shape: i, text: question.heldTexts?.[i] ?? c })} />
                ))}
              </div>
            )}
            {!talking && pick === "many" && (
              <MultiSelectForm variant="game" choices={question.choices} compact={compact} pictures={compact ? undefined : question.choiceImages}
                               onSubmit={(choices) => send({ answer: { choices } },
                                 { shape: null, text: choices.map((i) => question.choices[i]).join(", ") })} />
            )}
            {!talking && pick === "text" && (
              <TypeAnswerForm variant="game" onSubmit={(text) => send({ answer: { text } }, { shape: null, text })} />
            )}
            {!talking && pick === "number" && question.slider && (
              <SliderForm variant="game" slider={question.slider}
                          onSubmit={(value) => send({ answer: { value } },
                            { shape: null, text: formatNumber(value, question.slider!.step, question.slider!.unit ?? "") })} />
            )}
            {!talking && pick === "order" && (
              <OrderList key={question.index} items={question.choices} busy={false} className="gl-card gl-order stack"
                         submitLabel={say("Lock in my order")}
                         onSubmit={(order) => send({ answer: { order } }, { shape: null, text: order.map((i) => question.choices[i]).join(" → ") })} />
            )}
            {pick === "scale" && question.scale && (
              <ScaleForm key={question.index} variant="game" scale={question.scale}
                         onSubmit={(value) => send({ answer: { value } }, { shape: null, text: String(value) })} />
            )}
            {pick === "ideas" && !votes && (
              <IdeasForm key={question.index + (refused ? ":" + refused.message : "")} variant="game"
                         max={question.brainstorm?.maxIdeas ?? 3} maxLength={question.brainstorm?.maxLength ?? 40}
                         error={refused ? say.known(refused.message) : null} initial={refused ? refused.text.split("\n") : []}
                         onSubmit={(ideas) => send({ answer: { ideas } }, { shape: null, text: ideas.join("\n") })} />
            )}
            {pick === "ideas" && votes && (
              <VotesForm key={"v" + question.index} variant="game" ideas={votes.ideas} max={votes.maxVotes}
                         onSubmit={(ids) => send({ answer: { votes: ids } },
                           { shape: null, text: ids.map((id) => votes.ideas.find((i) => i.id === id)?.text ?? "").join(", ") })}
                         onReport={(id) => live.current?.send({ type: "reportIdea", index: question.index, id })} />
            )}
            {(pick === "word" || pick === "long") && (
              <FreeTextForm key={question.index + (refused ? ":" + refused.message + refused.text : "")} variant="game"
                            long={pick === "long"} max={question.maxLength ?? (pick === "long" ? 250 : 20)}
                            error={refused ? say.known(refused.message) : null} initial={refused?.text ?? ""}
                            onSubmit={(text) => send({ answer: { text } }, { shape: null, text })} />
            )}
            {!talking && pick === "categorise" && question.categorise && (
              <CategoriseForm key={"cat" + question.index} variant="game" data={question.categorise}
                              onSubmit={(categories) => send({ answer: { categories } },
                                { shape: null, text: say("{n} items sorted", { n: Object.keys(categories).length }) })} />
            )}
            {!talking && pick === "label" && question.diagram && question.image && (
              <DiagramForm key={"label" + question.index} variant="game" image={question.image} data={question.diagram}
                           onSubmit={(categories) => send({ answer: { categories } },
                             { shape: null, text: say("{n} labels placed", { n: Object.keys(categories).length }) })} />
            )}
            {!talking && pick === "words" && question.dragWords && (
              <DragWordsForm key={"words" + question.index} variant="game" passage={question.text} data={question.dragWords}
                             onSubmit={(blanks) => send({ answer: { blanks } }, { shape: null, text: blanks.map((b) => b || "—").join(" · ") })} />
            )}
            {!talking && pick === "hot" && (
              <HotTextForm key={"hot" + question.index} variant="game" passage={question.text} choices={question.choices}
                           onSubmit={(choices) => send({ answer: { choices } },
                             { shape: null, text: choices.map((i) => question.choices[i]).join(", ") })} />
            )}
            {!talking && pick === "skill" && question.game && (
              <SkillRoundLazy key={"skill" + question.index + ":" + (question.attempt ?? 1)} game={{ ...question.game, round: question.round }} ask={checkGame} onSolved={gameSolved} isFlatOnly={compact} />
            )}
            {!talking && pick === "blanks" && question.blanks && (
              <BlanksForm key={"blanks" + question.index} variant="game" sentence={question.text} blanks={question.blanks}
                          onSubmit={(blanks) => send({ answer: { blanks } }, { shape: null, text: blanks.map((b) => b || "—").join(" · ") })} />
            )}
            {own && !atBeat && !isCelebrating && (
              <button type="button" className="gl-quiet op-pass" onClick={passForNow}>{say("Pass for now")}</button>
            )}
          </>
        )}
        {view === "picture" && picture?.vote && (
          <PictureVotePhone vote={picture.vote} serverNow={serverNow} note={picture.note && !picture.note.ok ? paintNoteText(picture.note, picture.brushes, say) : null}
                            onVote={(n) => live.current?.send({ type: "pictureVote", picture: n })} />
        )}
        {view === "own" && own && picture?.canvas && own.screen !== "countdown" && (
          <PicturePhoneBar phone={picture} serverNow={serverNow} inline={own.screen === "timeUp" || own.screen === "done"}
                           onPaint={(piece) => live.current?.send({ type: "paint", piece })} />
        )}
        {view === "escape" && escape && <JourneyStop phone={escape} finished={!!own?.progress && own.progress.of > 0 && own.progress.right >= own.progress.of} />}
        {view === "own" && own && escape && own.screen !== "countdown" && !(escape.place.escaped && own.screen === "timeUp") && <JourneyStep place={escape.place} />}
        {view === "own" && own && (
          own.screen === "result" && own.result ? <>
            {escape?.landed && <JourneyPush place={escape.place} />}
            <OwnResultCard result={own.result} through={escape?.place.escaped === true} />
          </>
            : own.screen === "timeUp" && escape?.place.escaped ? <JourneyThrough place={escape.place} />
            : own.screen === "countdown" || own.screen === "gap" ? <OwnWait kind="countdown" startsAt={own.startsAt} progress={own.progress} serverNow={serverNow} />
            : own.screen === "timeUp" || own.screen === "done" ? <OwnWait kind={own.screen} startsAt={own.startsAt} progress={own.progress} serverNow={serverNow} />
            : <OwnWait kind="checking" startsAt={own.startsAt} progress={own.progress} serverNow={serverNow} />
        )}
        {view === "slide" && question && (
          <div className="gl-center gl-in">
            <Buddy grade={lookGrade} />
            <div className="gl-big">{say("Look at the screen")}</div>
            {question.title && <div className="gl-card gl-waiting"><span className="gl-waiting-title">{question.title}</span></div>}
            {!compact && (
              <ReactionButtons current={reaction} onReact={(r) => {
                setReaction(r);
                live.current?.send({ type: "react", index: question.index, reaction: r });
              }} />
            )}
            {!compact && <BoardPad key={"board" + question.index} onSend={(strokes) => live.current?.send({ type: "draw", index: question.index, strokes })} />}
            <div className="gl-sub">{say("Your teacher moves on when everyone has read it.")}</div>
          </div>
        )}
        {view === "answered" && (
          <div className="gl-center gl-in">
            <Buddy grade={lookGrade} />
            <div className="gl-big">{say("Answer in!")}</div>
            {sent && (
              <div className="gl-card gl-chosen">
                <span className="gl-sub">{say("Your answer")}</span>
                <span className="gl-answer">
                  {sent.shape !== null && <AnswerShape index={sent.shape} color={`var(--a${shapeNumber(sent.shape)})`} />}{sent.text}
                </span>
              </div>
            )}
            {boostPending && question?.boosts && question.boosts.length > 0 && (
              <fieldset className="gl-card gl-boost">
                <legend className="gl-sub">{say("How sure are you?")}</legend>
                <p id="boost-rule" className="gl-boost-rule">{say("Bet extra points: you win them if you're right, and lose them if you're wrong.")}<span className="gl-key-hint">{" "}{say("With a keyboard, press 1 to {n} for a bet, or 0 for No boost.", { n: question.boosts.length })}</span></p>
                <div className="gl-row center" style={{ flexWrap: "wrap" }}>
                  {question.boosts.map((b) => (
                    <button key={b} type="button" className="gl-btn gl-btn-big" aria-describedby="boost-rule"
                            onClick={() => chooseBoost(b)}>+{b}</button>
                  ))}
                  <button type="button" className="gl-quiet" onClick={() => chooseBoost(0)}>{say("No boost")}</button>
                </div>
              </fieldset>
            )}
            {boost !== null && boost > 0 && <div className="gl-pill" role="status">{say("Boost: {boost} points at stake", { boost })}</div>}
            {/* Trust No One: once the answer is locked a player may share one hint (C6.2); any that came are shown. */}
            {shownCrew && question && (
              <>
                <CrewHints hints={hintsHere(question.index)} band={band} />
                {shownCrew.key !== null && pickFor(question) === "one" && (
                  <ShareHint sent={hintSentOption?.index === question.index ? hintSentOption.option : null}
                             pending={hintPending === question.index} onShare={shareHint} />
                )}
              </>
            )}
            {!boostPending && (
              <div className="gl-sub">{say("Waiting for the others")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>
            )}
          </div>
        )}
        {view === "result" && result && outcome && (
          <div className="gl-center gl-in">
            <Buddy grade={lookGrade} mood={outcome === "wrong" || outcome === "none" ? "sad" : "happy"} />
            <div className={"gl-card gl-result " + (outcome === "correct" ? "ok" : outcome === "partial" ? "partial" : outcome === "vote" ? "vote" : "no")}
                 role="status">
              <div className="gl-result-icon gl-on-large" aria-hidden="true">
                {outcome === "correct" ? "✓" : outcome === "partial" ? "◐" : outcome === "vote" ? "★" : outcome === "wrong" ? "✕" : "⏱"}
              </div>
              <div className="gl-big">
                {outcome === "correct" ? words.correct : outcome === "partial" ? say("Partly right")
                  : outcome === "vote" ? (question && pickFor(question) !== "one" ? say("Thanks for sharing") : say("Thanks for voting"))
                  : outcome === "wrong" ? words.wrong : words.timeUp}
              </div>
              {outcome === "partial" && result.fraction !== undefined && (
                <div className="gl-sub">{say("{n}% of the way there", { n: Math.round(result.fraction * 100) })}</div>
              )}
              {question?.game && result.correct && result.fraction !== undefined && <SkillMarks marks={Math.round(result.fraction * FULL_MARKS)} />}
              {resultBuild && teamAddedText(resultBuild, team, say) && (
                <div className="pts">{teamAddedText(resultBuild, team, say)}</div>
              )}
              {myCall && <div className="pts hs-moved">{moveText(myCall, say)}</div>}
              {result.tooFast && (
                <div className="gl-sub">{say("Too quick to count: read the question before you answer.")}</div>
              )}
              {stars && outcome === "correct" && !result.tooFast && <div className="pts">{say("⭐ You earned a star!")}</div>}
              {(outcome === "correct" || outcome === "partial") && result.ranked !== false && !holding && (
                <>
                  <div className="pts">{say("+{n} points", { n: result.points.toLocaleString() })}</div>
                  {result.streakBonus > 0 && <div>🔥 {say("Streak {n} · +{bonus} bonus", { n: result.streak, bonus: result.streakBonus })}</div>}
                </>
              )}
              {shownAnswer && (
                <div className="gl-sub">
                  {say.parts("The answer was {answer}", { answer: (
                    <span className="gl-answer">
                      {oneRight !== null && <AnswerShape index={oneRight} color={`var(--a${shapeNumber(oneRight)})`} />}{shownAnswer}
                    </span>
                  ) })}
                </div>
              )}
              {powerUpsOn && powerUpResult(powerUpHere, result.boost ?? 0, result.correct === true, say) && (
                <div className={"gl-boost-result " + (result.correct ? "won" : "kept")}>
                  {powerUpResult(powerUpHere, result.boost ?? 0, result.correct === true, say)}
                </div>
              )}
              {!powerUpsOn && result.boost !== undefined && result.boost !== 0 && (
                <div className={"gl-boost-result " + (result.boost > 0 ? "won" : "lost")}>
                  {result.boost > 0 ? say("Boost won: +{boost}", { boost: result.boost }) : say("Boost lost: {boost}", { boost: result.boost })}
                </div>
              )}
              {result.ranked !== false && result.rankShown !== false && (
                <div className="gl-sub">{say("You are {place} of {players} · {points}", { place: placeIn(result.rank, say), players: result.players, points: pointsText(result.score) })}</div>
              )}
              {result.ranked !== false && result.rankShown === false && (
                <div className="gl-sub">{say("{points} · keep going!", { points: pointsText(result.score) })}</div>
              )}
              {given && <div className="gl-sub take-note">{given}</div>}
              {result.team && result.teamRank && (
                <div className="gl-sub">{say.parts("{team} is {place} of {teams} teams", { team: <TeamBadge team={result.team} name={result.teamName} />, place: placeIn(result.teamRank, say), teams: result.teams })}</div>
              )}
              {resultBuild && <div className="gl-sub">{say("Class: {resultBuild} blocks", { resultBuild: progressText(resultBuild) })}</div>}
              {resultCombat?.game === "MONSTER_BRAWL" && brawlPlayerText(resultCombat, say) && (
                <div className="pts">{brawlPlayerText(resultCombat, say)}</div>
              )}
              {resultCombat?.game === "LASER_TAG" && tagPlayerText(resultCombat, team, say) && (
                <div className="pts">{tagPlayerText(resultCombat, team, say)}</div>
              )}
            </div>
            {resultBuild && team > 0 && <Skyline build={resultBuild} band={band} variant="mine" team={team} lit />}
            {resultClimb && team > 0 && <div className="hs"><HowSureMountain climb={resultClimb} only={team} /></div>}
            {resultCombat?.game === "MONSTER_BRAWL" && <MonsterBrawl brawl={resultCombat} band={band} variant="mine" lit />}
            {resultCombat?.game === "LASER_TAG" && team > 0 && (
              <LaserTag tag={resultCombat} band={band} variant="mine" team={team} lit />
            )}
            {pickIndex === result.index && pickPanel}
            {huntPanel}
            {crewPanel(result.index)}
            {strikeIndex === result.index && strikePanel}
            {key?.solution && (
              <details className="gl-card steps">
                <summary>{say("Show the steps")}</summary>
                <ol className="steps-list">
                  {key.solution.split("\n").map((line) => line.trim()).filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}
                </ol>
              </details>
            )}
          </div>
        )}
        {view === "race" && race && (
          <div className="gl-center gl-in">
            <RacePhoneCard race={race} done={false} />
          </div>
        )}
        {view === "final" && final && (
          <div className="gl-center gl-in">
            {myCharacter !== null ? <CharacterAvatar character={myCharacter} item={myItem} size={96} className="gl-char-big" />
              : <Buddy grade={lookGrade} mood="happy" />}
            <div className="gl-sub">{say("You finished")}</div>
            {final.award || final.reveal ? (
              <PictureAward award={parseAward(final.award)} reveal={parsePictureReveal(final.reveal)} />
            ) : final.map || final.mapMine ? (
              <MapFinal ending={parseMapEnding(final.map)} mine={parseMapMine(final.mapMine)} team={final.team ?? team} />
            ) : final.cube || final.cubeMine ? (
              <CubeFinal ending={parseCubeEnding(final.cube)} mine={parseCubeMine(final.cubeMine)} team={final.team ?? team} />
            ) : final.tower || final.towerMine ? (
              <TowerFinal ending={parseTowerEnding(final.tower)} mine={parseTowerMine(final.towerMine)} team={final.team ?? team} />
            ) : final.escape || final.escapeMine ? (
              <>
                <JourneyFinal ending={parseEnding(final.escape)} mine={parseMine(final.escapeMine)} stars={final.ranked === false && stars ? final.correct : 0} />
                {final.ranked !== false && final.rankShown !== false && final.rank > 0 && (
                  <div className="gl-sub">{placeIn(final.rank, say)} {say("of {players} · {points} · {n} of {total} correct",
                    { players: final.players, points: pointsText(final.score), n: final.correct, total: final.questions })}</div>
                )}
              </>
            ) : finalBuild ? (
              <>
                <p className="sky-outcome" role="status">{goalOutcome(finalBuild, say)}</p>
                {myBadge?.badgeLabel && (
                  <div className="gl-pill"><span aria-hidden="true">🏅</span> {say("Your team: {badge}", { badge: say.known(myBadge.badgeLabel) })} · {badgeText(myBadge.badge, say)}</div>
                )}
                <div className="gl-sub">{say("You got {n} of {total} right", { n: final.correct, total: final.questions })}</div>
                {team > 0 && <Skyline build={finalBuild} band={band} variant="mine" team={team} />}
              </>
            ) : final.ranked === false && stars ? (
              <>
                <div className="gl-big">{"⭐".repeat(Math.min(final.correct, 10))}</div>
                <div className="gl-sub">{say(final.correct === 1 ? "You earned {n} star" : "You earned {n} stars", { n: final.correct })}</div>
              </>
            ) : final.ranked === false ? (
              <div className="gl-big">{say("{n} of {total} right", { n: final.correct, total: final.questions })}</div>
            ) : final.rankShown === false ? (
              <>
                <div className="gl-big">{say("{n} of {total} right", { n: final.correct, total: final.questions })}</div>
                <div className="gl-sub">{pointsText(final.score)}</div>
              </>
            ) : (
              <>
                <div className="gl-place">{placeIn(final.rank, say)}</div>
                <div className="gl-sub">{say("of {players} · {points} · {n} of {total} correct", { players: final.players, points: pointsText(final.score), n: final.correct, total: final.questions })}</div>
                {final.rank <= 3 && band !== "h912" && <span className="gl-pill">{say("🏅 On the podium!")}</span>}
              </>
            )}
            {final.percent != null && <QuizStars percent={final.percent} />}
            {finalClimb && team > 0 && <div className="hs"><HowSureMountain climb={finalClimb} only={team} /></div>}
            {!finalBuild && !final.map && !final.mapMine && !final.cube && !final.cubeMine && !final.tower && !final.towerMine && final.team && final.teamRank && (
              <div className="gl-sub">
                {say.parts("{team} finished {place} of {teams} teams", { team: <TeamBadge team={final.team} name={final.teamName} />, place: placeIn(final.teamRank, say), teams: final.teams })}{final.teamRank === 1 ? " 🏆" : ""}
              </div>
            )}
            {race && <RacePhoneCard race={race} done />}
            {finalCombat?.game === "MONSTER_BRAWL" && (
              <>
                <p className="brawl-outcome" role="status">{brawlOutcome(finalCombat, say)}</p>
                <MonsterBrawl brawl={finalCombat} band={band} variant="mine" />
              </>
            )}
            {finalCombat?.game === "LASER_TAG" && team > 0 && (
              <LaserTag tag={finalCombat} band={band} variant="mine" team={team} />
            )}
            {shownTake && selfOpened && (
              <p className="take-note" role="status">{openedItself(shownTake.game, selfOpened, shownTake.unit, say)}</p>
            )}
            {/* Fossil Hunt: a game that ended inside a round says how that round came out, in one line (C4.6). */}
            {shownHunt && huntFinal && <p className="hunt-note" role="status">{finalRevealLine(huntFinal, say)}</p>}
            {huntOpened && <p className="hunt-note" role="status">{huntOpened}</p>}
            {/* Trust No One: a game that ended inside a round says how that round came out, in one line (C6.6). */}
            {shownCrew && crewFinal && <p className="hunt-note" role="status">{crewFinalLine(crewFinal, say)}</p>}
            {prizeGameId && !compact && <GamePrize gameId={prizeGameId} t={t} />}
            {backUrl && <a className="gl-btn gl-btn-big" href={backUrl}>{say("Back to my dashboard")}</a>}
          </div>
        )}
        {view === "held" && (
          <div className="gl-center gl-in">
            <div className="gl-card gl-waiting">
              <span className="gl-waiting-title">{say("Almost in")}</span>
              <span>{say("Your teacher will let you in in a moment")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
            </div>
          </div>
        )}
        {view === "out" && !message && (
          <div className="gl-center">
            <div className="gl-big">{say("This game has ended.")}</div>
            {backUrl && <a className="gl-btn gl-btn-big" href={backUrl}>{say("Back to my dashboard")}</a>}
          </div>
        )}
      </main>
    </GameLook>
  );
}

/** Team talk on the phone: a countdown, then the answers unlock. */
/**
 * Thinking time (wave 1, F4a): while the reading time lasts, any right answer earns full points, so the phone says
 * there is no rush. A quiet bar that empties, then it goes away; no sound.
 */
function ReadingTime({ from, ms, serverNow }: { from: number; ms: number; serverNow: () => number }) {
  const say = useSay();
  const left = useCountdown(from + ms, serverNow);
  const [remaining] = useState(() => Math.max(0, from + ms - serverNow()));
  if (left <= 0) return null;
  return (
    <div className="gl-reading" role="status">
      <span>{say("Take your time: any right answer earns full points")}</span>
      <span className="gl-reading-bar" aria-hidden="true" style={{ animationDuration: remaining + "ms" }} />
    </div>
  );
}

function TalkUntil({ until, serverNow, onDone }: { until: number; serverNow: () => number; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, Math.max(0, until - serverNow()));
    return () => clearTimeout(id);
  }, [until]); // eslint-disable-line react-hooks/exhaustive-deps
  return <TalkCountdown until={until} serverNow={serverNow} />;
}

function IntroCountdown({ intro, serverNow, tick }: {
  intro: { index: number; total: number; startsAt: number | null; clip: boolean };
  serverNow: () => number;
  tick: () => void;
}) {
  const say = useSay();
  const left = useCountdown(intro.startsAt ?? 0, serverNow);
  useEffect(() => {
    if (left > 0) tick();
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  // Gap 10: a clip holds the pause on the classroom screen; this phone just says to watch it, with no countdown.
  if (intro.clip) {
    return (
      <div className="gl-intro gl-in">
        <h2>{say("Question {n} of {total}", { n: intro.index + 1, total: intro.total })}</h2>
        <p style={{ margin: 0 }}>{say("Watch the class screen")}</p>
      </div>
    );
  }
  return (
    <div className="gl-intro gl-in">
      <h2>{say("Question {n} of {total}", { n: intro.index + 1, total: intro.total })}</h2>
      <div className="n" aria-live="polite">{left || "…"}</div>
      <p style={{ margin: 0 }}>{say("Get ready")}</p>
    </div>
  );
}
