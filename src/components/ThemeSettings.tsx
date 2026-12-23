"use client";

import { useEffect, useState } from "react";
import { JoinStage, PinBoxesPicture } from "@/components/live/JoinStage";
import { SchoolLooks } from "@/components/SchoolLooks";
import { ThemePicture } from "@/components/theme/ThemePicture";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { Podium, ToyFilter } from "@/components/ui/Toys";
import { api, ApiError } from "@/lib/api";
import type { JoinLook } from "@/lib/me";
import { THEME_CHOICES, themeOf, TURN_CHOICES, type ThemeId } from "@/theme/themes";
import { SEASON_ELEMENTS, type SeasonElement, useThemeSwitch } from "@/theme/ThemeProvider";

const ELEMENT_LABELS: Record<SeasonElement, { label: string; hint: string }> = {
  SNOW: { label: "Snowfall", hint: "Gentle falling snowflakes." },
  SLEIGH: { label: "Santa's sleigh", hint: "Santa and his reindeer flying across the top." },
  LIGHTS: { label: "String lights", hint: "Twinkling multi-colour lights along the top edge." },
  SCENE: { label: "Winter scene", hint: "Snowy ground, trees, cabin, snowman, gift and stocking along the bottom." },
};

export const JOIN_LOOKS: { look: JoinLook; name: string; hint: string }[] = [
  { look: "SIDE_PANEL", name: "Side panel", hint: "Clean and tidy. The form sits beside the characters." },
  { look: "CENTRE_STAGE", name: "Centre stage", hint: "More playful. Good for younger students." },
];

type Mode = "ONE" | "RANDOM";
type Every = "DAY" | "WEEK" | "MONTH";
const TURN_IDS = TURN_CHOICES.map((t) => t.id);

interface Settings {
  theme: string;
  effectiveTheme: string;
  autoRevertDate: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  elements: SeasonElement[];
  music: boolean;
  mode: Mode;
  mix: string[];
  every: Every;
  /** When the themes next take turns, or null for one theme. */
  nextChange: string | null;
  joinLook: JoinLook;
}

