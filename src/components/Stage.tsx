"use client";

import { type CSSProperties, useEffect, useState } from "react";
import type { Band } from "@/lib/gameLook";
import type { Key } from "@/lib/i18n";
import { AnswerShape, shapeName, shapeNumber } from "./AnswerShape";
import { MathText } from "./MathText";
import { Picture } from "./Picture";
import { textSpeech } from "@/lib/math";
import { type ShownPicture, visibleText } from "@/lib/media";
import { useSay } from "@/lib/say";

/** One answer option in the school's answer colours, always with its shape and text (never colour alone). */
export function AnswerTile({
  index,
  text,
  onClick,
  disabled,
  state,
  count,
  picture,
  keyNumber,
}: {
  index: number;
  text: string;
  onClick?: () => void;
  disabled?: boolean;
  /** The number key that picks this answer (Part item A1): shown only on devices with a keyboard and a mouse. */
  keyNumber?: number;
  state?: "correct" | "wrong" | "chosen" | "dim";
  count?: number;
  /** An answer can be a picture, with or without text (wave2-plan.md part 2f). */
  picture?: ShownPicture | null;
}) {
  const say = useSay();
  const n = shapeNumber(index);
  return (
    <button
      type="button"
      className={"answer-tile " + (state ?? "")}
      style={{ background: `var(--a${n})`, color: `var(--a${n}-text)` }}
      onClick={onClick}
      disabled={disabled || !onClick}
      aria-pressed={state === "chosen"}
      aria-keyshortcuts={onClick && !disabled && keyNumber !== undefined ? String(keyNumber) : undefined}
    >
      {keyNumber !== undefined && <span className="gl-key" aria-hidden="true">{keyNumber}</span>}
      <AnswerShape index={index} size={34} color="currentColor" />
      {picture && <Picture picture={picture} className="answer-picture" />}
      {(!picture || visibleText(text, picture)) && <span className="answer-text"><MathText text={text} /></span>}
      {state === "correct" && <span className="answer-mark">{say("✓ Correct")}</span>}
      {count !== undefined && <span className="answer-count">{count}</span>}
    </button>
  );
}

/** Seconds left until `closesAt` on the game server's clock, updated 10 times a second. */
export function useCountdown(closesAt: number | null, serverNow: () => number): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!closesAt) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((closesAt - serverNow()) / 1000)));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [closesAt, serverNow]);
  return left;
}

/**
 * An answer in a live game, drawn in the game's look (game-looks.css): always its colour, its shape and its text, so
 * colour is never the only cue. After the question closes it shows how many chose it and marks the right one.
 */
export function GameTile({ index, text, onClick, state, count, share, picture, keyNumber }: {
  index: number;
  text: string;
  /** An answer can be a picture, with or without text (wave2-plan.md part 2f). It keeps its shape and colour. */
  picture?: ShownPicture | null;
  onClick?: () => void;
  /** {@code crossed}: crossed out by the player's Cross out power-up (gap 6): shown in place, not to be picked. */
  state?: "correct" | "dim" | "chosen" | "crossed";
  count?: number;
  /** Results: this answer's bar, 0 to 100 against the most chosen (the count says the number). */
  share?: number;
  /** The number key that picks this answer (Part item A1): shown only on devices with a keyboard and a mouse. */
  keyNumber?: number;
}) {
  const said = textSpeech(text) || picture?.alt || "";
  const say = useSay();
  const named = say.known(shapeName(index)) + ": " + said;
  const label = (state === "correct" ? say("{label}, the right answer", { label: named })
    : state === "crossed" ? say("{label}, crossed out", { label: named }) : named)
    + (count !== undefined ? ", " + say("{n} chose it", { n: count }) : "");
  return (
    <button type="button" className={"gl-tile" + (state === "dim" ? " is-dim" : state === "chosen" ? " is-chosen" : state === "crossed" ? " is-crossed" : "")}
            data-n={shapeNumber(index)} style={{ "--i": index } as CSSProperties} onClick={onClick} disabled={!onClick}
            aria-label={say.known(label)} aria-pressed={onClick ? state === "chosen" : undefined}
            aria-keyshortcuts={onClick && keyNumber !== undefined ? String(keyNumber) : undefined}>
      {keyNumber !== undefined && <span className="gl-key" aria-hidden="true">{keyNumber}</span>}
      <span className="gl-shape"><AnswerShape index={index} color="currentColor" /></span>
      {picture && <Picture picture={picture} className="gl-tile-picture" />}
      {text && (!picture || visibleText(text, picture)) && <span className="gl-tile-text"><MathText text={text} /></span>}
      {count !== undefined && <span className="gl-count">{count}</span>}
      {share !== undefined && <span className="gl-tile-bar" aria-hidden="true"><span style={{ width: share + "%" }} /></span>}
      {state === "correct" && <span className="gl-mark" aria-hidden="true">✓ {say("Correct")}</span>}
    </button>
  );
}

