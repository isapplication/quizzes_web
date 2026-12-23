"use client";

import { LanguagePicker } from "@/components/LanguagePicker";
import { useLocale } from "@/lib/useLocale";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { PlayerGame } from "@/components/PlayerGame";
import { api, ApiError } from "@/lib/api";
import type { JoinLook, ShownBrand } from "@/lib/me";
import { formatPin, normalizePin } from "@/lib/pin";
import { useOwnerBrand } from "@/components/OwnerBrand";
import { useSiteThemeOptions } from "@/theme/ThemeProvider";
import { GameLook } from "@/components/live/GameLook";
import { ChosenCharacter, JoinStage, PinBoxes } from "@/components/live/JoinStage";
import { Podium, ToyFilter } from "@/components/ui/Toys";
import { identityOf, recallGame, rememberGame, type Seat } from "@/lib/playResume";
import { unlockGameSound } from "@/lib/gameSound";
import { suggestNickname } from "@/lib/nicknames";
import { PatternPad } from "@/components/live/JoinExtras";
import { CharacterPicker } from "@/components/live/CharacterPicker";
import { loadCharacter, storeCharacter } from "@/lib/characters";
import { JoinDetailsFields } from "@/components/live/JoinDetailsFields";
import {
  detailsBody, EMPTY_DETAILS, loadDetails, needsTyping, storeDetails, type JoinPrompt, type TypedDetails,
} from "@/lib/joinDetails";
import { SayProvider, useWords } from "@/lib/say";

interface Joined {
  gameId: string;
  pin: string;
  quizTitle: string;
  cometdUrl: string;
  ticket: string;
  name: string;
  brand: ShownBrand;
  guest: boolean;
  lookGrade: number | null;
  /** The player's built-in character (0 to 23); null or missing for none. */
  character?: number | null;
  /** Whose seat this is in this tab (a user id or "guest"); never a name. Added when the seat is remembered. */
  who?: string;
}

/** What the Quiz API says after the PIN: whose game it is and how this person can join it. */
interface JoinInfo {
  pin: string;
  quizTitle: string;
  workspaceName: string;
  brand: ShownBrand;
  joinAs: "SIGNED_IN" | "GUEST" | "SIGN_IN_FIRST";
  name: string | null;
  signInUrl: string | null;
  /** The game's look (0 to 12), so the join page already looks like the game. */
  lookGrade: number | null;
  /** A guest must also tap the four-shape pattern from the classroom screen. */
  roomCheck?: boolean;
  /** Wave 2d: SHARED when each device plays as one team, picked from {@code teams}, with up to 5 first names. */
  teamDevices?: "EACH" | "SHARED" | null;
  teams?: string[] | null;
  /** The characters (0 to 23) this game's teacher took out; the picker leaves them out. */
  bannedCharacters?: number[] | null;
}

/** The most people who can share one device in a team game. */
const MAX_MEMBERS = 5;

/** A refreshed tab goes back into its game (the ticket lasts the lesson); one game per tab. */

/** This tab's remembered game for the address: the PIN in it, or on a bare /play the one this tab last joined. */
function saved(pin: string | null, who: string | null): Joined | null {
  try {
    return recallGame<Joined & Seat>(window.sessionStorage, pin, who);
  } catch {
    return null;
  }
}

/**
 * Who this tab is: the signed-in user's id, "guest" when nobody is signed in, or null when /me cannot be reached. A seat
 * is only restored for the identity it was saved under, so the next student on a shared device never lands in it.
 */
async function currentIdentity(): Promise<string | null> {
  try {
    const me = await api<{ userId: string | null }>("/api/v1/me");
    return identityOf(me.userId, true);
  } catch (e) {
    return e instanceof ApiError && (e.status === 401 || e.status === 403) ? identityOf(null, false) : null;
  }
}

function save(j: Joined) {
  try {
    rememberGame(window.sessionStorage, j);
  } catch {
    // Storage blocked: a refresh asks for the PIN again.
  }
}

export default function PlayPage() {
  return (
    <Suspense>
      <Play />
    </Suspense>
  );
}

/**
 * Joining a live game, open to everyone: the PIN, then a nickname (no account needed), or, signed in at the game's
 * school, as yourself so your result is kept. A game for signed-in students only offers the school's sign-in, which
 * comes back here.
 */
