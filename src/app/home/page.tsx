"use client";

import { PinBoxes } from "@/components/live/JoinStage";
import { groupName, groupsLine, myGroups } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import Link from "next/link";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { GAME_MODES } from "@/components/Stage";
import { JoinSuggestion, LinkAccountOffer } from "@/components/MembershipBanners";
import { StandardFilter } from "@/components/StandardFilter";
import { Trend } from "@/components/Trend";
import { StudentProgress } from "@/components/StudentProgress";
import type { StudentReport, WeakQuestion } from "@/lib/reports";
import { isoDay } from "@/lib/reports";
import { StudentStandardsList } from "@/components/MasteryViews";
import { MyCourses, TeacherCourses } from "@/components/Courses";
import { TeacherCourseList } from "@/components/TeacherCourseList";
import { LearnPath } from "@/components/LearnPath";
import { ArrangedQuizzes } from "@/components/ArrangedQuizzes";
import { QuizArrangementProvider } from "@/components/QuizArrangement";
import { ColleagueQuizCard, OwnQuizCard } from "@/components/QuizCards";
import { AvatarRequests } from "@/components/AvatarRequests";
import { MyAvatar } from "@/components/MyAvatar";
import { ParentHome } from "@/components/ParentHome";
import { MyPrizes } from "@/components/Prizes";
import { ChoicesCard } from "@/components/ChoicesCard";
import { ProfileShelf } from "@/components/ProfileShelf";
import { ClassLeagueCard } from "@/components/ClassLeagueCard";
import { ClassWorldCard } from "@/components/ClassWorldCard";
import { MyHouseCard } from "@/components/houses/MyHouseCard";
import { MyChallenge } from "@/components/MyChallenge";
import { MyGoals } from "@/components/MyGoals";
import { SoloArcade } from "@/components/SoloArcade";
import { DueReviewShelf } from "@/components/DueReviewShelf";
import { LevelCard } from "@/components/LevelCard";
import { StreakBadge } from "@/components/StreakBadge";
import { MyAnswerReview } from "@/components/MyAnswerReview";
import { CoursePicker } from "@/components/CoursePicker";
import { asksGrades } from "@/lib/courses";
import { StarterShelf } from "@/components/StarterShelf";
import { FirstStepsCard } from "@/components/FirstStepsCard";
import { ReadyForRevision } from "@/components/ReadyForRevision";
import { TemplateSelector } from "@/components/TemplateSelector";
import { normalizePin } from "@/lib/pin";
import { LanguagePicker } from "@/components/LanguagePicker";
import { dirOf, type Key } from "@/lib/i18n";
import { type Phrase, type Say, SayProvider, sayIn, useSay } from "@/lib/say";
import { useLocale } from "@/lib/useLocale";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, QuizSummary } from "@/lib/content";
import { AssignmentSummary, dueSoonText, dueText, MyAssignment, opensText, rightText, scheduleText } from "@/lib/assignments";
import { isIndependent, isSchoolAdmin, isStaff, useMe } from "@/lib/me";
import { GRADES } from "@/lib/school";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { MyWordListsCard } from "@/components/words/MyWordLists";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { toast } from "@/components/ui/Toast";
import { BookOpen, BookOpenText, Bot, Copy, Printer, Languages, Library, Lightbulb, ListChecks, MessageCircleQuestion, Pencil, Pin, PinOff, Play, Rocket, Sparkles, Trash2, type LucideIcon } from "lucide-react";

export default function HomePage() {
  return (
    <AppFrame>
      <Suspense>
        <Home />
      </Suspense>
    </AppFrame>
  );
}

function Home() {
  const me = useMe();
  if (me.role === "PARENT") return <ParentHome />;
  if (me.platformTeam && !isStaff(me)) return <PlatformHome />;
  return isStaff(me) ? <QuizArrangementProvider><TeacherHome /></QuizArrangementProvider> : <StudentHome />;
}

