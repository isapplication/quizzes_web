"use client";

import { Copy, Folder as FolderIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { LibraryQuizCard } from "@/components/LibraryCards";
import { ArrangeMenuItems, QuizArrangementProvider, useQuizArrangement } from "@/components/QuizArrangement";
import { ColleagueQuizCard, PlayLink } from "@/components/QuizCards";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import type { QuizSummary } from "@/lib/content";
import type { LibraryCard } from "@/lib/library";
import { FAVOURITE_MARK } from "@/lib/quizFolders";
import { useSay } from "@/lib/say";
import { useNewestLoad } from "@/lib/useNewestLoad";
import { useReturnToPage } from "@/lib/useReturnToPage";

interface SharedFolderPage {
  folderId: string;
  name: string;
  ownerName: string;
  quizzes: QuizSummary[];
  library: LibraryCard[];
}

/** A folder a colleague shares: its quizzes to host, copy or mark, and nothing to edit. */
export default function SharedFolderRoute() {
  return (
    <AppFrame>
      <QuizArrangementProvider><ColleaguesFolder /></QuizArrangementProvider>
    </AppFrame>
  );
}

function ColleaguesFolder() {
  const say = useSay();
  const router = useRouter();
  const { folderId } = useParams<{ folderId: string }>();
  const saved = useQuizArrangement()?.arrangement?.saved;
  const [folder, setFolder] = useState<SharedFolderPage | null>(null);
  const [notShared, setNotShared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState<string | null>(null);

  const startLoad = useNewestLoad();
  const load = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const loaded = await api<SharedFolderPage>("/api/v1/content/shared-folders/" + encodeURIComponent(folderId));
      if (!isNewest()) return;
      setFolder(loaded);
      setNotShared(false);
      setError(null);
    } catch (e) {
      if (!isNewest()) return;
      // Its sharing ended while the page was open, or the address was never right: nothing of it stays on the screen.
      if (e instanceof ApiError && (e.status === 404 || e.status === 400)) { setFolder(null); setNotShared(true); setError(null); }
      else setError(e instanceof ApiError ? e.message : "IS Quiz could not load this folder. Please try again.");
    }
  }, [folderId, startLoad]);
  useEffect(() => { void load(); }, [load]);
  useReturnToPage(load);

  async function copy(quizId: string) {
    setCopying(quizId);
    setError(null);
    try {
      const made = await api<{ quizId: string }>("/api/v1/content/quizzes/" + quizId + "/duplicate", { method: "POST" });
      router.push("/teacher/quiz/" + made.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not copy the quiz.");
      setCopying(null);
    }
  }

  function card(quiz: QuizSummary) {
    const mark = saved?.find((s) => s.quizId === quiz.quizId);
    return (
      <ColleagueQuizCard key={quiz.quizId} quiz={quiz} labels={mark?.favourite ? [FAVOURITE_MARK] : []} actions={
        <>
          <PlayLink quiz={quiz} />
          <button type="button" className="btn btn-light btn-sm" disabled={copying !== null} onClick={() => copy(quiz.quizId)}>
            <Copy aria-hidden="true" />{say("Use a copy")}<span className="sr-only"> {quiz.title}</span></button>
          <MoreMenu label={say("More for {title}", { title: quiz.title })}>
            <ArrangeMenuItems chosen={{ quizIds: [quiz.quizId], libraryQuizIds: [] }} favourite={mark?.favourite ?? false}
                              folderId={mark?.folderId ?? null} onProblem={setError} />
          </MoreMenu>
        </>} />
    );
  }

  const isEmpty = folder && folder.quizzes.length + folder.library.length === 0;
  return (
    <div className="stack">
      <PageHeader title={folder?.name ?? say("Shared folder")} crumbs={[{ href: "/home?show=shared", label: "Shared with me" }]}
                  description={folder ? say("Shared folder · by {name}", { name: folder.ownerName }) : undefined} />
      {error && <ErrorState message={error} onRetry={folder ? undefined : () => void load()} />}
      {!folder && !notShared && !error && <LoadingState label={say("Loading the folder")} />}
      {notShared && (
        <EmptyState icon={FolderIcon} title={say("This folder isn't shared with you any more.")}
                    action={<Link className="btn btn-primary" href="/home?show=shared">{say("Shared with me")}</Link>} />
      )}
      {isEmpty && <EmptyState icon={FolderIcon} title={say("This folder is empty")}>{say("Quizzes your colleague puts in it show here.")}</EmptyState>}
      {folder && !isEmpty && (
        <div className="library-grid">
          {folder.quizzes.map(card)}
          {folder.library.map((quiz) => <LibraryQuizCard key={quiz.libraryQuizId} quiz={quiz} showGrade />)}
        </div>
      )}
    </div>
  );
}
