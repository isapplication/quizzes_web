"use client";

import { ArrowUp, CornerUpLeft, CornerUpRight, MoveUp } from "lucide-react";
import type { ReactNode } from "react";
import type { CubePathFeedback, CubePathLevel, CubePathWork, PathCard } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

const ICONS: Partial<Record<PathCard, ReactNode>> = {
  F: <ArrowUp aria-hidden="true" />, L: <CornerUpLeft aria-hidden="true" />, R: <CornerUpRight aria-hidden="true" />, J: <MoveUp aria-hidden="true" />,
};

function cardName(card: PathCard, say: Say): string {
  switch (card) {
    case "F": return say("Forward");
    case "L": return say("Turn left");
    case "R": return say("Turn right");
    case "J": return say("Jump");
    default: return say("Repeat {n} times", { n: card });
  }
}

const heightAt = ({ map }: CubePathLevel, across: number, down: number) => { const mark = map[down]?.[across]; return mark === undefined || mark === "." ? null : Number(mark); };

function focusBefore(button: HTMLButtonElement) {
  const card = button.closest("li");
  (card?.previousElementSibling?.querySelector("button") ?? card?.parentElement)?.focus();
}

export const cubePath: SkillKit<CubePathLevel, CubePathWork, CubePathFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/cubePath")).openCubePath,
  begin: (_, tries) => ({ cards: tries.at(-1)?.work.cards ?? [] }),
  refuses: (after, _, { most }, say) => (after.cards.length > most ? say("Your list is full. Press a card in the list to take it out.") : null),
  checkLabel: (say) => say("Run"),
  missing: ({ cards }, _, say) => (cards.length === 0 ? say("Add a card first.") : null),
  toSend: ({ cards }) => ({ cards }),
  now: ({ cards }, { most }, say) => say("Cards: {n} of {total}.", { n: cards.length, total: most }),
  told(check, { cards }, { stars }, say) {
    const { stoppedAt, obstacle, collected, atFlag, hint } = check.feedback;
    if (check.solved) return say("The rover is at the flag with every star. Cards used: {n}.", { n: cards.length });
    const why = obstacle === "edge" ? say("There is no block in front of the rover.")
      : obstacle === "height" ? say("The next block is not at the same height. Forward needs level ground.")
        : obstacle === "jump" ? say("Jump goes exactly one step up or down.") : null;
    const stopped = stoppedAt !== undefined && stoppedAt !== null && cards[stoppedAt];
    return sentences(
      stopped && say("The rover stopped at card {n}: {card}.", { n: stoppedAt + 1, card: cardName(stopped, say) }),
      stopped ? why : atFlag ? say("The rover is at the flag, but a star is missing.") : say("The cards ended before the flag."),
      stars.length > 0 && say("Stars: {n} of {total}.", { n: collected, total: stars.length }),
      hint?.kind === "read-aloud" && say("Hint: read your cards aloud and move a finger on the picture."),
      hint?.kind === "first-card" && say("Hint: a good list starts with this card: {card}.", { card: cardName(hint.card, say) }),
    );
  },
  Controls: ({ level, work: { cards }, change, isLocked, say }) => (
    <>
      <div className="sk-row" role="group" aria-label={say("Add a card")}>
        {level.cards.map((card) => <SkButton key={card} isLocked={isLocked} onPress={() => change({ cards: [...cards, card] })}>{ICONS[card]}{cardName(card, say)}</SkButton>)}
      </div>
      <ol className="sk-cards" tabIndex={-1} aria-label={say("Your cards")}>
        {cards.map((card, at) => (
          <li key={at}><SkButton isLocked={isLocked} label={say("Take out card {n}: {card}", { n: at + 1, card: cardName(card, say) })} onPress={(button) => {
            // Taking a card out moves the later ones up, so only the last one takes its button with it.
            if (at === cards.length - 1) focusBefore(button);
            change({ cards: cards.filter((_, i) => i !== at) });
          }}>{at + 1}. {ICONS[card] ?? card + "×"}</SkButton></li>
        ))}
        {cards.length === 0 && <li className="sk-none">{say("Your list is empty.")}</li>}
      </ol>
    </>
  ),
  Picture({ level, say }) {
    const down = level.map.length, across = Math.max(...level.map.map((row) => row.length));
    const isStar = (x: number, y: number) => level.stars.some(([a, b]) => a === x && b === y);
    const isFlag = (x: number, y: number) => level.flag[0] === x && level.flag[1] === y;
    const rows = level.map.map((row, y) => [...row].map((mark, x) => (mark === "." ? say("sea") : mark + (isStar(x, y) ? " " + say("star") : "") + (isFlag(x, y) ? " " + say("flag") : ""))).join(", ")).join("; ");
    return (
      <svg viewBox={`-3 -3 ${across * 40 + 6} ${down * 40 + 6}`} className="sk-svg" role="img" aria-label={say("Map with the height of each block. The rover starts at the first block and looks right. {rows}.", { rows })}>
        {level.map.flatMap((_, y) => Array.from({ length: across }, (_x, x) => {
          const height = heightAt(level, x, y);
          return height !== null && (
            <g key={x + "," + y} transform={`translate(${x * 40} ${y * 40})`}>
              <rect className={"sk-block is-h" + height} width="38" height="38" rx="5" />
              <text className="is-small" x="5" y="14">{height}</text>
              {isStar(x, y) && <path className="sk-star" d="M20 11 l2.9 6 6.6.8 -4.9 4.5 1.3 6.5 -5.9 -3.2 -5.9 3.2 1.3 -6.5 -4.9 -4.5 6.6 -.8 Z" />}
              {isFlag(x, y) && <path className="sk-flag" d="M14 32 V10 L30 16 14 22" />}
              {x === 0 && y === 0 && <path className="sk-rover" d="M10 12 L30 22 10 32 Z" />}
            </g>
          );
        }))}
      </svg>
    );
  },
};