function PlatformHome() {
  const say = useSay();
  const me = useMe();
  return (
    <div className="stack">
      <PageHeader title={say("Welcome, {name}", { name: me.name })} description={say("IS Quiz platform team")} />
      <div className="tiles">
        <Link className="tile card" href="/platform">
          <h2>{say("Platform console")}</h2>
          <p>{say("Every school and teacher that signed up, sign-ups per day, and suspending or closing a workspace.")}</p>
        </Link>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- teachers and admins

type Tab = "quizzes" | "games" | "assignments" | "activity";
const TABS: { id: Tab; label: string }[] = [
  { id: "quizzes", label: "My quizzes" },
  { id: "games", label: "Games" },
  { id: "assignments", label: "Assignments" },
  { id: "activity", label: "Activity" },
];

/**
 * The teacher's dashboard: the grade picker on the first visit (a personal workspace's teacher, or a school's admin),
 * the admin's checklist, the starter shelf for the workspace's grades, then My quizzes, Games and Activity.
 */
function TeacherHome() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab") as Tab | null;
  const tab: Tab = asked && TABS.some((t) => t.id === asked) ? asked : "quizzes";
  const [grades, setGrades] = useState<number[]>(me.school.grades);
  const [changing, setChanging] = useState(false);
  // The teacher's own grades once chosen; until then every grade of the workspace.
  const [teach, setTeach] = useState<number[]>(me.teachGrades ?? []);
  const [showTemplates, setShowTemplates] = useState(false);
  const canPick = isIndependent(me) || isSchoolAdmin(me);
  const firstVisit = canPick && grades.length === 0;
  // Someone who is the admin and teaches sets the school up first; their own first steps follow in the same place.
  const hasSchoolList = isSchoolAdmin(me) && !isIndependent(me);

  return (
    <div className="stack">
      <PageHeader title={say("{greeting}, {name}", { greeting: say.known(greeting()), name: firstName(me.name) })}
                  description={<>{me.school.name}{me.classes.length > 0 && <> · {groupsLine(myGroups(me), say)}</>}</>} />
      <AvatarRequests />
      {me.firstSteps === "SHOWN" && !hasSchoolList && <FirstStepsCard />}
      <section aria-label={say("Start something")} className="quick-actions">
        <QuickAction href="/teacher/quiz/new" icon={Pencil} title={say("Create a quiz")} text={say("Write your own questions in the editor.")} />
        {me.stories && <QuickAction href="/teacher/quiz/new?kind=story" icon={BookOpenText} title={say("Write a story")} text={say("Pages to read, with check questions between them.")} />}
        <QuickAction href="/teacher/studio" icon={Sparkles} title={say("Draft with AI")} text={say("From a topic, a PDF or your notes.")} />
        <QuickAction onClick={() => setShowTemplates(true)} icon={Rocket} title={say("Quick launch")} text={say("Start from a ready-made game template.")} />
        <QuickAction href="/teacher/quick" icon={MessageCircleQuestion} title={say("Ask the class")} text={say("A quick question or an exit ticket, live in one click.")} />
        <QuickAction href="/teacher/paper" icon={Printer} title={say("Paper cards")} text={say("Print answer cards and tally the class with no devices.")} />
        <QuickAction href="/teacher/assistant" icon={Bot} title={say("Connect an AI assistant")} text={say("Let Claude or another assistant read your quizzes.")} />
        <QuickAction href="/library" icon={Library} title={say("Browse the library")} text={say("Host or copy a quiz for any grade.")} />
        <QuickAction href="/teacher/ideas" icon={Lightbulb} title={say("Get ideas")} text={say("Ready questions and lesson ideas, with no AI.")} />
        {me.wordLists && <QuickAction href="/teacher/words" icon={Languages} title={say("Word lists")} text={say("Words of a new language, practised until they stay.")} />}
      </section>
      {me.revision && <ReadyForRevision />}
      {showTemplates && (
        <TemplateSelector grade={me.grade ?? (grades[0] ?? 5)} onClose={() => setShowTemplates(false)}
                          onLaunched={(quizId) => router.push("/teacher/quiz/" + quizId + "/edit")} />
      )}
      {(firstVisit || changing) && (
        <FirstVisit school={!isIndependent(me)} current={grades} changing={changing}
                    onDone={(g) => { setGrades(g); setChanging(false); }} onCancel={() => setChanging(false)} />
      )}
      {grades.length > 0 && !changing && <CourseStep onTeach={setTeach} />}
      {hasSchoolList && <Checklist key={grades.join(",")} whenDone={me.firstSteps === "SHOWN" ? <FirstStepsCard /> : null} />}
      <LinkAccountOffer />
      <JoinSuggestion />
      {grades.length > 0 && !changing && (
        <StarterShelf grades={teach.length > 0 ? teach.filter((g) => grades.includes(g)) : grades} firstGrade={me.grade}
                      onChangeGrades={isSchoolAdmin(me) && !isIndependent(me) ? () => setChanging(true) : undefined} />
      )}

      <div className="tabs" id="my-quizzes" role="tablist" aria-label={say("Your dashboard")}>
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : undefined}
                  onClick={() => router.replace(t.id === "quizzes" ? "/home" : "/home?tab=" + t.id, { scroll: false })}>
            {say.known(t.label)}
          </button>
        ))}
      </div>
      {tab === "quizzes" && (
        <>
          {!me.revision && <WeakQuestionsWidget />}
          {me.quizFolders ? <ArrangedQuizzes whenNone={<NoQuizzesYet />} /> : <><MyQuizzes /><SharedByColleagues /></>}
        </>
      )}
      {tab === "games" && <Games />}
      {tab === "assignments" && <TeacherAssignments />}
      {tab === "activity" && <ActivityFeed />}
      {me.devTools && (
        <p className="muted">Development: <Link href="/dev/class-simulator">{say("class simulator")}</Link></p>
      )}
    </div>
  );
}

/**
 * The grades the workspace teaches, which pick its starter shelf from the library: a teacher's own on their first
 * visit, or a school's (its admin picks them on first landing and may change them later).
 */
