"use client";

import Link from "next/link";
import { ListChecks, Pencil, Play, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { gradeLabel, type QuizSummary } from "@/lib/content";
import { pageTag } from "@/lib/pageTag";
import { useSay } from "@/lib/say";

/** One of the teacher's own quizzes. {@code menu}: the "⋯" lines after Edit; {@code labels}: on the cover, after the grade. */
export function OwnQuizCard({ quiz, editable, labels = [], menu }: {
  quiz: QuizSummary; editable: boolean; labels?: string[]; menu: ReactNode;
}) {
  const say = useSay();
  const published = !!quiz.versionId;
  const page = "/teacher/quiz/" + quiz.quizId;
  return (
    <article className="library-card">
      <SubjectCover subject={quiz.subject} labels={[gradeLabel(quiz.grade, say), ...(published ? [] : ["Draft"]), ...labels]} />
      <div className="library-card-body">
        <h3><Link className="card-link" href={published ? page : page + "/edit"}>{quiz.title}</Link></h3>
        <QuizUpdated quiz={quiz} />
        <p className="library-card-facts">
          <span><ListChecks aria-hidden="true" />{quiz.questionCount === 1 ? say("1 question") : say("{questionCount} questions", { questionCount: quiz.questionCount })}</span>
          {quiz.source === "AI" && <span><Sparkles aria-hidden="true" />{say("AI Studio")}</span>}
        </p>
      </div>
      <footer>
        {published
          ? <Link className="btn btn-primary btn-sm" href={page}><Play aria-hidden="true" />{say("Host")}<span className="sr-only"> {quiz.title}</span></Link>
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
  return (
    <article className="library-card">
      <SubjectCover subject={quiz.subject} labels={[gradeLabel(quiz.grade, say), ...labels]} />
      <div className="library-card-body">
        <h3><Link className="card-link" href={"/teacher/quiz/" + quiz.quizId}>{quiz.title}</Link></h3>
        <QuizUpdated quiz={quiz} />
      </div>
      <footer>{actions}</footer>
    </article>
  );
}

function QuizUpdated({ quiz }: { quiz: QuizSummary }) {
  const say = useSay();
  return <p className="muted">{say("{subject} · updated {updatedAt}", { subject: say.known(quiz.subject), updatedAt: new Date(quiz.updatedAt).toLocaleDateString(pageTag()) })}</p>;
}
