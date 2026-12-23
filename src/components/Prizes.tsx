"use client";

import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import { PLAIN_HEAD, prizeLayers, prizeName } from "@/lib/prizeItems";
import { useSay } from "@/lib/say";
import { doneForToday, type Odds, type OpenedPrize, type Prizes, RARITY, segments, stopAngle, type WaitingPrize } from "@/lib/prizes";

type T = (key: Key, vars?: Record<string, string>) => string;

/** As long as the turn in globals.css (.prize-wheel-face). */
const SPIN_MS = 3500;

/** A prize on a plain head, without a character. Decoration: its name is always written beside it. */
export function PrizeArt({ prizeKey, size = 96 }: { prizeKey: string; size?: number }) {
  const layers = prizeLayers(prizeKey, useId(), null);
  if (!layers) return null;
  // Built from constants only (prizeItems.ts).
  return <svg className="prize-art" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false"
              dangerouslySetInnerHTML={{ __html: layers.defs + layers.behind + PLAIN_HEAD + layers.front }} />;
}

function PackArt() {
  return (
    <svg className="prize-pack" viewBox="0 0 80 80" width={120} height={120} aria-hidden="true" focusable="false">
      <rect x="12" y="34" width="56" height="38" rx="4" />
      <rect x="8" y="22" width="64" height="14" rx="4" />
      <path d="M40 22 V72 M40 22 C30 4 14 14 40 22 C66 14 50 4 40 22" />
    </svg>
  );
}

const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return (100 + r * Math.cos(a)).toFixed(2) + " " + (100 + r * Math.sin(a)).toFixed(2);
};

/**
 * The wheel: slices as big as their chances, a sign on each, and a pointer at the top. The list beside it says the same in
 * words. {@code stopped}: the prize is on the screen, so the wheel stands where it stops at once; a slow device could
 * otherwise still be turning it past another slice beside the prize's name.
 */
export function WheelArt({ odds, angle, stopped }: { odds: Odds[]; angle: number; stopped: boolean }) {
  return (
    <svg className="prize-wheel" viewBox="0 -14 200 216" width={220} height={238} aria-hidden="true" focusable="false">
      <g className="prize-wheel-face" style={{ rotate: angle + "deg", transition: stopped ? "none" : undefined }}>
        {segments(odds).map((s) => (
          <g key={s.rarity} className={"prize-slice prize-" + s.rarity.toLowerCase()}>
            {s.to - s.from >= 359.9 ? <circle cx="100" cy="100" r="96" />
              : <path d={`M100 100 L${at(s.from, 96)} A96 96 0 ${s.to - s.from > 180 ? 1 : 0} 1 ${at(s.to, 96)} Z`} />}
            <text x={at((s.from + s.to) / 2, 72).split(" ")[0]} y={at((s.from + s.to) / 2, 72).split(" ")[1]}
                  textAnchor="middle" dominantBaseline="central">{RARITY[s.rarity].sign}</text>
          </g>
        ))}
      </g>
      <path className="prize-pointer" d="M88 -10 H112 L100 16 Z" />
    </svg>
  );
}

