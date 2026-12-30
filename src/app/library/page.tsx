"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { Suspense, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { LibraryQuizCard } from "@/components/LibraryCards";
import { QuizArrangementProvider } from "@/components/QuizArrangement";
import { StandardFilter } from "@/components/StandardFilter";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, SUBJECTS } from "@/lib/content";
import { SHOW_ALL_KEY } from "@/lib/courses";
import { LibraryCard, LibraryCourse, LibraryPage } from "@/lib/library";
import Link from "next/link";
import { useMe } from "@/lib/me";
import { GRADES } from "@/lib/school";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { CircleHelp, Search, SearchX, SlidersHorizontal } from "lucide-react";

export default function LibraryRoute() {
  return (
    <AppFrame>
      <Suspense>
        <QuizArrangementProvider><Library /></QuizArrangementProvider>
      </Suspense>
    </AppFrame>
  );
}

/** The whole IS Quiz library: filter by grade, subject and course, or search titles and units. */
function Library() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const fromUrl = params.get("grade");
  // No grade in the address: the teacher's first grade, else the workspace's. "grade=" (empty) is "All grades".
  const grade = fromUrl ?? String(me.teachGrades?.[0] ?? me.school.grades[0] ?? "");
  const subject = params.get("subject") ?? "";
  const course = params.get("course") ?? "";
  const q = params.get("q") ?? "";
  const kind = params.get("kind") ?? "";
  const standard = params.get("standard") ?? "";
  const [search, setSearch] = useState(q);
  const [courses, setCourses] = useState<LibraryCourse[]>([]);
  const [quizzes, setQuizzes] = useState<LibraryCard[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  // "Show all courses" is remembered on this device; the default is the courses chosen in My courses.
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { setShowAll(window.localStorage.getItem(SHOW_ALL_KEY) === "1"); }, []);
  const mineChosen = courses.some((c) => c.chosen);
  const scoped = !showAll && mineChosen;

  function toggleAll(on: boolean) {
    setShowAll(on);
    window.localStorage.setItem(SHOW_ALL_KEY, on ? "1" : "0");
  }

  function set(next: Record<string, string>) {
    const all = new URLSearchParams({ grade, subject, course, q, kind, standard, ...next });
    [...all.keys()].forEach((k) => { if (!all.get(k) && k !== "grade") all.delete(k); });
    router.replace("/library?" + all.toString(), { scroll: false });
  }

  useEffect(() => {
    setCourses([]);
    if (grade === "") return;
    api<LibraryCourse[]>("/api/v1/library/courses?grade=" + grade).then(setCourses).catch(() => setCourses([]));
  }, [grade]);

  useEffect(() => {
    setQuizzes(null);
    setError(null);
    setPage(0);
    api<LibraryPage>("/api/v1/library/quizzes?" + query(0)).then((r) => {
      setQuizzes(r.quizzes);
      setMore(r.more);
    }).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the library."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grade, subject, course, q, kind, standard, showAll]);

  function query(p: number): string {
    const u = new URLSearchParams();
    if (grade !== "") u.set("grade", grade);
    if (subject) u.set("subject", subject);
    if (course) u.set("course", course);
    if (q) u.set("q", q);
    if (kind) u.set("kind", kind);
    if (standard) u.set("standard", standard);
    if (showAll) u.set("scope", "all");
    u.set("page", String(p));
    return u.toString();
  }

  const activeFilters = [grade !== "", !!subject, !!course, !!kind, !!standard].filter(Boolean).length;

  async function loadMore() {
    setLoadingMore(true);
    try {
      const r = await api<LibraryPage>("/api/v1/library/quizzes?" + query(page + 1));
      setQuizzes([...(quizzes ?? []), ...r.quizzes]);
      setMore(r.more);
      setPage(page + 1);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load more of the library.");
    }
    setLoadingMore(false);
  }

  return (
    <div className="stack">
      <PageHeader title={say("Library")}
                  description={say("Ready-made quizzes and activities for every grade, matched to state standards. Host a quiz as it is, or edit your own copy.")}
                  action={<Link className="btn btn-light" href="/teacher/how-to-play"><CircleHelp aria-hidden="true" />{say("Every way to play")}</Link>} />
      <form className="library-filters" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: search.trim() }); }}>
        <div className="library-search-row">
          <div className="library-search">
            <Search aria-hidden="true" />
            <label htmlFor="lib-q" className="sr-only">{say("Search the library")}</label>
            <input id="lib-q" type="search" maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)}
                   placeholder={say("Search topics or titles, e.g. fractions")} />
          </div>
          <button type="submit" className="btn btn-primary">{say("Search")}</button>
          <button type="button" className="btn library-filters-toggle" aria-expanded={showFilters} aria-controls="lib-filter-row"
                  onClick={() => setShowFilters((v) => !v)}>
            <SlidersHorizontal aria-hidden="true" />{say("Filters")}{activeFilters > 0 && <span className="badge-count">{activeFilters}<span className="sr-only">{" "}{say("on")}</span></span>}
          </button>
        </div>
        <div id="lib-filter-row" className={showFilters ? "library-filter-row open" : "library-filter-row"}>
          <FloatingSelect id="lib-grade" label={say("Grade")} value={grade}
                          onChange={(e) => set({ grade: e.target.value, course: "" })}>
            <option value="">{say("All grades")}</option>
            {GRADES.map((g) => <option key={g} value={g}>{say.known(gradeLabel(g, say))}</option>)}
          </FloatingSelect>
          <FloatingSelect id="lib-kind" label={say("Show")} value={kind} onChange={(e) => set({ kind: e.target.value })}>
            <option value="">{say("Quizzes and activities")}</option>
            <option value="QUIZ">{say("Quizzes")}</option>
            <option value="ACTIVITY">{say("Activities")}</option>
          </FloatingSelect>
          <FloatingSelect id="lib-subject" label={say("Subject")} value={subject}
                          onChange={(e) => set({ subject: e.target.value, course: "" })}>
            <option value="">{say("All subjects")}</option>
            {SUBJECTS.filter((s) => s !== "Other").map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
          </FloatingSelect>
          {grade !== "" && courses.length > 0 && (
            <FloatingSelect id="lib-course" label={say("Course")} value={course}
                            onChange={(e) => set({ course: e.target.value })}>
              <option value="">{say("All courses")}</option>
              {courses.filter((c) => (!subject || c.subject === subject) && (!scoped || c.chosen)).map((c) => (
                <option key={c.courseId} value={c.courseId}>{c.name} ({c.quizzes})</option>
              ))}
            </FloatingSelect>
          )}
          <StandardFilter id="lib-standard" value={standard} grade={grade === "" ? null : Number(grade)} onCommit={(code) => set({ standard: code })} />
        </div>
      </form>

      <div className="row library-scope">
        <label className="switch-row">
          <input type="checkbox" checked={showAll} onChange={(e) => toggleAll(e.target.checked)} />{say("Show all courses")}</label>
        <span className="muted">
          {showAll || !mineChosen ? say("Showing every course of the grade.") + " " : say("Showing the courses you chose.") + " "}
          <Link href="/account/courses">{say("Edit my courses")}</Link>
        </span>
      </div>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!quizzes && !error && <LoadingState label={say("Loading the library")} />}
      {quizzes && quizzes.length === 0 && (
        <EmptyState icon={SearchX} title={kind === "ACTIVITY" ? say("No activities match these filters") : say("Nothing matches these filters")}>
          {course
            ? say("No ready quizzes for this course yet. Build one with AI Studio.")
            : scoped ? say("Your chosen courses have no ready quizzes for these filters. Switch on Show all courses, or build one with AI Studio.")
              : say("Try another grade or subject, or clear the search.")}
        </EmptyState>
      )}
      {quizzes && quizzes.length > 0 && (
        <>
          <p className="muted" aria-live="polite" style={{ margin: 0 }}>
            {quizzes.length}{more ? "+" : ""} {say.known(countWord(kind, quizzes.length))}
          </p>
          <div className="library-grid">
            {quizzes.map((c) => <LibraryQuizCard key={c.libraryQuizId} quiz={c} showGrade={grade === ""} />)}
          </div>
        </>
      )}
      {more && (
        <div className="row">
          <button type="button" className="btn btn-light" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? say("Loading…") : say("Show more")}
          </button>
        </div>
      )}
    </div>
  );
}

function countWord(kind: string, n: number): string {
  if (kind === "ACTIVITY") return n === 1 ? "activity" : "activities";
  if (kind === "QUIZ") return n === 1 ? "quiz" : "quizzes";
  return "in the library";
}
