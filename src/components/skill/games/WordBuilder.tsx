"use client";

import type { WordBuilderFeedback, WordBuilderLevel, WordBuilderWork } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

const drumName = (at: number, say: Say) => [say("Word start"), say("Root"), say("Ending")][at];
const meanings = (parts: string[], { means }: WordBuilderLevel, say: Say) =>
  parts.filter((part) => means[part]).map((part) => say("“{part}” means {meaning}", { part, meaning: means[part] })).join(", ");

export const wordBuilder: SkillKit<WordBuilderLevel, WordBuilderWork, WordBuilderFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/wordBuilder")).openWordBuilder,
  begin: ({ parts }, tries) => ({ parts: tries.at(-1)?.work.parts ?? parts.map(() => null) }),
  checkLabel: (say) => say("Check the word"),
  missing: ({ parts }, _, say) => (parts.includes(null) ? say("Choose one part on every drum first.") : null),
  toSend: ({ parts }) => ({ parts }),
  told(check, { parts }, level, say) {
    const word = parts.join("");
    const chosen = parts.filter((part) => part !== null);
    if (check.solved) return say("{word}: {meaning}. {parts}.", { word, meaning: level.meaning, parts: meanings(chosen, level, say) });
    const { hint } = check.feedback;
    return sentences(
      say("“{word}” does not mean “{meaning}”.", { word, meaning: level.meaning }),
      hint?.kind === "right" && say("Hint: right parts so far: {n} of 3.", { n: hint.count }),
      hint?.kind === "drum" && say("Hint: look at this drum again: {drum}. {parts}.", { drum: drumName(hint.at, say), parts: meanings(level.parts[hint.at], level, say) }),
    );
  },
  Controls: ({ level, work: { parts }, change, isLocked, say }) => (
    <>
      {level.parts.map((choices, drum) => (
        <div key={drum} className="sk-row" role="group" aria-label={drumName(drum, say)}>
          <span className="sk-name">{drumName(drum, say)}</span>
          {choices.map((part) => (
            <SkButton key={part} isLocked={isLocked} isPressed={parts[drum] === part} onPress={() => change({ parts: parts.map((p, at) => (at === drum ? part : p)) })}><span dir="ltr">{part}</span></SkButton>
          ))}
        </div>
      ))}
    </>
  ),
  Picture: ({ level, work: { parts } }) => (
    <div className="sk-word">
      <p>{level.meaning}</p>
      <p className="sk-drums" dir="ltr" lang="en">{parts.map((part, at) => <b key={at}>{part ?? "…"}</b>)}</p>
    </div>
  ),
};
