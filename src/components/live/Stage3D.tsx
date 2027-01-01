"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { type Device, type Drawing, firstDrawing, lighter, type OpenPicture3D, type Picture3D, recall, remember, thisDevice } from "@/lib/picture3d";
import { useSay } from "@/lib/say";
import "@/theme/stage3d.css";

/** What a browser can draw does not change while the page is open, and asking costs a little each time. */
let known: Device | null = null;

/**
 * A 3D picture with its flat twin. The flat one shows at once and keeps its space, so the page never jumps; the 3D one is
 * fetched and laid over it when it is ready, and goes away again on its own when the device cannot keep up, when the
 * browser drops it, or when the reader presses "Flat view". The game is played with real buttons beside it, never only here.
 */
export function Stage3D<State>({ flat, load, state, label, flatOnly = false, idle = false, turns = 0, onTurns, onTap }: {
  flat: ReactNode;
  /** Fetches the 3D picture: {@code () => import(...)}, one function for the life of the page. */
  load: () => Promise<OpenPicture3D<State>>;
  /** What it shows. The same object while nothing changed. */
  state: State;
  /** What the picture shows, in words, for a screen reader. */
  label: string;
  /** Switched off for everyone in this game: 3D is not offered. */
  flatOnly?: boolean;
  /** Turns slowly by itself, for a class screen. */
  idle?: boolean;
  /** Quarters walked round it. With {@code onTurns} there are buttons to turn it. */
  turns?: number;
  onTurns?: (turns: number) => void;
  onTap?: (what: number) => void;
}) {
  const say = useSay();
  const host = useRef<HTMLDivElement>(null);
  const picture = useRef<Picture3D<State> | null>(null);
  const [device, setDevice] = useState<Device | null>(null);
  const [drawing, setDrawing] = useState<Drawing>("FLAT");
  const [ready, setReady] = useState(false);
  /** 3D went away by itself, so the screen says so once. */
  const [gone, setGone] = useState(false);
  const now = useRef({ state, turns, onTurns, onTap });
  now.current = { state, turns, onTurns, onTap };

  useEffect(() => {
    known ??= thisDevice();
    setDevice(known);
    setDrawing(firstDrawing(known, recall(), flatOnly));
  }, [flatOnly]);

  const giveUp = useCallback(() => { setGone(true); setDrawing("FLAT"); }, []);

  useEffect(() => {
    if (drawing === "FLAT") {
      now.current.onTurns?.(0);
      return;
    }
    let open = true;
    load().then((openPicture) => {
      if (!open || !host.current) return;
      const { managed, wanted } = recall();
      picture.current = openPicture(host.current, now.current.state, {
        drawing, idle, turns: now.current.turns, timed: managed === null,
        onTap: (what) => now.current.onTap?.(what),
        onTurns: (next) => now.current.onTurns?.(next),
        onTimed: (slow) => {
          const next = slow ? lighter(drawing, wanted) : drawing;
          // Stepping down to the lighter picture settles nothing yet: that one is timed too.
          if (!slow || next === drawing || next === "FLAT") remember({ managed: next });
          if (next === "FLAT") giveUp();
          else setDrawing(next);
        },
        onLost: () => { remember({ managed: "FLAT" }); giveUp(); },
      });
      return picture.current.painted;
    }).then(() => { if (open && picture.current) setReady(true); }).catch(giveUp);
    return () => {
      open = false;
      picture.current?.close();
      picture.current = null;
      setReady(false);
    };
  }, [drawing, idle, load, giveUp]);

  useEffect(() => { picture.current?.show(state); }, [state]);
  useEffect(() => { picture.current?.turnTo(turns); }, [turns]);

  function choose(wanted: "3D" | "FLAT") {
    remember({ wanted });
    setGone(false);
    if (device) setDrawing(firstDrawing(device, recall(), flatOnly));
  }

  const is3D = drawing !== "FLAT";
  return (
    <div className="s3">
      <div className={"s3-box" + (is3D ? " for-3d" : "") + (ready ? " is-3d" : "")}>
        <div className="s3-flat">{flat}</div>
        <div ref={host} className="s3-host" {...(ready ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />
      </div>
      {device?.draws3D && !flatOnly && (
        <div className="s3-bar">
          {/* A drawing's left and right are the reader's own, in every language. */}
          {ready && onTurns && <button type="button" className="gl-quiet" onClick={() => onTurns(turns + 1)}><span aria-hidden="true">↺</span> {say("Turn left")}</button>}
          <button type="button" className="gl-quiet" onClick={() => choose(is3D ? "FLAT" : "3D")}>{is3D ? say("Flat view") : say("3D view")}</button>
          {ready && onTurns && <button type="button" className="gl-quiet" onClick={() => onTurns(turns - 1)}>{say("Turn right")} <span aria-hidden="true">↻</span></button>}
        </div>
      )}
      <p className="s3-gone" role="status">{gone ? say("3D is off on this device. The game is the same.") : ""}</p>
    </div>
  );
}
