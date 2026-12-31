"use client";

import { Box, CircleHelp, CloudSun, Image as FlatIcon, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Drawing, firstDrawing, lighter, recall, remember, thisDevice, TIMED_PICTURES, tooSlow } from "@/lib/picture3d";
import { FIRST_PICTURE, type SkillCheck, type SkillScene, type SkillTry, type Sky } from "@/lib/skill3d/types";
import { type Phrase, useSay } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import { FULL_MARKS, marksIfSolvedNow, NEW_ROUND, type RoundSoFar, type SkillChecked, type SkillGameShown } from "@/lib/skillGames/round";
import "@/theme/skill-games.css";
import { kitOf } from "./games";
import { sentences } from "./kit";

/** Longer than any scene plays, so a scene that never ends can't hold the learner. */
const LONGEST_PLAY_MS = 14_000;
/** The mirror in the water is prepared after the first picture, so a device is judged a little later. */
const JUDGE_AFTER_MS = 2500;
const JUDGE_AGAIN_MS = 4_000;
const SKIES: { sky: Sky; name: Phrase }[] = [{ sky: "sunset", name: "Sunset" }, { sky: "day", name: "Day" }, { sky: "night", name: "Night" }, { sky: "rain", name: "Rain" }];

/** The reader's own choices, kept from one question to the next. Sound starts off. */
const chosen = { hasSound: false, sky: "sunset" as Sky };

type Tone = "plain" | "ok" | "no";

export interface SkillRoundProps<Checked extends SkillChecked = SkillChecked> {
  game: SkillGameShown;
  /** Asks the server about the learner's work. An error's message is shown to the learner as it is. */
  ask(work: Record<string, unknown>): Promise<Checked>;
  /** Solved, and the picture has celebrated. */
  onSolved?(checked: Checked): void;
  /** The learner goes on without solving it, for no marks. Without it there is no such button. */
  onGiveUp?(): void;
  /** Never the 3D picture: the teacher's self-test shows many small phones on one page. */
  isFlatOnly?: boolean;
}