/**
 * A multi-select answer in a live game: the tile is the checkbox's label, so a tap, Space or a screen reader all toggle
 * it. The tick box and the shape show the choice, never colour alone.
 */
export function GameCheckTile({ index, text, checked, onChange, disabled, picture }: {
  index: number;
  text: string;
  picture?: ShownPicture | null;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const say = useSay();
  return (
    <label className={"gl-tile gl-check" + (checked ? " is-chosen" : "")} data-n={shapeNumber(index)}
           style={{ "--i": index } as CSSProperties}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
             aria-label={say.known(shapeName(index)) + ": " + (textSpeech(text) || picture?.alt || "")} />
      <span className="gl-shape"><AnswerShape index={index} color="currentColor" /></span>
      {picture && <Picture picture={picture} className="gl-tile-picture" />}
      {text && (!picture || visibleText(text, picture)) && <span className="gl-tile-text"><MathText text={text} /></span>}
    </label>
  );
}

/** The question's countdown in the family's style: a ring (K–5), segments (6–8) or a thin line (9–12). */
export function GameTimer({ band, openedAt, closesAt, serverNow }: {
  band: Band;
  openedAt: number;
  closesAt: number;
  serverNow: () => number;
}) {
  const [fraction, setFraction] = useState(1);
  const left = useCountdown(closesAt, serverNow);
  useEffect(() => {
    const tick = () => setFraction(Math.max(0, Math.min(1, (closesAt - serverNow()) / Math.max(1, closesAt - openedAt))));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [openedAt, closesAt, serverNow]);
  const low = fraction < 0.25 ? " low" : "";
  const say = useSay();
  const a11y = { role: "timer", "aria-label": say(left === 1 ? "{n} second left" : "{n} seconds left", { n: left }) };
  if (band === "m68") {
    const lit = Math.ceil(fraction * 10);
    return (
      <div className={"gl-seg" + low} {...a11y}>
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < lit ? "" : "off"} />)}
        <span aria-hidden="true">{left}</span>
      </div>
    );
  }
  if (band === "h912") {
    return (
      <div className={"gl-line" + low} {...a11y}>
        <div className="bar"><div style={{ width: `${fraction * 100}%` }} /></div>
        <span aria-hidden="true">0:{String(left).padStart(2, "0")}</span>
      </div>
    );
  }
  return (
    <div className={"gl-ring" + low} {...a11y}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="track" cx="18" cy="18" r="15.9" fill="none" strokeWidth="3.2" />
        <circle className="left" cx="18" cy="18" r="15.9" fill="none" strokeWidth="3.2" pathLength={100}
                strokeDasharray="100" strokeDashoffset={100 - fraction * 100} />
      </svg>
      <span aria-hidden="true">{left}</span>
    </div>
  );
}

/**
 * New gaps run N30: true once the window has scrolled more than a few pixels down, false again once it is back
 * near the top — for a floating "back to the teacher's slide" button on a tall Lecture slide (a long passage or
 * a big picture can push the live slide below the fold while the student reads).
 */
export function useScrolledAway(threshold = 80): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    function onScroll() {
      setAway(window.scrollY > threshold);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return away;
}

