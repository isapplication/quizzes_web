"use client";

import { type CSSProperties, type ReactNode, useId, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import "@/theme/cube-lines.css";

/**
 * Where the student is: "result" while the last answer's result shows, "done" once they have been through every question
 * (the board is then simply shown for as long as it is open), "closed" once their time is up.
 */
export type PieceStage = "question" | "result" | "done" | "closed";

/**
 * The bar beside a question in a payoff where students place what they earn (Cube Lines, Tower teams): what they hold, how
 * far the next one is, and the way to the board, which opens in a dialog over the question so that their place is kept.
 * Every word comes from the game; {@code children} draws its board, told whether there are still questions to answer.
 */
export function PiecePhoneBar({ stage, held, percent, next, brought, closed, title, open: openLabel, ready, goal, clock = true, children }: {
  stage: PieceStage; held: string; percent: number; next: string;
  /** What the last answer brought, said while its result shows. */
  brought: string;
  closed: string; title: string; open: string;
  /** They hold a piece, so the way to the board is the main button. */
  ready: boolean;
  /** Played alone: the goal and how far it is. */
  goal?: string;
  /** Whether a round's clock runs on while the board is open. */
  clock?: boolean;
  children: (more: boolean) => ReactNode;
}) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  if (stage === "closed") return <div className="cu"><div className="cu-bar"><span className="cu-pill">{held}</span></div><p className="cu-said" role="status">{closed}</p></div>;
  if (stage === "done") return <div className="cu gl-card cu-inline"><h2>{title}</h2>{goal && <p className="cu-goal"><b>{goal}</b></p>}{children(false)}</div>;
  return (
    <div className="cu">
      <div className="cu-bar">
        <span className="cu-pill">{held}</span>
        {goal && <span className="cu-pill">{goal}</span>}
        <span className="cu-next">
          <span id={titleId + "next"}>{next}</span>
          <span className="cu-meter" role="progressbar" aria-labelledby={titleId + "next"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} style={{ "--p": percent + "%" } as CSSProperties}><i /></span>
        </span>
        <button type="button" className={(ready ? "gl-btn" : "gl-quiet") + " cu-go"}
                onClick={() => { setOpen(true); requestAnimationFrame(() => ref.current?.showModal()); }}>
          {openLabel}
        </button>
      </div>
      {/* Always there, so that what an answer brought is read out as it is filled in. */}
      <p className="cu-gain" role="status">{stage === "result" ? brought : ""}</p>
      <dialog ref={ref} className="dialog cu-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}>
        {open && (
          <div className="dialog-body">
            <div className="cu-dialog-top">
              <h1 id={titleId}>{title}</h1>
              <form method="dialog"><button className="btn btn-light" autoFocus>{say("Back to the questions")}</button></form>
            </div>
            {goal && <p className="cu-goal"><b>{goal}</b></p>}
            {clock && <p>{say("The clock keeps running while you are here.")}</p>}
            {children(true)}
          </div>
        )}
      </dialog>
    </div>
  );
}
