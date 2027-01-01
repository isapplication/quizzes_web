"use client";

import Link from "next/link";
import { useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { AssignmentSummary, dueText, fromLocalInput, opensText } from "@/lib/assignments";
import { allowedGames, BREAK_CHOICES, gameCardText, gameTitle, isPuzzle, type Game } from "@/lib/arcade";
import { groupName, myGroups } from "@/lib/classGroups";
import { puzzleCardText } from "@/lib/soloPuzzle";
import { isIndependent, useMe } from "@/lib/me";
import { ShareLinks } from "@/components/ShareLinks";
import type { HostTarget } from "@/components/HostGame";
import { HowToPlay } from "@/components/HowToPlay";
import { useSay } from "@/lib/say";
import { arcadeHowTo, arcadeScenes } from "@/lib/howToPlay";

/**
 * "Assign it": the same quiz done at each student's own pace instead of live. For a class (its students see it on
 * their home page) or anyone with the link, with an optional open time, due time and late work; then the link to share.
 */
export function AssignBox({ target, story = false }: {
  target: HostTarget;
  /** A story is read from first page to last: nothing that moves its pages, repeats them or marks them together. */
  story?: boolean;
}) {
  const say = useSay();
  const me = useMe();
  const school = !isIndependent(me);
  const [classCode, setClassCode] = useState("");
  const [signedInOnly, setSignedInOnly] = useState(false);
  const [practice, setPractice] = useState(false);
  const [due, setDue] = useState("");
  // The schedule (gap 2): empty opens it now; late work only means something with a due time.
  const [opens, setOpens] = useState("");
  const [allowLate, setAllowLate] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  // Hand in at the end (gap 4): nothing is marked until the student hands in, so nothing may react to each answer.
  const [handIn, setHandIn] = useState(false);
  // Test mode (gap 14): handed in at the end, no right or wrong shown to the student, and a focus check for the teacher.
  const [testMode, setTestMode] = useState(false);
  // Redemption (gap 16): a missed question comes back once at the end, for half credit.
  const [redemption, setRedemption] = useState(false);
  // The goals, all optional and kept as typed so an empty box means "no goal" (V60).
  const [targetCorrect, setTargetCorrect] = useState("");
  const [targetAccuracy, setTargetAccuracy] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("1");
  // Arcade (V64): a game students play as they answer; None is the plain assignment every teacher knows.
  const [game, setGame] = useState<Game>("NONE");
  const [breakEvery, setBreakEvery] = useState<number>(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<AssignmentSummary | null>(null);
  // Gap 29: the same assignment for more classes at once, to compare them afterwards.
  const [alsoClasses, setAlsoClasses] = useState<string[]>([]);
  const [extras, setExtras] = useState<AssignmentSummary[]>([]);
  const [copied, setCopied] = useState(false);

  async function assign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        ...target, requireSignIn: school && signedInOnly, practice: practice && !redemption, redemption,
        // The picker gives local time; the API wants an instant.
        dueAt: fromLocalInput(due), opensAt: fromLocalInput(opens), allowLate: !!due && allowLate, shuffle,
        // An empty goal box is no goal at all, not zero; the server checks the numbers against the quiz.
        targetCorrect: targetCorrect ? Number(targetCorrect) : null,
        targetAccuracy: practice && !redemption && targetAccuracy ? Number(targetAccuracy) : null,
        maxAttempts: Number(maxAttempts) || 1,
        game, breakEvery: game === "NONE" || isPuzzle(game) ? null : breakEvery, handIn: handIn || testMode, testMode,
      };
      const first = await api<AssignmentSummary>("/api/v1/assignments", { method: "POST", body: { ...body, classCode: classCode || null } });
      setMade(first);
      const more: AssignmentSummary[] = [];
      for (const c of alsoClasses.filter((x) => x !== classCode)) {
        more.push(await api<AssignmentSummary>("/api/v1/assignments", { method: "POST", body: { ...body, classCode: c } }));
        setExtras([...more]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not make the assignment. Please try again.");
    }
    setBusy(false);
  }

  async function copy() {
    if (!made) return;
    try {
      await navigator.clipboard.writeText(made.link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (made) {
    return (
      <div className="card stack" aria-live="polite">
        <h2>{say("Assigned")}</h2>
        <p style={{ margin: 0 }}>{say("Students open this link and do it at their own pace")}{made.classCode && <>{" "}{say("(the students of {batch} also see it on their home page)", { batch: groupName(made) })}</>}.
          {opensText(made.opensAt) && <>{" "}{say("{opensAt}: students can open the link before then, but start only then.", { opensAt: say.known(opensText(made.opensAt)) ?? "" })}</>}
          {made.dueAt && <> {say.known(dueText(made.dueAt, say))}{made.allowLate && say(", late work accepted")}.</>}
          {made.shuffle && <>{" "}{say("Each student gets their own order of questions and answers.")}</>}
          {made.testMode && <>{" "}{say("A test: students are not told whether answers are right, and you see how often each one left the page.")}</>}
          {made.handIn && !made.testMode && <>{" "}{say("Students can skip questions, go back and change answers; it is marked when they hand it in.")}</>}
          {made.redemption && <>{" "}{say("Second chance: a missed question comes back once at the end, and a right answer then earns half the points.")}</>}
          {made.practice && !made.redemption && <>{" "}{say("Practice: wrong answers come back at the end, up to 2 more times.")}</>}
          {made.targetCorrect && <>{" "}{say("They finish as soon as they have {targetCorrect} right.", { targetCorrect: made.targetCorrect })}</>}
          {made.targetAccuracy && <>{" "}{say("Wrong questions come back until they are {targetAccuracy}% right.", { targetAccuracy: made.targetAccuracy })}</>}
          {made.maxAttempts !== undefined && made.maxAttempts > 1
            && <>{" "}{say("Each signed-in student can take it {maxAttempts} times.", { maxAttempts: made.maxAttempts })}</>}
          {made.game && made.game !== "NONE" && <>{" "}{say("Game: {title}. {game}", { title: say.known(gameTitle(made.game)), game: isPuzzle(made.game) ? puzzleCardText(made.game, say) : say.known(gameCardText(made.breakEvery ?? 3, made.game)) })}</>}
        </p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <input type="text" readOnly value={made.link} aria-label={say("Assignment link")} style={{ flex: "1 1 260px", minWidth: 0 }}
                 onFocus={(e) => e.target.select()} />
          <button type="button" className="btn btn-primary" onClick={copy}>{copied ? say("Copied") : say("Copy link")}</button>
        </div>
        <ShareLinks link={made.link} />
        {/* The link exists now: how the game students are about to open runs, beside the link itself. */}
        {made.game && made.game !== "NONE"
          && <HowToPlay game={gameTitle(made.game)} how={arcadeHowTo(made.game, made.breakEvery ?? 3)}
                       scenes={arcadeScenes(made.game, made.breakEvery ?? 3)} folded />}
        {extras.length > 0 && (
          <p style={{ margin: 0 }}>{say.parts("Also made for {classes}. {compare} once they have done it.", {
            classes: extras.map((x, i) => (
              <span key={x.assignmentId}>{i > 0 && ", "}<Link href={"/teacher/assignments/" + x.assignmentId}>{groupName(x)}</Link></span>
            )),
            compare: <Link href="/teacher/reports/compare">{say("Compare the classes")}</Link>,
          })}</p>
        )}
        <p style={{ margin: 0 }}>
          <Link href={"/teacher/assignments/" + made.assignmentId}>{say("See who has done it")}</Link> ·{" "}
          <button type="button" className="btn-inline" onClick={() => { setMade(null); setCopied(false); setExtras([]); setAlsoClasses([]); }}>{say("Assign it again")}</button>
        </p>
      </div>
    );
  }

  return (
    <form className="card stack" onSubmit={assign}>
      <h2>{say("Assign it")}</h2>
      <p className="muted" style={{ margin: 0 }}>{say("Each student does it on their own device, at their own pace, with no timer. You see everyone's answers afterwards.")}</p>
      <div className="row" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        {school && me.classes.length > 0 && (
          <FloatingSelect id="assign-class" label={say("For")} value={classCode} onChange={(e) => setClassCode(e.target.value)}>
            <option value="">{say("Anyone with the link")}</option>
            {myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
          </FloatingSelect>
        )}
        {school && me.classes.length > 1 && classCode !== "" && (
          <fieldset className="field">
            <legend>{say("Also give it to")}</legend>
            {myGroups(me).filter((g) => g.code !== classCode).map(({ code: c, name }) => (
              <label key={c} className="row">
                <input type="checkbox" checked={alsoClasses.includes(c)}
                       onChange={() => setAlsoClasses((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))} />{name}
              </label>
            ))}
          </fieldset>
        )}
        <FloatingInput id="assign-opens" label={say("Opens (optional)")} type="datetime-local" value={opens}
                       floated aria-describedby="assign-opens-hint" onChange={(e) => setOpens(e.target.value)} />
        <FloatingInput id="assign-due" label={say("Due (optional)")} type="datetime-local" value={due}
                       floated onChange={(e) => setDue(e.target.value)} />
      </div>
      <p className="hint" id="assign-opens-hint" style={{ margin: 0 }}>{say("Empty opens it now. With no due date it stays open until you close it.")}</p>
      {due && (
        <label className="check">
          <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
          <span>{say("Accept late work")}{" "}<span className="muted">{say("(after the due time students can still finish; their work shows as late)")}</span></span>
        </label>
      )}
      {school && (
        <label className="check">
          <input type="checkbox" checked={signedInOnly} onChange={(e) => setSignedInOnly(e.target.checked)} />
          <span>{say("Only signed-in students of {name}", { name: me.school.name })}{" "}<span className="muted">{say("(results saved to each student)")}</span></span>
        </label>
      )}
      {!story && <>
      <label className="check">
        <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />
        <span>{say("Shuffle questions and answers")}{" "}<span className="muted">{say("(each student gets their own order, so copying is harder)")}</span></span>
      </label>
      <label className="check">
        <input type="checkbox" checked={testMode} aria-describedby="assign-test-hint" onChange={(e) => {
          setTestMode(e.target.checked);
          // A test is handed in at the end, so what reacts to each answer is switched off, as for Hand in.
          if (e.target.checked) { setPractice(false); setRedemption(false); setTargetCorrect(""); setGame("NONE"); }
        }} />
        <span>{say("Test mode")}</span>
      </label>
      <p className="hint" id="assign-test-hint" style={{ margin: 0 }}>{say("A plain formal assessment. Students skip, go back and change answers, then hand in; they are not told whether any answer is right, not even afterwards, and you see how often each one left the page. Students are told this before they start. Handed in at the end, so not with practice, “Done after”, a game or flashcards.")}</p>
      <label className="check">
        <input type="checkbox" checked={handIn || testMode} disabled={testMode} aria-describedby="assign-hand-in-hint" onChange={(e) => {
          setHandIn(e.target.checked);
          // These react to each answer as it is given, so they can't wait for the hand-in.
          if (e.target.checked) { setPractice(false); setRedemption(false); setTargetCorrect(""); setGame("NONE"); }
        }} />
        <span>{say("Hand in at the end")}</span>
      </label>
      <p className="hint" id="assign-hand-in-hint" style={{ margin: 0 }}>{say("Students can skip a question and come back, change answers, and check them all on a review screen. Nothing is marked until they hand in. Not with practice, “Done after”, a game or flashcards.")}</p>
      <label className="check">
        <input type="checkbox" checked={practice} disabled={handIn || testMode} onChange={(e) => { setPractice(e.target.checked); if (e.target.checked) setRedemption(false); }} aria-describedby="assign-practice-hint" />
        <span>{say("Practice")}</span>
      </label>
      <p className="hint" id="assign-practice-hint" style={{ margin: 0 }}>{say("A question answered wrong comes back at the end, up to 2 more times. The score counts first tries only.")}</p>
      <label className="check">
        <input type="checkbox" checked={redemption} disabled={handIn || testMode} aria-describedby="assign-redemption-hint"
               onChange={(e) => { setRedemption(e.target.checked); if (e.target.checked) { setPractice(false); setTargetAccuracy(""); } }} />
        <span>{say("Second chance")}</span>
      </label>
      <p className="hint" id="assign-redemption-hint" style={{ margin: 0 }}>{say("A question answered wrong comes back once at the end. A right answer then earns half the points. Not with an accuracy goal, hand in or a test.")}</p>
      <div className="row" style={{ gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div className="field" style={{ flex: "0 1 190px" }}>
          <FloatingInput id="assign-target-correct" label={say("Done after (optional)")} type="number" inputMode="numeric"
                         min={1} step={1} value={targetCorrect} disabled={handIn || testMode}
                         aria-describedby="assign-target-correct-hint" onChange={(e) => setTargetCorrect(e.target.value)} />
          <p className="hint" id="assign-target-correct-hint" style={{ margin: "4px 0 0" }}>{say("Questions right. A student finishes there, however many are left.")}</p>
        </div>
        {practice && !redemption && (
          <div className="field" style={{ flex: "0 1 190px" }}>
            <FloatingInput id="assign-target-accuracy" label={say("Accuracy goal (optional)")} type="number"
                           inputMode="numeric" min={1} max={100} step={1} value={targetAccuracy}
                           aria-describedby="assign-target-accuracy-hint" onChange={(e) => setTargetAccuracy(e.target.value)} />
            <p className="hint" id="assign-target-accuracy-hint" style={{ margin: "4px 0 0" }}>{say("Per cent right. Wrong questions keep coming back until a student reaches it.")}</p>
          </div>
        )}
        <div className="field" style={{ flex: "0 1 190px" }}>
          <FloatingInput id="assign-max-attempts" label={say("Attempts each")} type="number" inputMode="numeric"
                         min={1} max={10} step={1} value={maxAttempts} aria-describedby="assign-max-attempts-hint"
                         onChange={(e) => setMaxAttempts(e.target.value)} />
          <p className="hint" id="assign-max-attempts-hint" style={{ margin: "4px 0 0" }}>{say("1 to 10, for signed-in students. Anyone doing it with a nickname is not recognised, so their tries are not counted.")}</p>
        </div>
      </div>
      <fieldset className="pub-fieldset stack">
        <legend className="reg-legend">{say("Game")}</legend>
        <label className="check">
          <input type="radio" name="assign-game" value="NONE" checked={game === "NONE"} onChange={() => setGame("NONE")} />
          <span>{say("None")}{" "}<span className="muted">{say("(questions only)")}</span></span>
        </label>
        {allowedGames(me.school.arcadeGames).map((g) => (
          <label key={g} className="check">
            <input type="radio" name="assign-game" value={g} checked={game === g} onChange={() => setGame(g)} disabled={handIn || testMode}
                   aria-describedby="assign-oasis-hint" />
            <span>{say.known(gameTitle(g))}</span>
          </label>
        ))}
        <p className="hint" id="assign-oasis-hint" style={{ margin: 0 }}>
          {isPuzzle(game) ? <>{puzzleCardText(game, say)}{" "}{say("Wrong answers never take anything away, and scores are the same as without the game.")}</>
            : <>{say.known(gameCardText(breakEvery, game === "NONE" ? "OASIS" : game))}{" "}{say("Wrong answers never take anything away, and scores are the same as without the game. Kindergarten to Grade 2 quizzes build by themselves.")}</>}</p>
        {game !== "NONE" && <HowToPlay game={gameTitle(game)} how={arcadeHowTo(game, breakEvery)} scenes={arcadeScenes(game, breakEvery)} folded />}
        {game !== "NONE" && !isPuzzle(game) && (
          <FloatingSelect id="assign-break-every" label={say("Build break after every")} value={breakEvery}
                          onChange={(e) => setBreakEvery(Number(e.target.value))}>
            {BREAK_CHOICES.map((n) => <option key={n} value={n}>{say("{n} questions", { n })}</option>)}
          </FloatingSelect>
        )}
      </fieldset>
      </>}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={busy}>{busy ? say("Assigning…") : say("Assign")}</button>
      </div>
    </form>
  );
}