function Play() {
  const params = useSearchParams();
  const [pin, setPin] = useState(params.get("pin") ?? "");
  const [info, setInfo] = useState<JoinInfo | null>(null);
  const [nickname, setNickname] = useState("");
  const [joined, setJoined] = useState<Joined | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [ownLook, setOwnLook] = useState<JoinLook>();
  const platformLook = useSiteThemeOptions().joinLook;
  const [pattern, setPattern] = useState<number[]>([]);
  const [team, setTeam] = useState<number | null>(null);
  const [members, setMembers] = useState<string[]>(["", ""]);
  // The character this device picked last time, so a student need not pick again.
  const [character, setCharacter] = useState<number | null>(null);
  // What the teacher asked players for (grade, course, an extra key), what the school already knows, and what this
  // player typed. All optional: a join never waits for them.
  const [prompt, setPrompt] = useState<JoinPrompt | null>(null);
  const [typed, setTyped] = useState<TypedDetails>(EMPTY_DETAILS);
  const autoJoined = useRef(false);
  // From the school system's link: nothing for the student to type, so the boxes stay away and auto-join does not wait.
  const linkToken = params.get("d");
  // The join page takes the hosting school's colours as soon as the PIN is known.
  useOwnerBrand(info?.brand);

  const { locale, setLocale, t } = useLocale();
  const say = useWords(locale);

  async function lookUp(raw: string) {
    const clean = normalizePin(raw);
    if (!clean) {
      setError(t("pinProblem"));
      return;
    }
    const back = saved(clean, await currentIdentity());
    if (back) {
      setJoined(back);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The details a game asks for come with the game; if they cannot be read the player simply joins without them.
      const [found, asked] = await Promise.all([
        api<JoinInfo>("/api/v1/live/join/" + clean),
        api<JoinPrompt>("/api/v1/live/join/" + clean + "/details").catch(() => null),
      ]);
      setPrompt(asked);
      setTyped(loadDetails());
      setInfo(found);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not find that game. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function pickCharacter(n: number | null) {
    setCharacter(n);
    storeCharacter(n);
  }

  // Characters this game's teacher took out. The one this device remembers is dropped when it is among them, so a
  // student is never sent into the join with a character the game will refuse. It stays remembered for other games.
  const banned = info?.bannedCharacters ?? [];
  useEffect(() => {
    if (character !== null && banned.includes(character)) setCharacter(null);
  }, [info]); // eslint-disable-line react-hooks/exhaustive-deps

  async function join() {
    if (!info) return;
    // The join tap is the gesture that lets the game play sound on this phone.
    unlockGameSound();
    setBusy(true);
    setError(null);
    try {
      const j = await api<Joined>("/api/v1/live/join", {
        method: "POST", body: { pin: info.pin, nickname, pattern: info.roomCheck ? pattern : null, character,
          team: info.teamDevices === "SHARED" ? team : null,
          members: info.teamDevices === "SHARED" ? members.map((m) => m.trim()).filter(Boolean) : null,
          details: info.teamDevices === "SHARED" ? null : detailsBody(prompt, typed),
          // The encrypted grade/course/key a school system put in this student's link (?d=); the server reads it.
          detailsToken: linkToken },
      });
      if (info.teamDevices !== "SHARED" && detailsBody(prompt, typed)) storeDetails(typed);
      const who = await currentIdentity();
      const seat = who ? { ...j, who } : j;
      save(seat);
      setJoined(seat);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not join you to the game. Please try again.");
      // A wrong pattern: start again from an empty pad (the screen may also show a new one by now).
      if (e instanceof ApiError && e.code === "wrong_room_pattern") setPattern([]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setCharacter(loadCharacter());
    const p = params.get("pin");
    if (p) lookUp(p);
    else {
      // A bare /play after typing the PIN on this page: back into this tab's own game, unless it was left or has finished.
      currentIdentity().then((who) => {
        const back = saved(null, who);
        if (back) setJoined(back);
      });
    }
    // Someone who came from their school's own system goes back to their dashboard there at the end.
    api<{ schoolSystemUrl: string | null; school: { brand: { joinLook?: JoinLook } | null } | null }>("/api/v1/me").then((m) => {
      setBackUrl(m.schoolSystemUrl);
      setOwnLook(m.school?.brand?.joinLook);
    }).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ?auto=1 (the "Join" in a student's school system): a signed-in student of the game's school joins at once.
  useEffect(() => {
    // It joins at once only when the game asks for nothing the student has yet to give; otherwise they see the optional
    // boxes first (and can still join with all of them empty).
    // From the school's link (?d=, with the PIN) the student is named by the school system: straight into the game.
    const fromLink = !!linkToken && info?.joinAs === "GUEST" && info.teamDevices !== "SHARED";
    if ((info?.joinAs === "SIGNED_IN" || fromLink) && params.get("auto") === "1" && !autoJoined.current
        && (!!linkToken || !needsTyping(prompt))) {
      autoJoined.current = true;
      join();
    }
  }, [info]); // eslint-disable-line react-hooks/exhaustive-deps

  if (joined) {
    return <SayProvider locale={locale}><PlayerGame url={joined.cometdUrl} pin={joined.pin} ticket={joined.ticket} name={joined.name}
                       quizTitle={joined.quizTitle} brand={joined.brand} lookGrade={joined.lookGrade} character={joined.character ?? null}
                       backUrl={joined.guest ? null : backUrl} t={t}
                       prizeGameId={joined.guest ? null : joined.gameId}
                       onRejected={(message) => { setJoined(null); setInfo(null); setError(message); }} /></SayProvider>;
  }

  const problem = error && <div id="join-error" className="gl-alert danger" role="alert">{say.known(error)}</div>;
  const leave = (
    <>
      <LanguagePicker locale={locale} onChange={setLocale} label={t("language")} />
      <Link href="/">{t("leave")}</Link>
    </>
  );

  if (!info) {
    return (
      <SayProvider locale={locale}>
        <GameLook grade={null} kind="player" scene={false}>
          <ToyFilter />
          {/* Until the PIN is known only a signed-in visitor's own school can be asked how the page should look. */}
          <JoinStage look={ownLook ?? platformLook} title={t("joinTitle")} note={t("joinSubtitle")} actions={leave}
                     show={<Podium digits={pin.replace(/\D/g, "").length} />}>
            <form className="j-sheet" onSubmit={(e) => { e.preventDefault(); lookUp(pin); }}>
              <PinBoxes value={pin} onChange={(v) => { setPin(v); setError(null); }} label={t("gamePin")} invalid={!!error}
                        describedBy={error ? "join-error" : undefined} />
              {problem}
              <button className="gl-btn gl-btn-big" type="submit" disabled={busy}>{busy ? t("looking") : t("enter")}</button>
              <details className="gl-keyboard-help">
                <summary>{t("keyboardNote")}</summary>
                <ul>
                  <li>{say.parts("Type the PIN and press {enter} to join.", { enter: <kbd>{say("Enter")}</kbd> })}</li>
                  <li>{say.parts("Press {one}, {two}, {three} or {four} to choose the first, second, third or fourth answer.", { one: <kbd>1</kbd>, two: <kbd>2</kbd>, three: <kbd>3</kbd>, four: <kbd>4</kbd> })}</li>
                  <li>{say.parts("Or press {tab} to move between answers and {enter} or {space} to choose one.", { tab: <kbd>{say("Tab")}</kbd>, enter: <kbd>{say("Enter")}</kbd>, space: <kbd>{say("Space")}</kbd> })}</li>
                  <li>{say.parts("If your teacher turns on Confidence, press {one} to {three} to bet points, or {zero} for No boost.", { one: <kbd>1</kbd>, three: <kbd>3</kbd>, zero: <kbd>0</kbd> })}</li>
                  <li>{say.parts("In a pin question, use the arrow keys to move your pin, then press {enter}.", { enter: <kbd>{say("Enter")}</kbd> })}</li>
                </ul>
              </details>
            </form>
            <ol className="j-steps">
              {[say("Enter the PIN"), say("Pick a name and character"), say("Play with your class")].map((step, i) => (
                <li key={i}><b aria-hidden="true">{i + 1}</b>{step}</li>
              ))}
            </ol>
          </JoinStage>
        </GameLook>
      </SayProvider>
    );
  }

  const shared = info.teamDevices === "SHARED";
  const asGuest = info.joinAs === "GUEST" && !shared;
  const nicknameField = (
    <div className="gl-field">
      <label htmlFor="nickname">{t("nickname")}</label>
      <div className="j-row">
        <input id="nickname" name="nickname" type="text" autoComplete="nickname" value={nickname} maxLength={20} autoFocus={!linkToken}
               onChange={(e) => { setNickname(e.target.value); setError(null); }} placeholder={say("e.g. Sam")}
               aria-describedby="nickname-hint" />
        <button type="button" className="gl-quiet" onClick={() => { setNickname(suggestNickname()); setError(null); }}>
          {t("suggestName")}
        </button>
      </div>
      <span id="nickname-hint" className="hint">
        {linkToken ? say("Not needed when you come from your school's link. Fill it in only if joining fails.") : t("nicknameHint")}
      </span>
    </div>
  );
  const picker = <CharacterPicker value={character} onChange={pickCharacter} banned={banned} />;
  const room = info.roomCheck && <PatternPad value={pattern} onChange={(update) => { setPattern(update); setError(null); }} />;
  const game = t("gamePin") + " " + formatPin(info.pin);

  return (
    <SayProvider locale={locale}>
      <GameLook grade={info.lookGrade} kind="player" scene={false}>
        <ToyFilter />
        <JoinStage look={info.brand.joinLook} brand={info.brand} title={info.quizTitle} actions={leave}
                   note={info.brand.owner === "school" && !info.brand.logoUrl ? undefined : info.workspaceName} pill={game}
                   show={info.joinAs === "SIGNED_IN" || asGuest
                     ? <ChosenCharacter character={character}
                                        name={info.joinAs === "SIGNED_IN" ? info.name ?? "" : nickname.trim() || (linkToken ? say("You") : t("nickname"))} />
                     : <Podium />}>
          {info.joinAs === "GUEST" && info.signInUrl && (
            <div className="j-note">
              <p>{say("A student of {workspaceName}? Sign in to play as yourself and keep your result. Or join with a nickname:", { workspaceName: info.workspaceName })}</p>
              <a className="gl-quiet" href={info.signInUrl}>{t("signInSchool")}</a>
            </div>
          )}
          {info.joinAs === "SIGNED_IN" && (
            <form className="j-sheet" onSubmit={(e) => { e.preventDefault(); join(); }}>
              <p className="j-as">{t("playingAs", { name: info.name ?? "" })}</p>
              {prompt && !linkToken && !shared && <JoinDetailsFields prompt={prompt} value={typed} onChange={setTyped} />}
              {picker}
              <div className="j-foot">
                {problem}
                <button className="gl-btn gl-btn-big" type="submit" disabled={busy} autoFocus>{busy ? t("joining") : t("joinGame")}</button>
              </div>
            </form>
          )}
          {shared && info.teams && (
            <form className="j-sheet" onSubmit={(e) => { e.preventDefault(); join(); }}>
              <fieldset className="gl-field gl-team-pick">
                <legend>{say("Your team")}</legend>
                {info.teams.map((name, i) => (
                  <label key={i} className={"gl-team-option" + (team === i + 1 ? " is-chosen" : "")}>
                    <input type="radio" name="team" checked={team === i + 1}
                           onChange={() => { setTeam(i + 1); setError(null); }} />
                    <span className={"team-badge team-" + (i + 1)}>{name}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="gl-field">
                <legend>{say("Who is playing on this device?")}</legend>
                <span id="members-hint" className="hint">{say("First names only, up to {max_members}. Only your teacher sees them.", { max_members: MAX_MEMBERS })}</span>
                {members.map((m, i) => (
                  <input key={i} type="text" value={m} maxLength={20} autoComplete="off" aria-describedby="members-hint"
                         aria-label={say("First name {n}", { n: (i + 1) })}
                         onChange={(e) => { const next = [...members]; next[i] = e.target.value; setMembers(next); setError(null); }} />
                ))}
                {members.length < MAX_MEMBERS && (
                  <button type="button" className="gl-quiet" onClick={() => setMembers([...members, ""])}>{say("Add a name")}</button>
                )}
              </fieldset>
              {room}
              <div className="j-foot">
                {problem}
                <button className="gl-btn gl-btn-big" type="submit"
                        disabled={busy || team === null || !members.some((m) => m.trim().length >= 2)
                          || (!!info.roomCheck && pattern.length < 4)}>
                  {busy ? say("Joining…") : say("Join as this team")}
                </button>
              </div>
            </form>
          )}
          {asGuest && (
            <form className="j-sheet" onSubmit={(e) => { e.preventDefault(); join(); }}>
              {linkToken ? (
                <>
                  <div className="j-from">
                    <span className="j-tick" aria-hidden="true">✓</span>
                    <p><b>{say("Joining from your school")}</b> {say("Your school gives your name, so no nickname is needed.")}</p>
                  </div>
                  {/* Kept for a link the school system sent without a name: it opens when joining fails. */}
                  <details className="j-more" open={!!error || !!nickname}>
                    <summary>{t("nickname")}</summary>
                    {nicknameField}
                  </details>
                </>
              ) : nicknameField}
              {prompt && !linkToken && <JoinDetailsFields prompt={prompt} value={typed} onChange={setTyped} />}
              {picker}
              {room}
              <div className="j-foot">
                {problem}
                <button className="gl-btn gl-btn-big" type="submit"
                        disabled={busy || (!linkToken && nickname.trim().length < 2) || (!!info.roomCheck && pattern.length < 4)}>
                  {busy ? t("joining") : t("joinGame")}
                </button>
              </div>
            </form>
          )}
          {info.joinAs === "SIGN_IN_FIRST" && (
            <div className="j-sheet">
              <div className="gl-alert">{say("This game is for signed-in students of {workspaceName}. Sign in, and you'll come straight back to it.", { workspaceName: info.workspaceName })}</div>
              {problem}
              {info.signInUrl && <a className="gl-btn gl-btn-big" href={info.signInUrl}>{t("signInSchool")}</a>}
            </div>
          )}
          <button type="button" className="j-link" onClick={() => { setInfo(null); setError(null); }}>{t("anotherPin")}</button>
        </JoinStage>
      </GameLook>
    </SayProvider>
  );
}