/** What it can hold, before it is opened. */
export function PrizeOdds({ odds, t }: { odds: Odds[]; t: T }) {
  const id = useId();
  return (
    <div>
      <h4 id={id} className="prize-odds-title">{t("prizeChances")}</h4>
      <ul className="prize-odds" aria-labelledby={id}>
        {odds.map((o) => (
          <li key={o.rarity}><span aria-hidden="true">{RARITY[o.rarity].sign}</span> {t(RARITY[o.rarity].label)} <strong>{o.percent}%</strong></li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One prize that waits: its chances, then a pack to open or a wheel to spin. The server has already answered before the
 * wheel turns, so the turn only shows the answer; with reduced motion the wheel is simply shown where it stops.
 */
export function PrizeReward({ waiting, prizes, t, onOpened }: {
  waiting: WaitingPrize; prizes: Prizes; t: T; onOpened: (now: Prizes) => void;
}) {
  const say = useSay();
  const [state, setState] = useState<"ready" | "asking" | "turning" | "shown">("ready");
  const [opened, setOpened] = useState<OpenedPrize | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [odds, setOdds] = useState(prizes.odds);
  const [angle, setAngle] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const result = useRef<HTMLParagraphElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The button is gone once the prize shows; keyboard and screen-reader users are taken to the result instead.
  useEffect(() => { if (state === "shown") result.current?.focus(); }, [state]);

  async function open() {
    setState("asking");
    setError(null);
    try {
      const o = await api<OpenedPrize>("/api/v1/me/prizes/" + waiting.id + "/open", { method: "POST" });
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const show = () => { setState("shown"); onOpened(o.now); };
      setOpened(o);
      setOdds(o.odds);
      if (waiting.wheel) setAngle(stopAngle(o.odds, o.prize.rarity));
      if (waiting.wheel && !still) {
        setState("turning");
        timer.current = setTimeout(show, SPIN_MS);
      } else {
        show();
      }
    } catch (e) {
      setError(e instanceof ApiError && e.code !== "daily_limit" ? e.message : t(e instanceof ApiError ? "prizeTomorrow" : "prizeErr",
        { limit: String(prizes.dailyLimit) }));
      setState("ready");
    }
  }

  const shown = state === "shown" && opened;
  const blocked = state === "ready" && doneForToday(prizes);
  // Never an empty prize: one that still waits when every item is owned stays closed until there are new items.
  if (state === "ready" && prizes.complete) return <p>{t("prizeComplete")}</p>;
  return (
    <div className="prize">
      <p className="muted">{t("prizeFor", { quiz: waiting.quizTitle })}</p>
      {waiting.wheel ? <WheelArt odds={odds} angle={angle} stopped={state === "shown"} /> : !shown && <PackArt />}
      {shown && (
        <>
          <PrizeArt prizeKey={opened.prize.key} />
          <p ref={result} tabIndex={-1} className="prize-got">
            {t("prizeGot", { item: prizeName(opened.prize, t) })} <span className="muted">({t(RARITY[opened.prize.rarity].label)})</span>
          </p>
          <p className="muted">{t("prizeWear")}</p>
        </>
      )}
      {!shown && (
        <>
          <PrizeOdds odds={odds} t={t} />
          <p className="muted">{t("prizeFree")}</p>
          {blocked ? <p>{t("prizeTomorrow", { limit: String(prizes.dailyLimit) })}</p> : (
            <button type="button" className="btn btn-primary" aria-disabled={state !== "ready"}
                    onClick={() => { if (state === "ready") void open(); }}>
              {state === "turning" ? t("prizeSpinning") : state === "asking" ? t("opening") : t(waiting.wheel ? "prizeSpin" : "prizeOpenPack")}
            </button>
          )}
        </>
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
    </div>
  );
}

/** Asked for after the game ends: the prize arrives a moment after the results do. */
const ASK_AFTER_MS = [500, 2000, 4000, 8000, 15000];

/**
 * On a signed-in student's own screen when a game has ended: this game's prize, once it is there. Everyone else, and any
 * trouble reaching the server, shows nothing at all; a prize that comes later waits on the student's home page.
 */
export function GamePrize({ gameId, t }: { gameId: string; t: T }) {
  const [prizes, setPrizes] = useState<Prizes | null>(null);
  const [mine, setMine] = useState<WaitingPrize | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    const ask = (n: number) => {
      timer = setTimeout(async () => {
        const p = await api<Prizes | undefined>("/api/v1/me/prizes").catch(() => null);
        if (!live || p === undefined) return;
        const found = p?.waiting.find((w) => w.gameId === gameId);
        if (p && (found || p.complete)) {
          setPrizes(p);
          setMine(found ?? null);
        } else if (n + 1 < ASK_AFTER_MS.length) {
          ask(n + 1);
        }
      }, ASK_AFTER_MS[n]);
    };
    ask(0);
    return () => { live = false; clearTimeout(timer); };
  }, [gameId]);
  if (!prizes) return null;
  return (
    <section className="card stack prize-card" aria-label={t("prizeHeading")}>
      {mine ? <PrizeReward waiting={mine} prizes={prizes} t={t} onOpened={setPrizes} /> : <p>{t("prizeComplete")}</p>}
    </section>
  );
}

/** The student's prizes on their home page: those waiting, one at a time, and those they own. Nothing for anyone without a yes. */
export function MyPrizes({ t, onOpened }: { t: T; onOpened?: () => void }) {
  const id = useId();
  const [prizes, setPrizes] = useState<Prizes | null>(null);
  const [current, setCurrent] = useState<WaitingPrize | null>(null);
  useEffect(() => {
    api<Prizes | undefined>("/api/v1/me/prizes").then((p) => {
      if (p) { setPrizes(p); setCurrent(p.waiting[0] ?? null); }
    }).catch(() => undefined);
  }, []);
  if (!prizes) return null;
  return <PrizeShelf id={id} prizes={prizes} current={current} t={t}
                     onOpened={(now) => { setPrizes(now); onOpened?.(); }} onNext={() => setCurrent(prizes.waiting[0] ?? null)} />;
}

export function PrizeShelf({ id, prizes, current, t, onOpened, onNext }: {
  id: string; prizes: Prizes; current: WaitingPrize | null; t: T; onOpened: (now: Prizes) => void; onNext: () => void;
}) {
  const done = current !== null && !prizes.waiting.some((w) => w.id === current.id);
  return (
    <section className="card stack prize-card" aria-labelledby={id}>
      <h2 id={id}>{t("prizeHeading")}</h2>
      {prizes.waiting.length > 0 && !prizes.complete && (
        <p className="muted">
          {t("prizeWaiting", { n: String(prizes.waiting.length) })} {t("prizeToday", { n: String(prizes.openedToday), limit: String(prizes.dailyLimit) })}
        </p>
      )}
      {current && <PrizeReward key={current.id} waiting={current} prizes={prizes} t={t} onOpened={onOpened} />}
      {done && prizes.waiting.length > 0 && !prizes.complete && <div><button type="button" className="btn" onClick={onNext}>{t("prizeNext")}</button></div>}
      {prizes.waiting.length === 0 && <p>{t(prizes.complete ? "prizeComplete" : "prizeNone")}</p>}
      {prizes.owned.length > 0 && (
        <details>
          <summary>{t("prizeOwned", { n: String(prizes.owned.length), total: String(prizes.total) })}</summary>
          <ul className="prize-owned">
            {prizes.owned.map((p) => <li key={p.key}><PrizeArt prizeKey={p.key} size={40} /> {prizeName(p, t)}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
