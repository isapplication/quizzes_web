"use client";

import { type DragEvent, useId, useRef, useState } from "react";
import { ImageBox } from "@/components/ImageQuestion";
import { type DiagramLabel, LIMITS, type QuestionImage } from "@/lib/questionTypes";
import { allPlaced, answerOf, labelOn, nonePlaced, place, rightOnSpot, unplace } from "@/lib/labelDiagram";
import { middleSpot, nudge } from "@/lib/keyNudge";
import { useSay } from "@/lib/say";

/**
 * Gap 7, label a diagram: the teacher's spots on the picture, the player's form (put each label on its numbered spot)
 * and the picture with the right labels after the question closes. Spots are shares of the picture's width and height,
 * so they sit in the same place on every screen. Every action has a button in reading order (the spot list and the
 * label bank); the markers on the picture are a pointer shortcut to the same buttons.
 */

type Variant = "game" | "stage";
const submitClass = (v: Variant) => (v === "game" ? "gl-btn gl-btn-big" : "btn btn-primary activity-check");
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const pct = (v: number) => Math.round(v * 100);
const at = (x: number, y: number) => ({ left: x * 100 + "%", top: y * 100 + "%" });

/**
 * The editor (gap 7): click the picture to add a spot (up to 8), drag its number to move it, and type the label that
 * belongs there. The across and down fields are the keyboard way to place a spot.
 */
export function LabelSpotEditor({ image, labels, onChange }: {
  image: QuestionImage;
  labels: DiagramLabel[];
  onChange: (labels: DiagramLabel[]) => void;
}) {
  const say = useSay();
  const box = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const full = labels.length >= LIMITS.maxLabels;

  function point(e: { clientX: number; clientY: number }) {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return null;
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
  }
  function set(i: number, patch: Partial<DiagramLabel>) {
    onChange(labels.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  }
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div ref={box} className="qimg-target" onClick={(e) => {
        if ((e.target as HTMLElement).closest("button") || full) return;
        const p = point(e);
        if (p) onChange([...labels, { text: "", x: p.x, y: p.y }]);
      }}>
        <ImageBox image={image}>
          {labels.map((l, i) => (
            <button key={i} type="button" className={"qimg-handle dg-handle" + (active === i ? " dragging" : "")} style={at(l.x, l.y)}
                    aria-label={say("Spot {n}{text}: drag or use the arrow keys to move, or use its fields", { n: i + 1, text: l.text.trim() ? ", " + l.text.trim() : "" })}
                    onKeyDown={(e) => { const p = nudge(e.key, e.shiftKey, l); if (p) { e.preventDefault(); set(i, p); } }}
                    onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); setActive(i); } }}
                    onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) { const p = point(e); if (p) set(i, p); } }}
                    onLostPointerCapture={() => setActive(null)}>{i + 1}</button>
          ))}
        </ImageBox>
      </div>
      <p className="hint" style={{ margin: 0 }}>
        {full ? say("{maxLabels} spots: remove one to add another.", { maxLabels: LIMITS.maxLabels }) : say("Click the picture where a label belongs to add a spot ({minLabels} to {maxLabels}).", { minLabels: LIMITS.minLabels, maxLabels: LIMITS.maxLabels })}
        {" "}{say("Players see the numbered spots and your labels mixed up, and put each label on its spot.")}</p>
      {!full && (
        <div className="row">
          <button type="button" className="btn btn-light btn-sm"
                  onClick={() => onChange([...labels, { text: "", ...middleSpot(labels.length) }])}>{say("Add a spot in the middle")}</button>
        </div>
      )}
      {labels.map((l, i) => (
        <fieldset key={i} className="area-fields dg-fields">
          <legend>{say("Spot {n}", { n: i + 1 })}</legend>
          <SpotText value={l.text} onChange={(text) => set(i, { text })} />
          <SpotNumber label={say("Across (%)")} value={l.x} onChange={(x) => set(i, { x })} />
          <SpotNumber label={say("Down (%)")} value={l.y} onChange={(y) => set(i, { y })} />
          <button type="button" className="btn btn-light" onClick={() => onChange(labels.filter((_, k) => k !== i))}>{say("Remove")}</button>
        </fieldset>
      ))}
    </div>
  );
}