function FirstVisit({ school, current, changing, onDone, onCancel }: {
  school: boolean;
  current: number[];
  changing: boolean;
  onDone: (grades: number[]) => void;
  onCancel: () => void;
}) {
  const say = useSay();
  const [grades, setGrades] = useState<number[]>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ grades: number[] }>("/api/v1/workspace/grades", { method: "POST", body: { grades } });
      onDone(r.grades);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save your grades. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section className="card stack first-visit" aria-labelledby="first-visit-title">
      <div>
        <h2 id="first-visit-title" style={{ margin: 0 }}>
          {school ? say("Which grades does your school teach?") : say("Pick the grades you teach")}
        </h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>{school ? say("We'll put ready-made quizzes for these grades on every teacher's home page.") : say("We'll put ready-made quizzes for them on your home page.")}
          {school && " " + say("You can change them later.")}
        </p>
      </div>
      <div className="checks">
        {GRADES.map((g) => {
          const on = grades.includes(g);
          return (
            <label key={g} className={on ? "on" : undefined}>
              <input type="checkbox" checked={on}
                     onChange={() => setGrades(on ? grades.filter((x) => x !== g) : [...grades, g])} />
              {g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}
            </label>
          );
        })}
      </div>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button className="btn btn-primary" type="button" onClick={save} disabled={busy || grades.length === 0}>
          {busy ? say("Saving…") : changing ? say("Save grades") : say("Show my starter quizzes")}
        </button>
        {changing && <button className="btn btn-light" type="button" onClick={onCancel}>{say("Cancel")}</button>}
      </div>
    </section>
  );
}

/**
 * What you teach: a school teacher's grades, then the courses. It shows until you have confirmed once (and once more
 * for a school teacher who confirmed courses before grades were asked), and for someone who
 * signed up before courses existed it says their grades' courses are already selected, so one click keeps them.
 */
function CourseStep({ onTeach }: { onTeach: (grades: number[]) => void }) {
  const say = useSay();
  const me = useMe();
  const [state, setState] = useState<"loading" | "ask" | "done">("loading");
  const [existing, setExisting] = useState(false);
  if (state === "done") return null;
  return (
    <div hidden={state === "loading"}>
      <CoursePicker
        title={existing ? say("Check your courses") : say("Which courses do you teach?")}
        intro={existing
          ? "We selected every course of your grades for you. Untick the ones you don't teach, then confirm. The library will show these first."
          : "We ticked the usual courses for each grade. Change them if you like, then continue. The library will show these first."}
        buttonLabel={existing ? "Looks right, keep these" : "Looks right, continue"}
        onLoaded={(m) => { setExisting(m.chosen > 0); const gradesDue = asksGrades(m, isIndependent(me)) && m.teachGrades.length === 0;
                         setState(m.reviewed && !gradesDue ? "done" : "ask"); }}
        onSaved={(m) => { onTeach(m.teachGrades); setState("done"); }} />
    </div>
  );
}

interface Setup {
  people: { done: boolean; fromPortal: boolean };
  grades: { done: boolean };
  brandDone: boolean;
  dismissed: boolean;
  signIn: { schoolPage: string | null };
}

