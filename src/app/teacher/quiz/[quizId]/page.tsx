"use client";

import { Check, CircleHelp, Copy, Languages, Pencil, Play, Printer, Send, UsersRound } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DeletedQuiz } from "@/components/QuizTrash";
import { AppFrame } from "@/components/AppFrame";
import { AnswerShape } from "@/components/AnswerShape";
import { AssignBox } from "@/components/AssignBox";
import { HostGame } from "@/components/HostGame";
import { RewriteBox } from "@/components/RewriteBox";
import { ShareLinks } from "@/components/ShareLinks";
import { SharingWindow } from "@/components/staff/SharingWindow";
import { api, ApiError } from "@/lib/api";
import { allowedGames, type Game, gameTitle, isPuzzle } from "@/lib/arcade";
import type { AssignmentSummary } from "@/lib/assignments";
import { gradeLabel, QuizView, TYPE_LABEL } from "@/lib/content";
import { type AnswerKey, keyText } from "@/lib/questionTypes";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import type { SkillGameName } from "@/lib/skillGames/round";
import { PageLink } from "@/components/PageLink";
import { SolidPicture } from "@/components/live/Solid";
import { Picture } from "@/components/Picture";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { puzzleCardText } from "@/lib/soloPuzzle";
import { shown } from "@/lib/media";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { useSay } from "@/lib/say";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";

export default function QuizPage() {
  return (
    <AppFrame>
      <Quiz />
    </AppFrame>
  );
}