const idOf = (name: string) => themeOf(name.toLowerCase()).id;
const day = (date: string) => new Date(date + "T00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

/**
 * Platform console, Settings: how IS Quiz looks for every school. One theme, or several that take turns at random, the
 * join page's layout, and the schools that differ. A theme shows on the admin's own screen as soon as it is picked; nobody
 * else sees it before Save.
 */
export function ThemeSettings({ onError, onNotice }: {
  onError: (m: string | null) => void;
  onNotice: (m: string | null) => void;
}) {
  const { tryOn } = useThemeSwitch();
  const [saved, setSaved] = useState<Settings | null>(null);
  const [theme, setTheme] = useState<ThemeId>("product");
  const [mode, setMode] = useState<Mode>("ONE");
  const [mix, setMix] = useState<ThemeId[]>(TURN_IDS);
  const [every, setEvery] = useState<Every>("WEEK");
  const [joinLook, setJoinLook] = useState<JoinLook>("SIDE_PANEL");
  const [autoRevertDate, setAutoRevertDate] = useState("");
  const [elements, setElements] = useState<SeasonElement[]>([...SEASON_ELEMENTS]);
  const [music, setMusic] = useState(true);
  const [trying, setTrying] = useState<ThemeId | null>(null);
  const [busy, setBusy] = useState(false);

  function fill(s: Settings) {
    setSaved(s);
    setTheme(idOf(s.theme));
    setMode(s.mode);
    setMix(s.mix.map(idOf));
    setEvery(s.every);
    setJoinLook(s.joinLook);
    setAutoRevertDate(s.autoRevertDate ?? "");
    setElements(s.elements ?? [...SEASON_ELEMENTS]);
    setMusic(s.music ?? true);
  }

  function show(id: ThemeId) {
    setTrying(id);
    tryOn(id);
  }

  function toggleElement(e: SeasonElement, on: boolean) {
    setElements((cur) => SEASON_ELEMENTS.filter((x) => (x === e ? on : cur.includes(x))));
  }

  useEffect(() => {
    api<Settings>("/api/v1/platform/settings/theme")
      .then(fill)
      .catch((e: unknown) => onError(e instanceof ApiError ? e.message : "IS Quiz could not load the settings."));
  }, [onError]);
  // Leaving the tab ends the trial.
  useEffect(() => () => tryOn(null), [tryOn]);

  async function save() {
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      const s = await api<Settings>("/api/v1/platform/settings/theme", {
        method: "PUT",
        body: { theme: theme.toUpperCase(), autoRevertDate: autoRevertDate.trim() || null, elements, music, mode,
          mix: mix.map((id) => id.toUpperCase()), every, joinLook },
      });
      fill(s);
      show(idOf(s.effectiveTheme));
      onNotice("Saved. Everyone sees it within a minute, the next time they open a page.");
    } catch (e) {
      onError(e instanceof ApiError ? e.message : "IS Quiz could not save the settings. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!saved) return null;

  const random = mode === "RANDOM";
  const today = idOf(saved.effectiveTheme);
  const tooFew = random && mix.length < 2;
  const changed = theme !== idOf(saved.theme) || mode !== saved.mode || every !== saved.every || joinLook !== saved.joinLook
    || mix.join() !== saved.mix.map(idOf).join() || autoRevertDate !== (saved.autoRevertDate ?? "")
    || elements.join() !== saved.elements.join() || music !== saved.music;

  function tryNext() {
    const others = mix.filter((id) => id !== (trying ?? today));
    if (others.length) show(others[Math.floor(Math.random() * others.length)]);
  }

  return (
    <div className="stack">
      <ToyFilter />
      <section className="card stack" aria-labelledby="theme-title">
        <div className="con-split">
          <div>
            <h2 id="theme-title">Site theme</h2>
            <p className="muted">
              How every page and every live game looks, for students, teachers, school admins and this console. Each school keeps
              its own logo and colours.
            </p>
          </div>
          <span className="chip chip-ok">Today: {themeOf(today).label}</span>
        </div>

        <fieldset className="theme-how">
          <legend>How the theme is chosen</legend>
          <label><input type="radio" name="theme-mode" checked={!random} onChange={() => setMode("ONE")} />One theme</label>
          <label><input type="radio" name="theme-mode" checked={random} onChange={() => setMode("RANDOM")} />Change by itself, at random</label>
          {random && (
            <span className="theme-every">
              <FloatingSelect id="theme-every" label="Change every" value={every} onChange={(e) => setEvery(e.target.value as Every)}>
                <option value="DAY">Day</option>
                <option value="WEEK">Week</option>
                <option value="MONTH">Month</option>
              </FloatingSelect>
            </span>
          )}
        </fieldset>
        <p className="hint" id="theme-rule">
          {random
            ? `Tick the themes that take turns: ${mix.length} of ${TURN_CHOICES.length} ticked. The same one never comes twice in a row, and a live game keeps the theme it started with. Christmas and Halloween are for their season only, so they never take a turn.`
            : "Pick a theme to see it on this screen. Nobody else sees it until you save."}
          {random && saved.mode === "RANDOM" && saved.nextChange && ` The next change is on ${day(saved.nextChange)}.`}
        </p>

        <fieldset className="theme-picks" aria-describedby="theme-rule">
          <legend className="sr-only">{random ? "Themes that take turns" : "Theme"}</legend>
          {(random ? TURN_CHOICES : THEME_CHOICES).map((t) => (
            <div key={t.id} className="theme-pick">
              <label>
                <ThemePicture theme={t.id} />
                <span className="theme-pick-name">
                  {random ? (
                    <input type="checkbox" checked={mix.includes(t.id)}
                           onChange={(e) => setMix(TURN_IDS.filter((id) => (id === t.id ? e.target.checked : mix.includes(id))))} />
                  ) : (
                    <input type="radio" name="theme" checked={theme === t.id} onChange={() => { setTheme(t.id); show(t.id); }} />
                  )}
                  {t.label}
                </span>
                <span className="hint">{t.about}</span>
              </label>
              {random && <button type="button" className="btn btn-sm" onClick={() => show(t.id)}>Show me<span className="sr-only"> {t.label}</span></button>}
            </div>
          ))}
        </fieldset>

        {random && (
          <div className="row">
            <button type="button" className="btn" onClick={tryNext} disabled={mix.length < 2}>Try the next one</button>
            {tooFew && <span className="field-error" role="alert">Tick at least two themes to take turns.</span>}
          </div>
        )}

        {!random && theme === "christmas" && (
          <fieldset className="stack theme-custom" aria-labelledby="theme-custom-title">
            <legend id="theme-custom-title"><strong>Customise Christmas</strong></legend>
            <p className="muted">Choose what the Christmas theme draws. Turn everything off to keep just the festive colours.</p>
            {SEASON_ELEMENTS.map((e) => (
              <label key={e} className="switch-row">
                <input type="checkbox" checked={elements.includes(e)} onChange={(ev) => toggleElement(e, ev.target.checked)} />
                <span>
                  <strong>{ELEMENT_LABELS[e].label}</strong>
                  <span className="hint con-switch-hint">{ELEMENT_LABELS[e].hint}</span>
                </span>
              </label>
            ))}
            <label className="switch-row">
              <input type="checkbox" checked={music} onChange={(ev) => setMusic(ev.target.checked)} />
              <span>
                <strong>Background music</strong>
                <span className="hint con-switch-hint">
                  {music
                    ? "On: a quiet Jingle Bells plays on the public site and app. Visitors can pause it with the floating button."
                    : "Off: no music is played and the pause button is hidden."}
                </span>
              </span>
            </label>
          </fieldset>
        )}

        <div className="form-grid">
          <FloatingInput id="theme-revert" label="Go back to Stage on (optional)" type="date" floated
                         value={autoRevertDate} onChange={(e) => setAutoRevertDate(e.target.value)} />
        </div>
        {autoRevertDate && (
          <p className="hint">From {day(autoRevertDate)} everyone sees Stage again, and no one needs to change it back by hand.</p>
        )}
      </section>

      <section className="card stack" aria-labelledby="join-look-title">
        <div>
          <h2 id="join-look-title">Join page look</h2>
          <p className="muted" id="join-look-hint">What students see when they join a live game, with the hosting school&apos;s logo and colours.</p>
        </div>
        <fieldset className="join-looks" aria-labelledby="join-look-title" aria-describedby="join-look-hint">
          {JOIN_LOOKS.map((l) => (
            <label key={l.look} className="join-look">
              <span className="join-look-picture" inert>
                <JoinStage thumb look={l.look} title="Join a game" show={<Podium />}>
                  <span className="j-sheet"><PinBoxesPicture /></span>
                </JoinStage>
              </span>
              <span className="join-look-name">
                <input type="radio" name="join-look" value={l.look} checked={joinLook === l.look} onChange={() => setJoinLook(l.look)} />
                {l.name}
              </span>
              <span className="hint">{l.hint}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <div className="card row theme-save">
        <button className="btn btn-primary" type="button" onClick={save} disabled={busy || tooFew || !changed}>
          {busy ? "Saving…" : "Save for every school"}
        </button>
        <span className="muted">
          {changed
            ? "You have changes that are not saved."
            : saved.updatedAt ? `Last changed ${new Date(saved.updatedAt).toLocaleString()} by ${saved.updatedBy?.startsWith("migration") === false ? saved.updatedBy : "IS Quiz"}` : "Nothing changed yet."}
        </span>
      </div>

      <SchoolLooks onError={onError} onNotice={onNotice} />
    </div>
  );
}
