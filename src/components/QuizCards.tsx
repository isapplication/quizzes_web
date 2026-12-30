"use client";

import Link from "next/link";
import { ListChecks, Pencil, Play, Send, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { gradeLabel, type QuizSummary } from "@/lib/content";
import { pageTag } from "@/lib/pageTag";
import { FAVOURITE_MARK } from "@/lib/quizFolders";
import { useSay } from "@/lib/say";

/** A quiz's main button: a story is assigned, everything else is hosted. */
export function PlayLink({ quiz }: { quiz: QuizSummary }) {
  const say = useSay();
  const page = "/teacher/quiz/" + quiz.quizId;
  return quiz.kind === "STORY"
    ? <Link className="btn btn-primary btn-sm" href={page + "#assign"}><Send aria-hidden="true" />{say("Assign")}<span className="sr-only"> {quiz.title}</span></Link>
    : <Link className="btn btn-primary btn-sm" href={page}><Play aria-hidden="true" />{say("Host")}<span className="sr-only"> {quiz.title}</span></Link>;
}

/** One of the teacher's own quizzes. {@code menu}: the "⋯" lines after Edit; {@code labels}: on the cover, after the grade. */
export function OwnQuizCard({ quiz, editable, labels = [], menu }: {
  quiz: QuizSummary; editable: boolean; labels?: string[]; menu: ReactNode;
}) {
  const say = useSay();
  const published = !!quiz.versionId;
  const page = "/teacher/quiz/" + quiz.quizId;
  const story = quiz.kind === "STORY";
  const marks = [...(story ? ["Story"] : []), ...(published ? [] : ["Draft"]), ...labels];
  return (
    <article className="library-card">
      <SubjectCover subject={quiz.subject} labels={[gradeLabel(quiz.grade, say), ...marks]} />
      <div className="library-card-body">
        <h3><Link className="card-link" href={published ? page : page + "/edit"}>{quiz.title}</Link></h3>
        <MarksInWords marks={marks} />
        <QuizUpdated quiz={quiz} />
        <p className="library-card-facts">
          <span><ListChecks aria-hidden="true" />{quiz.questionCount === 1 ? say("1 question") : say("{questionCount} questions", { questionCount: quiz.questionCount })}</span>
          {quiz.source === "AI" && <span><Sparkles aria-hidden="true" />{say("AI Studio")}</span>}
        </p>
      </div>
      <footer>
        {published
          ? <PlayLink quiz={quiz} />
          : <Link className="btn btn-primary btn-sm" href={page + "/edit"}>{say("Finish and publish")}<span className="sr-only"> {quiz.title}</span></Link>}
        <MoreMenu label={say("More for {title}", { title: quiz.title })}>
          {editable && published && <Link href={page + "/edit"}><Pencil aria-hidden="true" />{say("Edit")}</Link>}
          {menu}
        </MoreMenu>
      </footer>
    </article>
  );
}

/** A quiz a colleague shares with the school's staff. {@code actions}: its buttons. */
export function ColleagueQuizCard({ quiz, labels = [], actions }: { quiz: QuizSummary; labels?: string[]; actions: ReactNode }) {
  const say = useSay();
  const marks = [...(quiz.kind === "STORY" ? ["Story"] : []), ...labels];
  return (
    <article className="library-card">
      <SubjectCover subject={quiz.subject} labels={[gradeLabel(quiz.grade, say), ...marks]} />
      <div className="library-card-body">
        <h3><Link className="card-link" href={"/teacher/quiz/" + quiz.quizId}>{quiz.title}</Link></h3>
        <MarksInWords marks={marks} />
        <QuizUpdated quiz={quiz} />
      </div>
      <footer>{actions}</footer>
    </article>
  );
}

/** The cover is a picture to a screen reader, so its marks are said here. */
function MarksInWords({ marks }: { marks: string[] }) {
  const say = useSay();
  if (marks.length === 0) return null;
  return <p className="sr-only">{marks.map((m) => (m === FAVOURITE_MARK ? say("Favourite") : say.known(m))).join(", ")}</p>;
}

function QuizUpdated({ quiz }: { quiz: QuizSummary }) {
  const say = useSay();
  return <p className="muted">{say("{subject} · updated {updatedAt}", { subject: say.known(quiz.subject), updatedAt: new Date(quiz.updatedAt).toLocaleDateString(pageTag()) })}</p>;
}