/** The school admin's "Get started" list, until every step is done or they skip it; then {@code whenDone}. */
function Checklist({ whenDone }: { whenDone: ReactNode }) {
  const say = useSay();
  const [setup, setSetup] = useState<Setup | null>(null);

  useEffect(() => {
    api<Setup>("/api/v1/admin/setup").then(setSetup).catch(() => setSetup(null));
  }, []);

  if (!setup) return null;
  if (setup.dismissed) return whenDone;
  const items = [
    { done: setup.people.done, label: setup.people.fromPortal ? "Copy people from your school's system" : "Add your teachers and students",
      href: setup.people.fromPortal ? "/admin/setup" : "/admin/people" },
    { done: setup.grades.done, label: "Choose your school's grades", href: "/home" },
    { done: setup.brandDone, label: "Add your logo and colours", href: "/admin/brand" },
  ];
  if (items.every((i) => i.done)) return whenDone;

  async function skip() {
    try {
      setSetup(await api<Setup>("/api/v1/admin/setup/dismiss", { method: "POST", body: { dismissed: true } }));
    } catch {
      // The card stays; nothing else depends on it.
    }
  }

  return (
    <section className="card stack checklist" aria-labelledby="checklist-title">
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <h2 id="checklist-title" style={{ margin: 0 }}>{say("Get started")}</h2>
        <button type="button" className="btn btn-light" onClick={skip}>{say("Skip for now")}</button>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {say.parts("Your school is live. These steps are optional; you can come back to them from {link} in the menu.", { link: <Link href="/admin/setup">{say("Get started")}</Link> })}
      </p>
      <ul className="checklist-items">
        {items.map((i) => (
          <li key={i.label} className={i.done ? "done" : ""}>
            <span className="checklist-mark" aria-hidden="true">{i.done ? "✓" : ""}</span>
            {i.done ? <span>{say.known(i.label)}</span> : <Link href={i.href}>{say.known(i.label)}</Link>}
            <span className="sr-only">{i.done ? say("(done)") : say("(to do)")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NoQuizzesYet() {
  const say = useSay();
  return (
    <EmptyState icon={BookOpen} title={say("No quizzes yet")} action={
      <div className="row" style={{ gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        <Link className="btn btn-primary" href="/teacher/quiz/new">{say("Create a quiz")}</Link>
        <Link className="btn btn-light" href="/library">{say("Browse the library")}</Link>
        <Link className="btn btn-light" href="/teacher/studio">{say("Draft one with AI")}</Link>
      </div>
    }>{say("Write your own, pick a ready one, or let AI draft one for you.")}</EmptyState>
  );
}

function MyQuizzes() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState<string>("");
  const [standard, setStandard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(() => {
    api<QuizSummary[]>("/api/v1/content/quizzes/mine" + (standard ? "?standard=" + encodeURIComponent(standard) : "")).then(setQuizzes)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your quizzes."));
  }, [standard]);
  useEffect(load, [load]);

  const shown = useMemo(() => (quizzes ?? []).filter((q) =>
    (!query.trim() || q.title.toLowerCase().includes(query.trim().toLowerCase()))
    && (grade === "" || q.grade === Number(grade))), [quizzes, query, grade]);

  async function duplicate(q: QuizSummary) {
    setBusy(q.quizId);
    try {
      const copy = await api<{ quizId: string }>("/api/v1/content/quizzes/" + q.quizId + "/duplicate", { method: "POST" });
      router.push("/teacher/quiz/" + copy.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not copy the quiz.");
      setBusy(null);
    }
  }

  /** New gaps run N38: pins (or unpins) a quiz to the top of "My quizzes", for quick access. */
  async function togglePin(q: QuizSummary) {
    setBusy(q.quizId);
    try {
      await api("/api/v1/content/quizzes/" + q.quizId + "/pinned", { method: "PUT", body: { pinned: !q.pinned } });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not change this quiz's pin.");
      setBusy(null);
    }
  }

  async function remove(q: QuizSummary) {
    const ok = await confirm({
      title: `Delete "${q.title}"?`, message: "Games already played keep their results. You can't undo this.",
      confirmLabel: "Delete quiz", danger: true,
    });
    if (!ok) return;
    setBusy(q.quizId);
    try {
      await api("/api/v1/content/quizzes/" + q.quizId, { method: "DELETE" });
      toast(say("\"{title}\" was deleted.", { title: q.title }));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not delete the quiz.");
    }
    setBusy(null);
  }

  if (!quizzes) return error ? <div className="alert alert-danger">{say.known(error)}</div> : <LoadingState label={say("Loading your quizzes")} />;
  if (quizzes.length === 0 && !standard) return <NoQuizzesYet />;
  const grades = [...new Set(quizzes.map((q) => q.grade))].sort((a, b) => a - b);

  return (
    <div className="stack">
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <input type="search" aria-label={say("Search your quizzes")} placeholder={say("Search your quizzes")} value={query}
               onChange={(e) => setQuery(e.target.value)} style={{ flex: "1 1 220px" }} />
        <select aria-label={say("Grade")} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">{say("All grades")}</option>
          {grades.map((g) => <option key={g} value={g}>{say.known(gradeLabel(g, say))}</option>)}
        </select>
        <StandardFilter id="my-standard" value={standard} onCommit={setStandard} />
      </div>
      {shown.length === 0 && <p className="muted">{say("No quiz matches. Try another word or grade.")}</p>}
      <div className="library-grid">
        {shown.map((q) => {
          const editable = q.source !== "BANK" && (q.ownerUserId === me.userId || isSchoolAdmin(me));
          return (
            <OwnQuizCard key={q.quizId} quiz={q} editable={editable} labels={q.pinned ? ["Pinned"] : []} menu={
              <>
                <button type="button" disabled={busy === q.quizId} onClick={() => duplicate(q)}><Copy aria-hidden="true" />{say("Duplicate")}</button>
                {editable && (
                  <>
                    <button type="button" disabled={busy === q.quizId} onClick={() => togglePin(q)}>
                      {q.pinned ? <><PinOff aria-hidden="true" />{say("Unpin")}</> : <><Pin aria-hidden="true" />{say("Pin to top")}</>}
                    </button>
                    <hr />
                    <button type="button" className="danger" disabled={busy === q.quizId} onClick={() => remove(q)}>
                      <Trash2 aria-hidden="true" />{say("Delete…")}</button>
                  </>
                )}
              </>} />
          );
        })}
      </div>
      {confirmDialog}
    </div>
  );
}

/** New gaps run N12: the questions a teacher's own students miss most often, across every quiz they own. */
function WeakQuestionsWidget() {
  const say = useSay();
  const [weak, setWeak] = useState<WeakQuestion[] | null>(null);

  useEffect(() => {
    api<WeakQuestion[]>("/api/v1/reports/me/weak-questions").then(setWeak).catch(() => setWeak([]));
  }, []);

  if (!weak || weak.length === 0) return null;

  return (
    <section className="card stack con-stack-sm" aria-labelledby="weak-questions">
      <h2 id="weak-questions">{say("Your weakest questions")}</h2>
      <p className="muted">{say("Missed most often across your own quizzes, last 90 days.")}</p>
      <ul className="stack con-stack-sm">
        {weak.map((q) => (
          <li key={q.questionId} className="row con-tight">
            <span className="chip chip-warn">{say("{percentRight}% right", { percentRight: q.percentRight })}</span>
            <span><bdi>{q.text}</bdi></span>
            {q.quizId && <Link className="muted" href={"/teacher/quiz/" + q.quizId}>{q.quizTitle}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** New gaps run N10: the school staff library — quizzes colleagues have shared (N9/N11), ready to copy. */
function SharedByColleagues() {
  const say = useSay();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<QuizSummary[]>("/api/v1/content/quizzes/shared").then(setQuizzes)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load shared quizzes."));
  }, []);

  async function takeCopy(q: QuizSummary) {
    setBusy(q.quizId);
    try {
      const copy = await api<{ quizId: string }>("/api/v1/content/quizzes/" + q.quizId + "/duplicate", { method: "POST" });
      router.push("/teacher/quiz/" + copy.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not copy the quiz.");
      setBusy(null);
    }
  }

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!quizzes || quizzes.length === 0) return null;

  return (
    <section className="stack con-stack-sm">
      <h2>{say("Shared by your school's staff")}</h2>
      <div className="library-grid">
        {quizzes.map((q) => (
          <ColleagueQuizCard key={q.quizId} quiz={q} actions={
            <button type="button" className="btn btn-light btn-sm" disabled={busy === q.quizId} onClick={() => takeCopy(q)}>
              <Copy aria-hidden="true" />{say("Use a copy")}</button>} />
        ))}
      </div>
    </section>
  );
}

interface GameSummary {
  gameId: string;
  quizTitle: string;
  classCode: string | null;
  className?: string | null;
  status: string;
  players: number;
  createdAt: string;
  requireSignIn: boolean;
  mode: string;
  /** New gaps run N13: hidden from this list unless "Show archived" is on; the game and its data are unchanged. */
  archived: boolean;
}

function Games() {
  const say = useSay();
  const [games, setGames] = useState<GameSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    api<GameSummary[]>("/api/v1/live/games/mine" + (showArchived ? "?includeArchived=true" : "")).then(setGames)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your games."));
  }, [showArchived]);
  useEffect(load, [load]);

  async function setArchived(g: GameSummary, archived: boolean) {
    setBusy(g.gameId);
    try {
      await api("/api/v1/live/games/" + g.gameId + "/archived", { method: "PUT", body: { archived } });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not change this game's report.");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <div className="alert alert-danger">{say.known(error)}</div>;
  if (!games) return <LoadingState label={say("Loading your games")} />;
  if (games.length === 0 && !showArchived) {
    return <EmptyState title={say("No games yet")}>{say("Host a quiz from My quizzes; its report appears here when it ends.")}</EmptyState>;
  }
  return (
    <div className="stack con-stack-sm">
      <label className="row con-tight">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />{say("Show hidden reports")}</label>
      <div className="table-scroll">
        <table>
          <thead><tr><th>{say("Quiz")}</th><th>{say("Date")}</th><th>{say("Players")}</th><th>{say("Who could join")}</th><th>{say("Status")}</th><th /><th /></tr></thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.gameId}>
                <td>{g.quizTitle}{g.mode && g.mode !== "CLASSIC" && <> <span className="chip">{say.known(GAME_MODES.find((m) => m.value === g.mode)?.label) ?? say.known(g.mode)}</span></>}
                  {g.archived && <> <span className="chip">{say("Hidden")}</span></>}</td>
                <td>{new Date(g.createdAt).toLocaleString(pageTag())}</td>
                <td>{g.players}</td>
                <td>{!g.requireSignIn ? say("Anyone with the PIN") : g.classCode ? say("Signed-in students of {batch}", { batch: groupName(g) }) : say("Signed-in students")}</td>
                <td>{g.status === "FINISHED" ? say("Finished") : g.status === "RUNNING" ? say("Playing") : g.status === "LOBBY" ? say("Waiting") : say("Ended")}</td>
                <td>{g.status === "FINISHED" && <Link href={"/teacher/games/" + g.gameId}>{say("Report")}</Link>}</td>
                <td>
                  {g.status === "FINISHED" && (
                    <button type="button" className="btn btn-light btn-sm" disabled={busy === g.gameId} onClick={() => setArchived(g, !g.archived)}>
                      {g.archived ? say("Unhide") : say("Hide")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface Activity {
  kind: "QUIZ_CREATED" | "QUIZ_PUBLISHED" | "GAME_HOSTED" | "GAME_FINISHED" | "PERSON_ADDED";
  at: string;
  refId: string;
  title: string;
  number: number | null;
  detail: string | null;
}

const JOINED_AS: Record<string, Phrase> = {
  TEACHER: "{name} joined as a teacher", SCHOOL_ADMIN: "{name} joined as a school admin", STUDENT: "{name} joined as a student",
};

function describe(a: Activity, say: Say): React.ReactNode {
  const quiz = <Link href={"/teacher/quiz/" + a.refId}>{a.title}</Link>;
  switch (a.kind) {
    case "QUIZ_CREATED":
      return say.parts("You created {quiz}", { quiz });
    case "QUIZ_PUBLISHED":
      return a.number && a.number > 1 ? say.parts("You published {quiz} (version {number})", { quiz, number: a.number }) : say.parts("You published {quiz}", { quiz });
    case "GAME_HOSTED":
      return say("You hosted a game of {title}", { title: a.title });
    case "GAME_FINISHED":
      return <>{say(a.number === 1 ? "{n} player finished {title}" : "{n} players finished {title}", { n: a.number ?? 0, title: a.title })} · <Link href={"/teacher/games/" + a.refId}>{say("report")}</Link></>;
    case "PERSON_ADDED":
      return say(JOINED_AS[a.detail ?? ""] ?? "{name} joined as a member", { name: a.title });
  }
}

function ActivityFeed() {
  const say = useSay();
  const [items, setItems] = useState<Activity[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const page = useCallback(async (before: string | null) => {
    setBusy(true);
    try {
      const next = await api<Activity[]>("/api/v1/activity/mine" + (before ? "?before=" + encodeURIComponent(before) : ""));
      setItems((cur) => (before && cur ? [...cur, ...next] : next));
      setMore(next.length === 20);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load your activity.");
    }
    setBusy(false);
  }, []);
  useEffect(() => { page(null); }, [page]);

  if (error) return <div className="alert alert-danger">{say.known(error)}</div>;
  if (!items) return <LoadingState label={say("Loading your activity")} />;
  if (items.length === 0) return <EmptyState title={say("Nothing yet")}>{say("Quizzes you make and games you host show up here.")}</EmptyState>;
  return (
    <div className="stack">
      <ul className="activity-feed">
        {items.map((a, i) => (
          <li key={a.kind + a.refId + i}>
            <span className={"activity-dot activity-" + a.kind.toLowerCase()} aria-hidden="true" />
            <span>{describe(a, say)}</span>
            <time className="muted" dateTime={a.at}>{new Date(a.at).toLocaleString(pageTag())}</time>
          </li>
        ))}
      </ul>
      {more && (
        <div><button type="button" className="btn btn-light" disabled={busy} onClick={() => page(items[items.length - 1].at)}>
          {busy ? say("Loading…") : say("Load more")}
        </button></div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- students

interface MyResult {
  gameId: string;
  quizTitle: string;
  playedAt: string;
  rank: number;
  players: number;
  score: number;
  correct: number;
  questions: number;
}

/** The teacher's assignments: link, class, due time, how many started and finished, and the results. */
function TeacherAssignments() {
  const say = useSay();
  const me = useMe();
  const [list, setList] = useState<AssignmentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<AssignmentSummary[]>("/api/v1/assignments/mine").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your assignments."));
  }, []);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!list) return <LoadingState label={say("Loading your assignments")} />;
  if (list.length === 0) {
    return (
      <>
      {me.courseBuilder && <TeacherCourseList />}
      <EmptyState title={say("No assignments yet")}>
        {say.parts("Open a quiz (yours or one from the library) and choose {button}: students do it at their own pace.", { button: <strong>{say("Assign it")}</strong> })}
      </EmptyState>
      </>
    );
  }
  return (
    <>
    {me.courseBuilder ? <TeacherCourseList /> : <TeacherCourses assignments={list} />}
    <ul className="assignment-list">
      {list.map((a) => (
        <li key={a.assignmentId}>
          <div>
            <strong>{a.title}</strong>
            <div className="muted" style={{ fontSize: 14 }}>
              {a.classCode ? say("Batch: {batch}", { batch: groupName(a) }) : say("Anyone with the link")} · {say.known(scheduleText(a))}
              {a.shuffle && <>{" "}{say("· Shuffled")}</>}
              {" "}{say("· {finished} of {started} finished", { finished: a.finished, started: a.started })}</div>
          </div>
          <span className="row" style={{ gap: 8 }}>
            <span className={"chip " + (a.open ? "chip-ok" : "")}>{a.open ? say("Open") : opensText(a.opensAt) && !a.closedAt ? say("Not open yet") : say("Closed")}</span>
            <Link className="btn btn-light" href={"/teacher/assignments/" + a.assignmentId}>{say("Results")}<span className="sr-only">{" "}{say("of {title}", { title: a.title })}</span></Link>
          </span>
        </li>
      ))}
    </ul>
    </>
  );
}

/** A student's own class assignments, with where they are in each. */
function MyAssignments({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const say = useSay();
  const [list, setList] = useState<MyAssignment[] | null>(null);
  // New gaps run N6: the finished assignment whose answers (and any teacher note) are expanded open, if any.
  const [reviewing, setReviewing] = useState<string | null>(null);

  useEffect(() => {
    api<MyAssignment[]>("/api/v1/assignments/for-me").then(setList).catch(() => setList([]));
  }, []);

  if (!list || list.length === 0) return null;
  return (
    <section className="stack" aria-labelledby="my-assignments">
      <h2 id="my-assignments">{t("yourAssignments")}</h2>
      <ul className="assignment-list">
        {list.map((a) => (
          <li key={a.code}>
            <div style={{ width: "100%" }}>
              <strong>{a.title}</strong>
              <div className="muted" style={{ fontSize: 14 }}>
                {a.story ? say("{n} pages", { n: a.questions }) : t("questionCount", { n: String(a.questions) })}{a.dueAt && <> · {dueText(a.dueAt, say)}</>}
                {a.status === "DONE" && a.story && (a.scored ?? 0) > 0 && <> · {rightText(a, say)}</>}
                {a.status === "DONE" && !a.story && <> · {[a.scored !== undefined ? rightText(a, say) : t("rightCount", { n: String(a.correct) }), t("pointsCount", { n: String(a.score) })]
                  .filter(Boolean).join(", ")}</>}
              </div>
              {a.status === "DONE" && a.assignmentId && a.attemptId && reviewing === a.code && (
                <div style={{ marginTop: 8 }}><MyAnswerReview assignmentId={a.assignmentId} attemptId={a.attemptId} /></div>
              )}
            </div>
            {a.status === "DONE" ? (
              <span className="row" style={{ gap: 8 }}>
                <span className="chip chip-ok">{t("done")}</span>
                {a.story && <Link className="btn btn-sm" href={"/a/" + a.code}>{say("Read it again")}<span className="sr-only"> {a.title}</span></Link>}
                {!a.story && a.assignmentId && a.attemptId && (
                  <button type="button" className="btn btn-sm" onClick={() => setReviewing(reviewing === a.code ? null : a.code)}>
                    {reviewing === a.code ? say("Hide") : say("Review")}
                  </button>
                )}
              </span>
            ) : !a.open ? <span className="chip">{t("closed")}</span>
              : <span className="row" style={{ gap: 8 }}>
                  {dueSoonText(a, undefined, say) && <span className="chip chip-warn">{dueSoonText(a, undefined, say)}</span>}
                  {a.late && <span className="chip chip-warn">{t("late")}</span>}
                  <Link className="btn btn-primary" href={"/a/" + a.code}>{a.status === "IN_PROGRESS" ? t("carryOn") : t("start")}<span className="sr-only"> {a.title}</span></Link>
                </span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StudentHome() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<MyResult[] | null>(null);
  const [prizesOpened, setPrizesOpened] = useState(0);
  // Part run P23: the student's language for their own part of the home; the menu around it stays as it is.
  const { locale, setLocale, t } = useLocale({ applyToPage: false });

  useEffect(() => {
    api<MyResult[]>("/api/v1/live/results/mine").then(setResults).catch(() => setResults([]));
  }, []);

  function join(e: React.FormEvent) {
    e.preventDefault();
    const clean = normalizePin(pin);
    if (!clean) {
      setError(t("pinProblem"));
      return;
    }
    router.push("/play?pin=" + clean);
  }

  return (
    <SayProvider locale={locale}>
    <div className="stack" style={{ maxWidth: 620, margin: "0 auto", width: "100%" }} lang={locale} dir={dirOf(locale)}>
      <LanguagePicker locale={locale} onChange={setLocale} label={t("language")} />
      <PageHeader big title={t("hi", { name: me.name })} description={<>
        {me.school.name}
        {me.grade !== null && <> · {t("gradeIs", { grade: me.grade === 0 ? "K" : String(me.grade) })}</>}
        {me.classes.length > 0 && <> · {t(me.classes.length > 1 ? "classesAre" : "classIs", { list: myGroups(me).map((g) => g.name).join(", ") })}</>}
      </>} />
      <form className="card stack" onSubmit={join}>
        <h2>{t("joinLive")}</h2>
        <PinBoxes value={pin} onChange={(digits) => { setPin(digits); setError(null); }} label={t("gamePin")} autoFocus={false}
                  invalid={error !== null} describedBy={error ? "pin-problem" : undefined} />
        {error && <div className="alert alert-danger" id="pin-problem" role="alert">{say.known(error)}</div>}
        <button className="btn btn-primary" type="submit">{t("enter")}</button>
        <p className="muted">{t("signedInSaves", { school: me.school.name })}</p>
      </form>

      <MyAssignments t={t} />
      <MyCourses heading={t("myCourses")} />
      <DueReviewShelf heading={t("dueReview")} />
      {me.wordLists && <MyWordListsCard />}

      <StreakBadge url="/api/v1/reports/me/streak" />
      <LevelCard url="/api/v1/reports/me/level" title={t("myLevel")} hideWhenEmpty />
      <MyProgress t={t} />
      <MyChallenge heading={(name) => t("monthChallenge", { name })} />
      <ClassLeagueCard heading={t("classLeague")} />
      {me.school.houses && <MyHouseCard heading={t("myHouse")} />}
      <ClassWorldCard singular={t("classWorld")} plural={t("classWorlds")} />
      <LearnPath heading={t("learnPath")} />
      <MyGoals heading={t("myGoals")} />
      <MyPrizes t={t} onOpened={() => setPrizesOpened((n) => n + 1)} />
      <MyAvatar heading={t("myAvatar")} refresh={prizesOpened} t={t} />
      <ProfileShelf t={t} />
      <ChoicesCard t={t} />
      <SoloArcade heading={t("practiseOwn")} />
      <MySkills t={t} />

      <section className="stack">
        <h2>{t("myResults")}</h2>
        {!results && <LoadingState label={t("loadingResults")} />}
        {results && results.length === 0 && <p className="muted">{t("noGames")}</p>}
        {results && results.length > 0 && (
          <ul className="result-list">
            {results.map((r) => (
              <li key={r.gameId} className="card">
                <div>
                  <strong>{r.quizTitle}</strong>
                  <div className="muted">{new Date(r.playedAt).toLocaleDateString(sayIn(locale).tag)}</div>
                </div>
                <div className="result-numbers">
                  <span>{t("placeOf", { place: locale === "en" ? ordinalPlace(r.rank) : "#" + r.rank, n: String(r.players) })}</span>
                  <span>{t("correctOf", { n: String(r.correct), total: String(r.questions) })}</span>
                  <span>{t("pointsCount", { n: String(r.score) })}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
    </SayProvider>
  );
}

/**
 * "My progress" (wave3-plan.md, 3b): a signed-in student's own accuracy over the last 90 days and how their recent games
 * and assignments went. Only the student's own: nothing about classmates.
 */
/**
 * Gap 31: the student's saved mastery per skill: every standard they have answered on over the past year, with a level and a
 * weekly trend, worked out from the answers kept for their reports. Hidden until some answers carry a standard.
 */
function MySkills({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const to = isoDay(new Date());
  const from = isoDay(new Date(Date.now() - 365 * 86_400_000));
  return (
    <StudentStandardsList own from={from} to={to} hideWhenEmpty heading={t("mySkills")} compare />
  );
}

function MyProgress({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const [report, setReport] = useState<StudentReport | null | undefined>(undefined);
  const say = useSay();

  useEffect(() => {
    api<StudentReport>("/api/v1/reports/me").then(setReport).catch(() => setReport(null));
  }, []);

  if (report === undefined) return <LoadingState label={say("Loading your progress")} />;
  if (report === null || report.sessions === 0) return null;
  return (
    <section className="stack" aria-labelledby="my-progress">
      <h2 id="my-progress">{t("myProgress")}</h2>
      <div className="card progress-card">
        <div>
          <span className="muted">{t("right90Days")}</span>
          <strong className="progress-number">{report.percent}%</strong>
        </div>
        <div>
          <span className="muted">{t("last5Games")}</span>
          <strong className="progress-number">{report.recentPercent}%</strong>
        </div>
        <div>
          <span className="muted">{t("overTime")}</span>
          <Trend values={report.trend} label={t("yourAccuracy")} width={140} height={40} />
        </div>
      </div>
      <StudentProgress weekly={report.weekly} name={say("You")} own />
      <ul className="result-list">
        {report.timeline.slice(0, 5).map((s, i) => (
          <li key={i} className="card">
            <div>
              <strong>{s.title}</strong>
              <div className="muted">{s.source === "GAME" ? say("Game") : say("Assignment")} · {new Date(s.at).toLocaleDateString(say.tag)}</div>
            </div>
            <div className="result-numbers"><span>{say("{n}% right", { n: s.percent })}</span></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ordinalPlace(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return n + s;
}

/** One quick action on the teacher's home: a link, or a button for things that open in place. */
function QuickAction({ href, onClick, icon: Icon, title, text }: {
  href?: string; onClick?: () => void; icon: LucideIcon; title: string; text: string;
}) {
  const say = useSay();
  const inner = (
    <>
      <span className="quick-action-icon" aria-hidden="true"><Icon /></span>
      <span className="quick-action-title">{say.known(title)}</span>
      <span className="quick-action-text">{text}</span>
    </>
  );
  return href
    ? <Link className="quick-action" href={href}>{inner}</Link>
    : <button type="button" className="quick-action" onClick={onClick}>{inner}</button>;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function firstName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return /^(Mr|Ms|Mrs|Dr)\.?$/i.test(parts[0] ?? "") ? name : parts[0] || name;
}