function SpotText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const say = useSay();
  const id = useId();
  return (
    <span className="field dg-label-field">
      <label htmlFor={id}>{say("Label")}</label>
      <input id={id} type="text" maxLength={LIMITS.label} value={value} placeholder={say("e.g. Root")} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

function SpotNumber({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const say = useSay();
  const id = useId();
  return (
    <span className="field">
      <label htmlFor={id}>{say.known(label)}</label>
      <input id={id} type="number" min={0} max={100} step={1} value={pct(value)}
             onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) onChange(clamp01(v / 100)); }} />
    </span>
  );
}

/** What players get: the numbered spots, and the labels in the game's (or attempt's) shuffle. */
export interface DiagramShown {
  spots: { x: number; y: number }[];
  labels: string[];
}

/**
 * The player's form: choose a label, then its spot. A spot with a label on it takes the chosen label and the two swap;
 * choosing a filled spot with nothing chosen picks its label up, and choosing that spot again sends it back to the
 * labels. Mouse users may also drag a label onto a spot. Sends each shown label's place to its spot.
 */
export function DiagramForm({ image, data, onSubmit, busy = false, variant }: {
  image: QuestionImage;
  data: DiagramShown;
  onSubmit: (categories: Record<number, number>) => void;
  busy?: boolean;
  variant: Variant;
}) {
  const say = useSay();
  const id = useId();
  const [placed, setPlaced] = useState<number[]>(() => nonePlaced(data.labels.length));
  const [chosen, setChosen] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const dragged = useRef<number | null>(null);
  const done = allPlaced(placed);
  const bank = data.labels.map((_, i) => i).filter((i) => placed[i] < 0);

  function announce(text: string) {
    // Cleared first, so the same words twice in a row are still read out.
    setSaid("");
    window.setTimeout(() => setSaid(text), 50);
  }
  function chooseLabel(label: number) {
    if (busy) return;
    if (chosen === label) { setChosen(null); announce(say("{word} put down.", { word: data.labels[label] })); return; }
    setChosen(label);
    announce(say("{word} chosen. Now choose its spot.", { word: data.labels[label] }));
  }
  function chooseSpot(spot: number) {
    if (busy) return;
    const there = labelOn(placed, spot);
    if (chosen === null) {
      if (there < 0) { announce(say("Spot {n} is empty. Choose a label first.", { n: spot + 1 })); return; }
      setChosen(there);
      announce(say("{word} picked up from spot {n}. Choose another spot, or spot {n} again to send it back.", { word: data.labels[there], n: spot + 1 }));
      return;
    }
    if (there === chosen) {
      setPlaced(unplace(placed, chosen));
      announce(say("{word} sent back to the labels.", { word: data.labels[chosen] }));
    } else {
      setPlaced(place(placed, chosen, spot));
      announce(say("{word} on spot {n}.", { word: data.labels[chosen], n: spot + 1 })
        + (there >= 0 ? " " + say("{word} swapped out.", { word: data.labels[there] }) : ""));
    }
    setChosen(null);
  }
  function drop(e: DragEvent, spot: number) {
    e.preventDefault();
    const label = dragged.current;
    dragged.current = null;
    if (label === null || busy) return;
    const there = labelOn(placed, spot);
    setPlaced(place(placed, label, spot));
    setChosen(null);
    announce(say("{word} on spot {n}.", { word: data.labels[label], n: spot + 1 })
      + (there >= 0 && there !== label ? " " + say("{word} swapped out.", { word: data.labels[there] }) : ""));
  }

  return (
    <form className={variant === "game" ? "gl-form gl-card dg-form" : "activity-panel stack dg-form"} aria-describedby={id + "-how"}
          onSubmit={(e) => { e.preventDefault(); if (done) onSubmit(answerOf(placed)); }}>
      <p id={id + "-how"} className={variant === "game" ? "gl-sub gl-hint" : "hint"} style={{ margin: 0 }}>{say("Choose a label, then the numbered spot it belongs on.")}</p>
      <div className="qimg-target dg-picture">
        <ImageBox image={image}>
          {data.spots.map((s, spot) => {
            const there = labelOn(placed, spot);
            return (
              // A pointer shortcut to the spot's button in the list below, which screen readers and keyboards use.
              <button key={spot} type="button" tabIndex={-1} aria-hidden="true" style={at(s.x, s.y)}
                      className={"dg-spot" + (there >= 0 ? " filled" : "") + (chosen !== null ? " target" : "") + (s.x > 0.6 ? " tag-start" : "")}
                      onClick={() => chooseSpot(spot)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, spot)} disabled={busy}>
                <span className="dg-num">{spot + 1}</span>
                {there >= 0 && <span className="dg-tag">{data.labels[there]}</span>}
              </button>
            );
          })}
        </ImageBox>
      </div>
      <ol className="dg-spots" aria-label={say("Spots")}>
        {data.spots.map((_, spot) => {
          const there = labelOn(placed, spot);
          return (
            <li key={spot}>
              <button type="button" className={"dg-spot-row" + (there >= 0 ? " filled" : "") + (there >= 0 && there === chosen ? " chosen" : "")}
                      aria-label={say("Spot {n}: {word}", { n: spot + 1, word: there >= 0 ? data.labels[there] : say("empty") })}
                      disabled={busy} onClick={() => chooseSpot(spot)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, spot)}>
                <span className="dg-num" aria-hidden="true">{spot + 1}</span>
                <span className={there >= 0 ? "" : "dg-quiet"} aria-hidden="true">{there >= 0 ? data.labels[there] : say("empty")}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {bank.length > 0 && (
        <div className="cat-items dg-bank" role="group" aria-label={say("Labels to place")}>
          {bank.map((label) => (
            <button key={label} type="button" draggable disabled={busy} aria-pressed={chosen === label}
                    className={"cat-chip" + (chosen === label ? " cat-chip-selected" : "")}
                    onClick={() => chooseLabel(label)} onDragStart={() => { dragged.current = label; }}>
              {data.labels[label]}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" role="status">{say.known(said)}</p>
      <button type="submit" className={submitClass(variant)} disabled={busy || !done}>
        {busy ? say("Sending…") : done ? say("Submit") : say("Place {n} more", { n: bank.length })}
      </button>
    </form>
  );
}

/**
 * The picture with its numbered spots, for the class screen while the question is open: no labels on it, and the
 * labels to place listed under it.
 */
export function DiagramSpots({ image, data }: { image: QuestionImage; data: DiagramShown }) {
  const say = useSay();
  return (
    <figure className="qimg-figure dg-figure">
      <ImageBox image={image}>
        {data.spots.map((s, i) => <span key={i} className="dg-spot" style={at(s.x, s.y)} aria-hidden="true"><span className="dg-num">{i + 1}</span></span>)}
      </ImageBox>
      <figcaption className="dg-caption">
        <span className="sr-only">{say("Labels to place on the numbered spots:")}{" "}</span>
        {data.labels.map((l, i) => <span key={i} className="cat-chip">{l}</span>)}
      </figcaption>
    </figure>
  );
}

/**
 * After closing: each spot with its right label and, with {@code placements} ({@code [label][spot]}), how many put it
 * there. The figures are also in the list under the picture, so nothing depends on seeing it.
 */
export function DiagramResults({ image, labels, placements, answered, fullyRight }: {
  image: QuestionImage;
  labels: DiagramLabel[];
  placements?: number[][];
  answered?: number;
  fullyRight?: number;
}) {
  const say = useSay();
  return (
    <figure className="qimg-figure dg-figure">
      <ImageBox image={image}>
        {labels.map((l, i) => (
          <span key={i} className={"dg-spot filled" + (l.x > 0.6 ? " tag-start" : "")} style={at(l.x, l.y)} aria-hidden="true">
            <span className="dg-num">{i + 1}</span><span className="dg-tag">{l.text}</span>
          </span>
        ))}
      </ImageBox>
      <figcaption className="stack" style={{ gap: 4 }}>
        <ol className="dg-key">
          {labels.map((l, i) => (
            <li key={i}>
              <span className="dg-num" aria-hidden="true">{i + 1}</span> <strong>{l.text}</strong>
              {placements && answered !== undefined && (
                <span className="dg-quiet">{" "}{say("· {n} of {answered} put it here", { n: rightOnSpot(placements, i), answered })}</span>
              )}
            </li>
          ))}
        </ol>
        {fullyRight !== undefined && answered !== undefined && (
          <span className="qimg-note">{say("{fullyRight} of {answered} labelled every spot right.", { fullyRight, answered })}</span>
        )}
      </figcaption>
    </figure>
  );
}
