"use client";

import type { TimeOrderFeedback, TimeOrderLevel, TimeOrderWork } from "@/lib/skill3d/levels";
import { type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

/** The order after the chosen board changed places with its neighbour. */
export function moved({ order, chosen }: TimeOrderWork, by: 1 | -1): TimeOrderWork {
  const to = chosen + by;
  if (to < 0 || to >= order.length) return { order, chosen };
  const next = [...order];
  [next[chosen], next[to]] = [next[to], next[chosen]];
  return { order: next, chosen: to };
}

export const timeOrder: SkillKit<TimeOrderLevel, TimeOrderWork, TimeOrderFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/timeOrder")).openTimeOrder,
  begin: ({ events }, tries) => ({ order: tries.at(-1)?.work.order ?? events.map((_, i) => i), chosen: 0 }),
  checkLabel: (say) => say("Check the order"),
  toSend: ({ order }) => ({ order }),
  now: ({ order, chosen }, { events }, say) => say("{name}: place {n} of {total}.", { name: events[order[chosen]].name, n: chosen + 1, total: order.length }),
  told(check, { order }, { events }, say) {
    const { right, inPlace, hint, dates } = check.feedback;
    if (check.solved) return say("Right order, from {first} to {last}.", { first: `${events[order[0]].name} (${dates?.[0] ?? ""})`, last: `${events[order.at(-1)!].name} (${dates?.at(-1) ?? ""})` });
    return sentences(
      say("Boards in the right place: {n} of {total}.", { n: right, total: order.length }),
      inPlace?.some(Boolean) && !hint && say("Hint: each board that is in its place is marked."),
      hint && say("Hint: “{older}” is older than “{newer}”.", { older: hint.older, newer: hint.newer }),
    );
  },
  Controls: ({ level, work, change, isLocked, say }) => (
    <>
      <p className="sk-sum">{level.events[work.order[work.chosen]].name}</p>
      <div className="sk-row">
        <SkButton isLocked={isLocked || work.chosen === 0} onPress={() => change({ ...work, chosen: work.chosen - 1 })}>{say("Board above")}</SkButton>
        <SkButton isLocked={isLocked || work.chosen === work.order.length - 1} onPress={() => change({ ...work, chosen: work.chosen + 1 })}>{say("Board below")}</SkButton>
        <SkButton isLocked={isLocked || work.chosen === 0} onPress={() => change(moved(work, -1))}>{say("Move the board up")}</SkButton>
        <SkButton isLocked={isLocked || work.chosen === work.order.length - 1} onPress={() => change(moved(work, 1))}>{say("Move the board down")}</SkButton>
      </div>
    </>
  ),
  Picture({ level: { events }, work: { order, chosen }, tries, isSolved, say }) {
    const last = tries.at(-1);
    // The marks belong to the order that was checked; a board that has moved since loses its mark.
    const isMarked = (place: number) => isSolved || (last?.feedback.inPlace?.[place] === true && last.work.order[place] === order[place]);
    return (
      <ol className="sk-boards" aria-label={say("The oldest is at the top")}>
        {order.map((event, place) => (
          <li key={event} aria-current={place === chosen || undefined} className={isMarked(place) ? "is-right" : ""}>
            <span>{events[event].name}</span>
            {isSolved && last?.feedback.dates && <b>{last.feedback.dates[place]}</b>}
            {!isSolved && isMarked(place) && <b>{say("in its place")}</b>}
          </li>
        ))}
      </ol>
    );
  },
};