/** New gaps run N30: shown only once the student has scrolled away; jumps back to the top of the slide. */
export function JumpToSlideButton({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const away = useScrolledAway();
  if (!away) return null;
  return (
    <button type="button" className="btn btn-light jump-to-slide"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      {t("jumpToSlide")}
    </button>
  );
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/**
 * A team in a team game: its colour (from the school's theme) and always its name (or number), so colour is never the
 * only cue. {@code name}: the team's name (Wave 2d); a game from before names shows "Team 2".
 */
export function TeamBadge({ team, name, big = false }: { team: number; name?: string | null; big?: boolean }) {
  const say = useSay();
  return <span className={"team-badge team-" + team + (big ? " big" : "")}>{name || say("Team {team}", { team })}</span>;
}

/** The team-talk pauses a teacher can choose (seconds; 0 is none). */
export const TEAM_TALK_SECONDS = [0, 5, 10, 15];

export type GameModeValue = "CLASSIC" | "TEAM" | "ACCURACY" | "LECTURE" | "UNPLUGGED" | "TILE_BOARD" | "HOW_SURE" | "OWN_PACE" | "BUILD" | "RELAY" | "EXPLORE"
  | "MONSTER_BRAWL" | "LASER_TAG" | "CHEST_QUEST" | "CODE_BREAKER" | "GEM_RUSH" | "FOSSIL_HUNT" | "STRIKE_SHIELD" | "TRUST_NO_ONE";

/**
 * The Combat games, which a school switches on and each student consents to (consent-gated-games-plan.md C2 and C5).
 * Strike and Shield (C5) is one of them: the school's one Combat switch and the student's one Combat consent cover
 * it, so no second yes is asked of a family.
 */
export const COMBAT_MODES: GameModeValue[] = ["MONSTER_BRAWL", "LASER_TAG", "STRIKE_SHIELD"];

/**
 * The three collect-and-take games (consent-gated-games-plan.md C3), behind their own school switch and their own
 * consent. A student holds gold, credits or gems; a take is never aimed at a classmate and never names one.
 */
export const TAKE_MODES: GameModeValue[] = ["CHEST_QUEST", "CODE_BREAKER", "GEM_RUSH"];

/**
 * The deduction games (consent-gated-games-plan.md C4, C6), behind their own school switch and their own consent. Each
 * round the game deals a card: the "Trickster" in Fossil Hunt, the "Decoy" in Trust No One. A guess or a vote names a
 * dinosaur or an alias, never a classmate.
 */
export const DEDUCTION_MODES: GameModeValue[] = ["FOSSIL_HUNT", "TRUST_NO_ONE"];

/**
 * The game modes a teacher can host (wave2-contract.md, build-together-plan.md B16). Each card says what the mode
 * trains, its ideal time and how many play, because a teacher choosing one is deciding how to teach the next ten
 * minutes, not picking a name. The three modes that allow a Confidence bet say so, so the setting below the list is
 * found rather than stumbled on.
 */
export const GAME_MODES: { value: GameModeValue; label: string; trains: string; time: string; players: string; text: string }[] = [
  {
    value: "CLASSIC", label: "Classic", trains: "Quick recall", time: "5–15 min", players: "1–200 players",
    text: "Everyone plays alone, and faster right answers score more. "
      + "Use it to revise ground the class has already covered, or to end a lesson on a high. "
      + "Players can back an answer with a Confidence bet.",
  },
  {
    value: "TEAM", label: "Team", trains: "Reasoning out loud", time: "10–20 min", players: "2–6 teams, 4–200 players",
    text: "Players join even teams and a team scores its members' average, so the quiet "
      + "ones count. Use it when you want them arguing a method, or when devices are short — one per team is enough. "
      + "Teams can back an answer with a Confidence bet.",
  },
  {
    value: "RELAY", label: "Team relay", trains: "Talking it through, listening", time: "10–20 min", players: "2–6 teams, 4–200 players",
    text: "Each player holds only some of a question's answers, so a team must talk to find the right one. "
      + "The team has one answer, the first pressed, and every member scores it. One device per player.",
  },
  {
    value: "ACCURACY", label: "Accuracy", trains: "Care over speed", time: "10–25 min", players: "1–200 players",
    text: "No timer, every right answer scores the same, and you close each question when the "
      + "class is ready. Use it for new or hard material, and for students the clock rattles. "
      + "Players can back an answer with a Confidence bet.",
  },
  {
    value: "LECTURE", label: "Lecture", trains: "Checking understanding", time: "2–10 min", players: "1–200 players",
    text: "Nothing at stake: no timer, no points, no leaderboard. "
      + "Use it in the middle of explaining something, to decide whether to move on or teach it again.",
  },
  {
    value: "UNPLUGGED", label: "Unplugged", trains: "Whole-class reasoning", time: "5–15 min", players: "The whole class, no student devices",
    text: "The class talks each question over and you tap their answer on this screen. "
      + "Use it when devices are away, broken or simply not needed.",
  },
  {
    value: "TILE_BOARD", label: "Tile Board", trains: "Talking it through, as a team", time: "10–25 min", players: "2–6 teams, no student devices",
    text: "Teams take turns to choose a numbered tile, and the question behind it opens on this screen. "
      + "Later turns are worth more, so no team is out of it early. "
      + "Use it when devices are away and you want teams rather than one class answer.",
  },
  {
    value: "HOW_SURE", label: "How sure are we?", trains: "Judging how sure you are, as a team", time: "10–25 min", players: "2–6 teams, 4–200 players",
    text: "Teams talk each question over, vote on one answer and say how sure they are: Maybe, Yes or Totally. "
      + "A sure and right team climbs furthest; a sure and wrong team slips back. Best for grades 6 to 12.",
  },
  {
    value: "OWN_PACE", label: "Own-pace round", trains: "Practice at your own speed", time: "2–10 min", players: "1–200 players",
    text: "Everyone goes through the quiz at their own speed against one class clock. A question missed or passed comes back after a few others, "
      + "for half the points. Use it for revision, when the class knows different things.",
  },
  {
    value: "BUILD", label: "Build Together", trains: "Teamwork and talking it through", time: "10–20 min",
    players: "2–6 teams, 4–200 players",
    text: "Teams earn blocks for right answers and build a skyline towards one class goal. "
      + "Wrong answers never take blocks away, there is no timer, and every team ends with a badge. "
      + "Great for younger classes: one device per team is enough.",
  },
  {
    value: "EXPLORE", label: "2D World", trains: "Active recall on the move", time: "10–20 min", players: "1–200 players",
    text: "Players move an avatar through a tile-based map. Locked doors trigger a question for the whole class — "
      + "answer correctly and the door opens. First player to reach the exit ends the game. No timer, ranked.",
  },
  {
    value: "MONSTER_BRAWL", label: "Monster Brawl", trains: "Quick recall, as one class", time: "10–20 min",
    players: "1–200 players",
    text: "The whole class takes on one cartoon monster the game makes up: right answers take its energy down, and "
      + "nobody plays against a classmate. Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "LASER_TAG", label: "Laser Tag", trains: "Teamwork under a clock", time: "10–20 min",
    players: "2–6 teams, 4–200 players",
    text: "Teams light targets on their own board with right answers. Nobody is tagged and nobody is out, so no student "
      + "is held up to the class. Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "CHEST_QUEST", label: "Chest Quest", trains: "Quick recall, with a little luck", time: "10–20 min",
    players: "1–200 players",
    text: "Every right answer opens one of three chests of gold. A chest can be a take, which collects a little from "
      + "the whole class at once and never names anyone. A wrong answer loses nothing. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "CODE_BREAKER", label: "Code Breaker", trains: "Quick recall, with a guess", time: "10–20 min",
    players: "1–200 players",
    text: "Every right answer earns credits and one guess at a three-button code. The right code is a take, shared out "
      + "across the whole class, and a wrong guess costs nothing. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "GEM_RUSH", label: "Gem Rush", trains: "Quick recall, and a choice", time: "10–20 min",
    players: "1–200 players",
    text: "After every right answer a player chooses: collect gems, put up a shield, or take a little from the whole "
      + "class. No player is ever named as giving or taking. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "STRIKE_SHIELD", label: "Strike and Shield", trains: "Quick recall, and a choice under a clock",
    time: "10\u201320 min", players: "2\u20136 teams, 4\u2013200 players",
    text: "Every team stands behind a wall of blocks. A right answer earns one pick: strike, which takes a block off "
      + "every other team's wall at once, or shield your own. No player is ever aimed at, a knocked-down wall goes "
      + "straight back up, and no strike touches anybody's score. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "FOSSIL_HUNT", label: "Fossil Hunt", trains: "Quick recall, and reasoning from a clue", time: "10–20 min",
    players: "1–200 players",
    text: "Every right answer is a dig for fossils. Each round the game gives every player a dinosaur name and deals "
      + "one or a few of them a Trickster card; the class reads the dig site and guesses which dinosaur holds it. "
      + "A guess names a dinosaur, never a classmate, and stays secret until the round ends. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
  {
    value: "TRUST_NO_ONE", label: "Trust No One", trains: "Quick recall, and weighing a hint", time: "10\u201320 min",
    players: "4\u2013200 players, in crews of 4 to 6",
    text: "Each round the game puts every player in a small crew under an alias and deals one player in each crew a Decoy "
      + "card. Players can share a hint with their crew, and at the end of the round vote on which alias holds the Decoy. "
      + "A vote names an alias, never a classmate, stays secret until the reveal, and a wrong vote costs nothing. "
      + "Your school switches these games on, and each student says yes before they join.",
  },
];

/** Nobody joins these games: the classroom screen is the only device, and answers are tapped on it. */
export const SCREEN_ONLY_MODES: GameModeValue[] = ["UNPLUGGED", "TILE_BOARD"];

/** Players may add a boost to their answers in these modes (Confidence). */
export const CONFIDENCE_MODES: GameModeValue[] = ["CLASSIC", "TEAM", "ACCURACY"];