/** One round of a skill game: the picture, the game's buttons, the check and what the server says about it. */
export default function SkillRound<Checked extends SkillChecked>({ game, ask, onSolved, onGiveUp, isFlatOnly = false }: SkillRoundProps<Checked>) {
  const say = useSay();
  const kit = kitOf(game.name);
  const text = SKILL_GAMES[game.name];
  const { level } = game;

  const [round, setRound] = useState<RoundSoFar>(game.round ?? NEW_ROUND);
  const [work, setWork] = useState(() => kit.begin(level, round.tries));
  const [isBusy, setBusy] = useState(false);
  const [isLeaving, setLeaving] = useState(false);
  const hasStayed = useRef(false);
  const [said, setSaid] = useState<{ text: string; tone: Tone }>(() => {
    const last = round.tries.at(-1);
    if (!last) return { text: say(text.steps[0]), tone: "plain" };
    const check = { solved: round.solved, free: false, mistakes: round.mistakes, feedback: last.feedback };
    return { text: kit.told(check, last.work, level, say), tone: round.solved ? "ok" : "no" };
  });
  const howTo = useRef<HTMLDialogElement>(null);
  const isLocked = isBusy || round.solved;

  const { host, scene, is3D, canDraw3D, drawing, draw, hasSound, setSound, sky, nextSky } = useScene(game, isFlatOnly, { round, work, isBusy }, (after) => change(after));
  // A reconnect can bring a try whose answer never reached this page.
  const saved = game.round;
  useEffect(() => {
    const last = saved?.tries.at(-1);
    if (!saved || !last || isBusy || saved.checks <= round.checks) return;
    setRound(saved);
    tell(kit.told({ solved: saved.solved, free: false, mistakes: saved.mistakes, feedback: last.feedback }, last.work, level, say), saved.solved ? "ok" : "no");
  }, [saved, isBusy]); // eslint-disable-line react-hooks/exhaustive-deps

  const isHere = useRef(true);
  useEffect(() => { isHere.current = true; return () => { isHere.current = false; }; }, []);

  const tell = (words: string, tone: Tone = "plain") => setSaid({ text: words, tone });
  const put = (next: unknown) => {
    setWork(next);
    scene.current?.show(next);
  };

  function change(after: unknown) {
    if (isLocked) return;
    const refusal = kit.refuses?.(after, work, level, say);
    if (refusal) {
      scene.current?.show(work);
      return tell(refusal, "no");
    }
    put(after);
    const question = kit.asksAtOnce?.(after, work);
    if (question) return void send(after, question, work);
    const now = kit.now?.(after, level, say);
    if (now) tell(now);
  }

  function check() {
    if (isLocked) return;
    const missing = kit.missing?.(work, level, say);
    if (missing) return tell(missing, "no");
    void send(work, kit.toSend(work), work);
  }

  /** Asks the server, plays its answer in the picture, then says it in words. */
  async function send(asked: unknown, question: Record<string, unknown>, before: unknown) {
    setBusy(true);
    let checked: Checked;
    try {
      checked = await ask(question);
    } catch (failed) {
      put(before);
      tell(failed instanceof Error ? say.known(failed.message) : say("The check did not reach us. Your work is still here: try again."), "no");
      return setBusy(false);
    }
    const words = kit.told(checked, asked, level, say);
    if (checked.free) {
      put(kit.after?.(asked, checked) ?? asked);
      tell(words);
      return setBusy(false);
    }

    const isRepeated = !checked.solved && checked.mistakes === round.mistakes;
    const oneMore: SkillTry<unknown, unknown> = { work: asked, feedback: checked.feedback };
    await play(checked, asked);
    setRound((r) => ({ tries: isRepeated ? r.tries : [...r.tries, oneMore], checks: r.checks + 1, mistakes: checked.mistakes, solved: checked.solved }));
    put(kit.after?.(asked, checked) ?? asked);
    tell(sentences(isRepeated && say("This is the same as your last try, so it cost nothing."), words), checked.solved ? "ok" : "no");
    setBusy(false);
    // The question may have closed while the picture played: then its page has gone on already.
    if (checked.solved && isHere.current) onSolved?.(checked);
  }

  async function play(checked: SkillCheck<unknown>, asked: unknown) {
    const played = scene.current?.play(checked, asked);
    // A picture that does not stand yet plays by itself later; nobody waits for it.
    if (played && is3D) await Promise.race([played, new Promise((done) => setTimeout(done, LONGEST_PLAY_MS))]);
  }

  const { Controls, Picture, Task } = kit;
  const checkLabel = kit.checkLabel(say);
  const skyName = say(SKIES.find((one) => one.sky === sky)!.name);
  return (
    <section className="sk" aria-label={say(text.title)}>
      <div className="sk-bar">
        <strong>{say(text.title)}</strong>
        <button type="button" className="sk-tool" onClick={() => howTo.current?.showModal()}><CircleHelp aria-hidden="true" /><span>{say("How to play")}</span></button>
        {drawing !== "FLAT" && (
          <>
            <button type="button" className="sk-tool" aria-pressed={hasSound} onClick={() => setSound(!hasSound)} aria-label={say("Sound")}>
              {hasSound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            </button>
            <button type="button" className="sk-tool" onClick={nextSky} aria-label={say("Sky: {name}. Change it.", { name: skyName })}><CloudSun aria-hidden="true" /></button>
          </>
        )}
        {!isFlatOnly && canDraw3D && <button type="button" className="sk-tool" onClick={() => draw(drawing === "FLAT" ? "3D" : "FLAT")}>
          {drawing === "FLAT" ? <><Box aria-hidden="true" /><span>{say("3D view")}</span></> : <><FlatIcon aria-hidden="true" /><span>{say("Flat view")}</span></>}
        </button>}
      </div>

      <div className={"sk-picture" + (is3D ? " is-3d" : "")}>
        <div className="sk-flat"><Picture level={level} work={work} tries={round.tries} isSolved={round.solved} say={say} /></div>
        <div className="sk-host" ref={host} aria-hidden="true" />
      </div>
      {Task && drawing !== "FLAT" && <Task level={level} work={work} tries={round.tries} isSolved={round.solved} say={say} />}

      <p className={"sk-said is-" + said.tone} role="status">{said.text}</p>

      {!round.solved && (
        <div className="sk-controls">
          <Controls level={level} work={work} change={change} isLocked={isLocked} say={say} />
          {checkLabel && <button type="button" className="sk-go" aria-disabled={isLocked || undefined} onClick={check}>{checkLabel}</button>}
        </div>
      )}

      <div className="sk-foot">
        {!round.solved && <span>{say("Solve it now for {n} of {total} marks.", { n: marksIfSolvedNow(round.mistakes, game.freeMistakes), total: FULL_MARKS })}</span>}
        {onGiveUp && !round.solved && !isLeaving && <button type="button" className="sk-tool" autoFocus={hasStayed.current} aria-disabled={isLocked || undefined} onClick={() => { if (!isLocked) setLeaving(true); }}>{say("Go on without solving")}</button>}
      </div>
      {isLeaving && !round.solved && (
        <div className="sk-leave" role="group" aria-label={say("Go on without solving")}>
          <p>{say("You get no marks for this game if you go on now.")}</p>
          <button type="button" className="sk-btn" autoFocus onClick={() => { hasStayed.current = true; setLeaving(false); }}>{say("Keep trying")}</button>
          <button type="button" className="sk-btn" aria-disabled={isLocked || undefined} onClick={() => { if (!isLocked) onGiveUp?.(); }}>{say("Go on")}</button>
        </div>
      )}

      <dialog ref={howTo} className="sk-how" aria-label={say("How to play")} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div>
          <h2>{say(text.title)}</h2>
          <ol>{text.steps.map((step) => <li key={step}>{say(step)}</li>)}</ol>
          <p>{game.freeMistakes > 0
            ? say("Solving it brings 10 marks. Your first {n} mistakes cost nothing; after that each one costs 2 marks. You always keep at least 4 when you solve it.", { n: game.freeMistakes })
            : say("Solving it brings 10 marks. Each mistake costs 2 marks, but you always keep at least 4 when you solve it.")}</p>
          <button type="button" className="sk-go" onClick={() => howTo.current?.close()}>{say("Start playing")}</button>
        </div>
      </dialog>
    </section>
  );
}

/** Opens the 3D picture over the flat one, takes it away when the device can't manage it, and keeps the reader's choices. */
function useScene(game: SkillGameShown, isFlatOnly: boolean, now: { round: RoundSoFar; work: unknown; isBusy: boolean }, onChange: (work: unknown) => void) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<SkillScene<unknown, unknown> | null>(null);
  // This part of the page is only ever drawn in the browser, so the device can be asked before the first picture.
  const [device] = useState(thisDevice);
  const [drawing, setDrawing] = useState<Drawing>(() => firstDrawing(device, recall(), isFlatOnly));
  const [is3D, set3D] = useState(false);
  const [hasSound, setHasSound] = useState(chosen.hasSound);
  const [sky, setSky] = useState(chosen.sky);
  // The scene is opened once and lives through many renders: it always reaches the newest ones through this.
  const latest = useRef({ ...now, onChange, level: game.level });
  latest.current = { ...now, onChange, level: game.level };
  // The same level can arrive again as a new object (a reconnect); that is no reason to build the picture again.
  const levelKey = JSON.stringify(game.level);

  useEffect(() => setDrawing(firstDrawing(device, recall(), isFlatOnly)), [device, isFlatOnly]);

  useEffect(() => {
    const box = host.current;
    if (!box || drawing === "FLAT") return;
    let isOpen = true;
    let judging = 0;
    const hasFirstPicture = () => {
      set3D(true);
      judging = window.setTimeout(() => void judge(), JUDGE_AFTER_MS);
    };
    const lose = () => setDrawing("FLAT");
    async function isSlowNow() {
      const times: number[] = [];
      while (isOpen && times.length <= TIMED_PICTURES) times.push(await new Promise<number>(requestAnimationFrame));
      return isOpen && !document.hidden && !latest.current.isBusy && tooSlow(times);
    }
    // One busy moment of the device must not cost the learner the 3D picture, so it has to be slow twice.
    async function judge() {
      if (!(await isSlowNow())) return;
      await new Promise((done) => { judging = window.setTimeout(done, JUDGE_AGAIN_MS); });
      if (!(await isSlowNow())) return;
      const managed = lighter(drawing as Exclude<Drawing, "FLAT">, recall().wanted);
      remember({ managed });
      setDrawing(managed);
    }
    box.addEventListener(FIRST_PICTURE, hasFirstPicture);
    // This event does not bubble, so it is caught on its way down to the canvas.
    box.addEventListener("webglcontextlost", lose, true);
    kitOf(game.name).openScene().then((open) => {
      if (!isOpen) return;
      const { round, work, level } = latest.current;
      scene.current = open({
        box, level, tries: round.tries, isSolved: round.solved, light: drawing === "LIGHT", sky: chosen.sky,
        calm: matchMedia("(prefers-reduced-motion: reduce)").matches, onChange: (after) => latest.current.onChange(after),
      });
      scene.current.show(work);
      scene.current.setSound(chosen.hasSound);
    }).catch((failed: unknown) => {
      // The flat picture is the whole game, so the learner plays on.
      console.warn("The 3D picture could not be opened", failed);
      if (isOpen) setDrawing("FLAT");
    });
    return () => {
      isOpen = false;
      window.clearTimeout(judging);
      box.removeEventListener(FIRST_PICTURE, hasFirstPicture);
      box.removeEventListener("webglcontextlost", lose, true);
      scene.current?.dispose();
      scene.current = null;
      set3D(false);
    };
  }, [drawing, game.name, levelKey]);

  return {
    host, scene, is3D, canDraw3D: device.draws3D, drawing, hasSound, sky,
    draw(wanted: "3D" | "FLAT") {
      remember({ wanted });
      setDrawing(firstDrawing(device, recall(), false));
    },
    setSound(isOn: boolean) {
      chosen.hasSound = isOn;
      setHasSound(isOn);
      scene.current?.setSound(isOn);
    },
    nextSky() {
      const next = SKIES[(SKIES.findIndex((one) => one.sky === chosen.sky) + 1) % SKIES.length].sky;
      chosen.sky = next;
      setSky(next);
      scene.current?.setSky(next);
    },
  };
}