function Quiz() {
  const say = useSay();
  const { quizId } = useParams<{ quizId: string }>();
  const me = useMe();
  const router = useRouter();
  const [view, setView] = useState<QuizView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [copying, setCopying] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [choosingWho, setChoosingWho] = useState(false);
  // New gaps run N22: a one-click, no-score, no-report link for casual drilling.
  const [practiceLink, setPracticeLink] = useState<AssignmentSummary | null>(null);
  const [makingPracticeLink, setMakingPracticeLink] = useState(false);
  const [practiceLinkCopied, setPracticeLinkCopied] = useState(false);
  /** Cube Lines and Tower can go on a practice link: the choice is asked before the link is made. */
  const practiceGames = allowedGames(me.school.arcadeGames).filter((g) => isPuzzle(g));
  const [choosingPractice, setChoosingPractice] = useState(false);
  const [practiceGame, setPracticeGame] = useState<Game>("NONE");

  const load = useCallback(() => {
    api<QuizView>("/api/v1/content/quizzes/" + quizId)
      .then((opened) => { setView(opened); setDeleted(false); })
      .catch((e: unknown) => {
        // A quiz with only a draft opens in the editor.
        if (e instanceof ApiError && e.code === "not_published") router.replace("/teacher/quiz/" + quizId + "/edit");
        else if (e instanceof ApiError && e.code === "archived" && me.quizFolders) setDeleted(true);
        else setError(e instanceof Error ? e.message : "IS Quiz could not load this quiz.");
      });
  }, [quizId, router, me.quizFolders]);
  useEffect(load, [load]);

  async function duplicate() {
    setCopying(true);
    setError(null);
    try {
      const copy = await api<{ quizId: string }>("/api/v1/content/quizzes/" + quizId + "/duplicate", { method: "POST" });
      router.push("/teacher/quiz/" + copy.quizId + "/edit");
    } catch (e) {
      setError(e instanceof Error ? e.message : "IS Quiz could not copy this quiz.");
      setCopying(false);
    }
  }

  /**
   * New gaps run N22: a one-click "practice link" for casual drilling — no score to record, no due date, and it
   * never shows up in the teacher's own assignment list or reports.
   */
  async function makePracticeLink() {
    setMakingPracticeLink(true);
    setError(null);
    try {
      const made = await api<AssignmentSummary>("/api/v1/assignments/practice-link", { method: "POST", body: { quizId, game: practiceGame } });
      setPracticeLink(made);
      setChoosingPractice(false);
      setPracticeLinkCopied(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Quiz could not make a practice link for this quiz.");
    } finally {
      setMakingPracticeLink(false);
    }
  }

  async function copyPracticeLink() {
    if (!practiceLink) return;
    try {
      await navigator.clipboard.writeText(practiceLink.link);
      setPracticeLinkCopied(true);
    } catch {
      setPracticeLinkCopied(false);
    }
  }

  async function toggleShared() {
    if (!view) return;
    setSharing(true);
    setError(null);
    try {
      const shared = !view.quiz.shared;
      await api("/api/v1/content/quizzes/" + quizId + "/shared", { method: "PUT", body: { shared } });
      setView({ ...view, quiz: { ...view.quiz, shared } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "IS Quiz could not change sharing for this quiz.");
    } finally {
      setSharing(false);
    }
  }

  if (deleted) return <DeletedQuiz quizId={quizId} onRestored={load} />;
  if (error && !view) return <ErrorState message={say.known(error)} />;
  if (!view) return <LoadingState label={say("Loading the quiz")} />;
  const q = view.quiz;
  const owner = q.ownerUserId === me.userId;
  const canEdit = q.source !== "BANK" && (owner || isSchoolAdmin(me));

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={q.title} description={
        <span className="con-quiz-facts">
          {q.kind === "STORY" && <span className="chip">{say("Story")}</span>}
          <span className="chip">{say.known(q.subject)}</span>
          <span>
            {say.known(gradeLabel(q.grade, say))}
            {q.course && <> · {q.course}</>}
            {q.standard && <> · {q.standard}</>}
            {q.source === "BANK" && <>{" "}{say("· IS Quiz bank {bankRef}", { bankRef: q.bankRef ?? "" })}</>}
            {q.shared && !owner && <>{" "}{say("· shared with school staff")}</>}
            {q.shared && owner && <>{" "}{say("· shared with your school's staff")}</>}
            {q.source === "LIBRARY" && q.originLibraryQuizId && (
              <> · {say.parts("Copied from the {link} (version {version})", { link: <Link href={"/library/" + q.originLibraryQuizId}>{say("IS Quiz library")}</Link>, version: q.originVersionNo })}</>
            )}
            {q.source === "AI" && (
              <>
                {" "}{say("· AI Studio ({aiModel}, prompt {aiPromptVersion})", { aiModel: view.aiModel ?? "", aiPromptVersion: view.aiPromptVersion ?? "" })}</>
            )}
            {view.sourceUrl && <> · {say.parts("From {site}", { site: <PageLink address={view.sourceUrl} /> })}</>}
            {" "}· {say("version {n}", { n: view.versionNo })}
          </span>
        </span>
      } action={
        <>
          <a className="btn btn-primary" href="#host"><Play aria-hidden="true" />{say("Host a game")}</a>
          {canEdit && <a className="btn btn-light" href={"/teacher/quiz/" + quizId + "/edit"}><Pencil aria-hidden="true" />{say("Edit")}</a>}
          <MoreMenu label={say("More for {title}", { title: q.title })}>
            <button type="button" onClick={duplicate} disabled={copying}>
              <Copy aria-hidden="true" />{copying ? say("Copying…") : say("Duplicate")}
            </button>
            <a href="#assign"><Send aria-hidden="true" />{say("Assign it")}</a>
            <button type="button" onClick={practiceGames.length > 0 ? () => { setPracticeLink(null); setChoosingPractice(true); } : makePracticeLink} disabled={makingPracticeLink}>
              <Send aria-hidden="true" />{makingPracticeLink ? say("Making the link…") : say("Practice link (no score, no report)")}
            </button>
            <a href="#rewrite"><Languages aria-hidden="true" />{say("Rewrite with AI")}</a>
            <Link href="/teacher/how-to-play"><CircleHelp aria-hidden="true" />{say("Every way to play")}</Link>
            <Link href={"/teacher/quiz/" + quizId + "/worksheet"}><Printer aria-hidden="true" />{say("Print a worksheet")}</Link>
            {me.staffGroups && canEdit && (
              <button type="button" onClick={() => setChoosingWho(true)}><UsersRound aria-hidden="true" />{say("Share with colleagues…")}</button>
            )}
            {!me.staffGroups && owner && q.source !== "BANK" && (
              <button type="button" onClick={toggleShared} disabled={sharing}>
                <Send aria-hidden="true" />{q.shared ? say("Stop sharing with staff") : say("Share with school staff")}
              </button>
            )}
          </MoreMenu>
        </>
      } />
      {error && <ErrorState message={say.known(error)} />}
      {choosingWho && <SharingWindow quizId={quizId} title={q.title} asAdmin={!owner} onClose={() => setChoosingWho(false)}
                                     onSaved={(shared) => setView({ ...view, quiz: { ...q, shared } })} />}

      {choosingPractice && (
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); void makePracticeLink(); }}>
          <h2>{say("Practice link")}</h2>
          <FloatingSelect id="practice-game" label={say("Game")} value={practiceGame} aria-describedby={practiceGame === "NONE" ? undefined : "practice-game-hint"}
                          autoFocus onChange={(e) => setPracticeGame(e.target.value as Game)}>
            <option value="NONE">{say("None, questions only")}</option>
            {practiceGames.map((g) => <option key={g} value={g}>{say.known(gameTitle(g))}</option>)}
          </FloatingSelect>
          {isPuzzle(practiceGame) && <p className="hint" id="practice-game-hint" style={{ margin: 0 }}>{puzzleCardText(practiceGame, say)}</p>}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={makingPracticeLink}>{makingPracticeLink ? say("Making the link…") : say("Make the link")}</button>
            <button type="button" className="btn btn-light" onClick={() => setChoosingPractice(false)}>{say("Cancel")}</button>
          </div>
        </form>
      )}

      {practiceLink && (
        <div className="card stack" aria-live="polite">
          <h2>{say("Practice link")}</h2>
          <p style={{ margin: 0 }}>{say("Anyone with this link can drill the quiz's questions at their own pace, no sign-in needed. No score is recorded and it never shows up in your assignments or reports.")}</p>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <input type="text" readOnly value={practiceLink.link} aria-label={say("Practice link")}
                   style={{ flex: "1 1 260px", minWidth: 0 }} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-primary" onClick={copyPracticeLink}>
              {practiceLinkCopied ? say("Copied") : say("Copy link")}
            </button>
          </div>
          <ShareLinks link={practiceLink.link} />
        </div>
      )}

      <section id="host" className="con-quiz-section" aria-label={say("Host a live game")}>
        <HostGame target={{ quizId }} playable={q.playableCount} total={q.questionCount} grade={q.grade}
                  moving={view.questions.filter((x) => x.playableLive && (x.type === "QUIZ" || x.type === "TRUE_FALSE")).length}
                  suggestions={view.suggestions} themed={!!view.theme} editQuiz={canEdit ? "/teacher/quiz/" + quizId + "/edit" : undefined} />
      </section>
      <section id="assign" className="con-quiz-section" aria-label={say("Assign it")}>
        <AssignBox target={{ quizId }} story={me.stories && q.kind === "STORY"} />
      </section>

      <RewriteBox view={view} />

      <section className="stack con-stack-sm" aria-labelledby="quiz-questions">
        <div className="row con-tight">
          <h2 id="quiz-questions">{say("Questions")}</h2>
          <span className="badge-count">{view.questions.length}</span>
        </div>
        <ol className="question-list">
          {view.questions.map((question) => {
            const right = question.correctIndexes ?? (question.correctIndex >= 0 ? [question.correctIndex] : []);
            return (
            <li key={question.id} className="card con-question">
              <div className="con-question-head">
                <span className="chip">{say.known(TYPE_LABEL[question.type])}</span>
                <span className="muted">{question.timeLimitSeconds} s</span>
                {!question.playableLive && <span className="chip chip-new">{say("Not in live games yet")}</span>}
              </div>
              <p className="con-question-text"><bdi>{question.text}</bdi></p>
              <Picture picture={shown(question.image)} className="quiz-q-picture" />
              <SolidPicture solid={question.answer?.solid} />
              {question.choices.length > 0 && (
                <ul className="choice-list">
                  {question.choices.map((c, i) => (
                    <li key={i} className={right.includes(i) ? "correct" : ""}>
                      <AnswerShape index={i} size={16} />
                      <Picture picture={shown(question.choiceImages?.[i])} className="quiz-choice-picture" />
                      <span>{c}</span>
                      {right.includes(i) && <strong className="correct-label"><Check className="inline-icon" aria-hidden="true" />{say("Correct")}</strong>}
                    </li>
                  ))}
                </ul>
              )}
              {question.type === "POLL" && <p className="muted">{say("A poll has no right answer.")}</p>}
              {question.type !== "QUIZ" && question.type !== "TRUE_FALSE" && question.type !== "MULTI_SELECT"
                && question.type !== "POLL" && question.type !== "SLIDE" && (
                <p className="muted">{say("Answer: {answer}", { answer: say.known(describeAnswer(question.type, question.answer)) })}</p>
              )}
              {question.explanation && <p className="muted">{question.explanation}</p>}
            </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function describeAnswer(type: string, answer: Record<string, unknown>): string {
  if (type === "CATEGORISE" || type === "FILL_BLANKS" || type === "DRAG_WORDS" || type === "LABEL_DIAGRAM") return keyText(type, answer as AnswerKey, [], []) ?? "–";
  if (type === "SKILL_GAME") return SKILL_GAMES[answer.game as SkillGameName]?.title ?? "–";
  if (Array.isArray(answer.accept)) return (answer.accept as string[]).join(" or ");
  if (Array.isArray(answer.order)) return (answer.order as string[]).join(" → ");
  if (answer.answer !== undefined) return `${answer.answer} ${answer.unit ?? ""} (±${answer.tol})`;
  return "–";
}
