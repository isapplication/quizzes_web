"use client";

import { LookScene } from "@/components/theme/LookScene";
import { CubeLoader } from "@/components/ui/CubeLoader";
import { Podium } from "@/components/ui/Toys";
import { useState, useEffect, useCallback, type ReactElement } from "react";
import Link from "next/link";
import { LOOKS } from "@/components/site/SiteBits";

export default function Demo() {
  return <DemoFlow />;
}

/* ── types ── */

interface DemoGrade { grade: number; label: string; courses: number }
interface DemoCourse { courseId: string; name: string; subjectArea: string; quizzes: number }
interface DemoQuestion {
  questionId: string; type: string; text: string; timeLimitSeconds: number;
  choices: string[]; correctIndex: number; correctIndexes: number[]; visual: string | null;
}
interface DemoQuiz {
  libraryQuizId: string; title: string; courseName: string; grade: number;
  questionCount: number; questions: DemoQuestion[];
}

type Step = "grade" | "course" | "playing" | "results";

function bandOf(grade: number) {
  return grade <= 2 ? "k2" : grade <= 5 ? "e35" : grade <= 8 ? "m68" : "h912";
}

function lookWords(band: string) {
  return {
    correct: band === "k2" ? "Yes! You got it!" : band === "m68" ? "CORRECT" : "Correct",
    wrong: band === "k2" ? "Good try!" : "Not quite",
    podium: band === "m68" ? "GAME OVER" : band === "h912" ? "Final results" : "Well played!",
  };
}

/* ── main flow ── */

function DemoFlow() {
  const [step, setStep] = useState<Step>("grade");
  const [grades, setGrades] = useState<DemoGrade[]>([]);
  const [courses, setCourses] = useState<DemoCourse[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [quiz, setQuiz] = useState<DemoQuiz | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/v1/demo/grades")
      .then(r => r.ok ? r.json() : Promise.reject("Could not load grades"))
      .then((data: DemoGrade[]) => { setGrades(data); setLoading(false); })
      .catch(() => { setError("The demo is not available right now. Please try again later."); setLoading(false); });
  }, []);

  const pickGrade = useCallback((grade: number) => {
    setSelectedGrade(grade);
    setLoading(true);
    setError(null);
    fetch(`/api/v1/demo/courses?grade=${grade}`)
      .then(r => r.ok ? r.json() : Promise.reject("fail"))
      .then((data: DemoCourse[]) => { setCourses(data); setStep("course"); setLoading(false); })
      .catch(() => { setError("Could not load courses."); setLoading(false); });
  }, []);

  const pickCourse = useCallback((courseId: string) => {
    setLoading(true);
    setError(null);
    fetch(`/api/v1/demo/quiz?course=${courseId}`)
      .then(r => r.ok ? r.json() : Promise.reject("fail"))
      .then((data: DemoQuiz) => { setQuiz(data); setStep("playing"); setLoading(false); })
      .catch(() => { setError("No quiz available for this course yet."); setLoading(false); });
  }, []);

  const onFinish = useCallback((finalScore: number) => {
    setScore(finalScore);
    setStep("results");
  }, []);

  const restart = useCallback(() => {
    setStep("grade");
    setSelectedGrade(null);
    setQuiz(null);
    setScore(0);
    setError(null);
  }, []);

  const band = selectedGrade != null ? bandOf(selectedGrade) : "h912";

  if (loading) {
    return (
      <section className="demo-section room">
        <LookScene at="room" />
        <div className="wrap" style={{ textAlign: "center" }}>
          <CubeLoader label="Building your demo quiz…" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="demo-section room">
        <LookScene at="room" />
        <div className="wrap" style={{ textAlign: "center" }}>
          <p className="lead">{error}</p>
          <button className="btn btn-gold" onClick={restart} style={{ marginTop: "1rem" }}>Try again</button>
        </div>
      </section>
    );
  }

  if (step === "grade") return <GradePicker grades={grades} onPick={pickGrade} />;
  if (step === "course") return <CoursePicker courses={courses} grade={selectedGrade!} onPick={pickCourse} onBack={restart} />;
  if (step === "playing" && quiz) return <QuizPlayer quiz={quiz} band={band} onFinish={onFinish} />;
  if (step === "results" && quiz) return <Results quiz={quiz} score={score} band={band} onRestart={restart} />;
  return null;
}

/* ── grade picker ── */

const BAND_INFO: Record<string, { label: string; desc: string; tagline: string; icon: ReactElement }> = {
  k2: {
    label: "K\u20132", desc: "Early learners", tagline: "Fun pictures & stories",
    icon: <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="16" cy="13" r="6" fill="currentColor" opacity=".25"/><path d="M16 7a6 6 0 0 0-6 6c0 4 6 11 6 11s6-7 6-11a6 6 0 0 0-6-6Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><circle cx="16" cy="13" r="2" fill="currentColor"/></svg>,
  },
  e35: {
    label: "3\u20135", desc: "Elementary", tagline: "Explore every subject",
    icon: <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="16" cy="16" r="10" stroke="currentColor" strokeWidth="2"/><circle cx="16" cy="16" r="4" fill="currentColor" opacity=".3"/><path d="M16 6v4m0 12v4M6 16h4m12 0h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>,
  },
  m68: {
    label: "6\u20138", desc: "Middle school", tagline: "Level up your skills",
    icon: <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M6 24 16 6l10 18H6Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M16 14v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="16" cy="21" r="1" fill="currentColor"/></svg>,
  },
  h912: {
    label: "9\u201312", desc: "High school", tagline: "Exam-ready practice",
    icon: <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="6" y="8" width="20" height="16" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M6 14h20M12 8v6m8-6v6" stroke="currentColor" strokeWidth="2"/></svg>,
  },
};

function GradePicker({ grades, onPick }: { grades: DemoGrade[]; onPick: (g: number) => void }) {
  const grouped = LOOKS.map(look => {
    const matching = grades.filter(g => bandOf(g.grade) === look.band);
    return { ...look, grades: matching };
  }).filter(g => g.grades.length > 0);

  return (
    <section className="demo-pick">
      <div className="demo-hero">
        <LookScene at="room" />
        <div className="demo-hero-inner">
          <span className="eyebrow">Try it now</span>
          <h1>Pick your grade</h1>
          <p className="lead">Play a real quiz — no sign-up needed.</p>
          <Podium />
        </div>
      </div>
      <div className="wrap demo-body">
        <div className="demo-grades">
          {grouped.map(g => {
            const info = BAND_INFO[g.band];
            if (!info) return null;
            return (
              <div key={g.band} className={"demo-grade-band " + g.band}>
                <div className="demo-band-icon">{info.icon}</div>
                <h3>{info.label}</h3>
                <p className="demo-band-name">{info.desc}</p>
                <p className="demo-band-tagline">{info.tagline}</p>
                <div className="demo-grade-btns">
                  {g.grades.map(gr => (
                    <button key={gr.grade} className="btn btn-ghost" onClick={() => onPick(gr.grade)}>
                      {gr.label} <small>({gr.courses} courses)</small>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── course picker ── */

function CoursePicker({ courses, grade, onPick, onBack }: {
  courses: DemoCourse[]; grade: number; onPick: (id: string) => void; onBack: () => void;
}) {
  const byArea = new Map<string, DemoCourse[]>();
  courses.forEach(c => byArea.set(c.subjectArea, [...(byArea.get(c.subjectArea) ?? []), c]));

  return (
    <section className={"demo-pick " + bandOf(grade)}>
      <div className="demo-hero">
        <LookScene at="room" />
        <div className="demo-hero-inner">
          <span className="eyebrow">{grade === 0 ? "Kindergarten" : "Grade " + grade}</span>
          <h1>Pick a course</h1>
          <p className="lead">Choose a subject to play a sample quiz.</p>
          <button className="btn demo-back" onClick={onBack}>{"\u2190"} Back to grades</button>
        </div>
      </div>
      <div className="wrap demo-body">
        <div className="demo-courses">
          {[...byArea.entries()].map(([area, items]) => (
            <div key={area} className="demo-area">
              <h3>{area}</h3>
              <div className="demo-course-list">
                {items.map(c => (
                  <button key={c.courseId} className="demo-course-card" onClick={() => onPick(c.courseId)}>
                    <span className="demo-course-name">{c.name}</span>
                    <small>{c.quizzes} {c.quizzes === 1 ? "quiz" : "quizzes"} available</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── quiz player ── */

function QuizPlayer({ quiz, band, onFinish }: { quiz: DemoQuiz; band: string; onFinish: (score: number) => void }) {
  const [qi, setQi] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(-1);
  const words = lookWords(band);
  const q = quiz.questions[qi];

  useEffect(() => {
    setTimeLeft(q.timeLimitSeconds > 0 ? q.timeLimitSeconds : 30);
    setAnswered(null);
  }, [qi, q.timeLimitSeconds]);

  useEffect(() => {
    if (answered !== null || timeLeft <= 0) return;
    const t = setTimeout(() => setTimeLeft(prev => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, answered]);

  useEffect(() => {
    if (timeLeft === 0 && answered === null) setAnswered(-1);
  }, [timeLeft, answered]);

  const pick = (idx: number) => {
    if (answered !== null) return;
    setAnswered(idx);
    if (q.correctIndexes.includes(idx)) {
      setScore(s => s + Math.max(100, Math.round(1000 * (timeLeft / (q.timeLimitSeconds || 30)))));
    }
  };

  const next = () => {
    if (qi + 1 >= quiz.questions.length) onFinish(score);
    else setQi(qi + 1);
  };

  const isCorrect = answered !== null && answered >= 0 && q.correctIndexes.includes(answered);
  const timedOut = answered === -1;
  const shapes = ["\u25B2", "\u25C6", "\u25CF", "\u25A0", "\u2B1F", "\u2605"];

  return (
    <section className={"demo-pick demo-quiz " + band}>
      <div className="demo-hero">
        <LookScene at="room" />
        <div className="demo-hero-inner">
          <div className="demo-hud">
            <span className="demo-progress">{qi + 1} / {quiz.questionCount}</span>
            <span className="demo-title">{quiz.title}</span>
            <span className="demo-timer">{timeLeft}s</span>
          </div>
          <div className="demo-question"><h2>{q.text}</h2></div>
        </div>
      </div>
      <div className="wrap demo-body">
        <div className="demo-choices">
          {q.choices.map((c, i) => {
            let cls = "demo-choice";
            if (answered !== null) {
              if (q.correctIndexes.includes(i)) cls += " correct";
              else if (i === answered) cls += " wrong";
              else cls += " dimmed";
            }
            return (
              <button key={i} className={cls} onClick={() => pick(i)} disabled={answered !== null}>
                <span className="demo-shape">{shapes[i] ?? "\u25CF"}</span>
                <span>{c}</span>
              </button>
            );
          })}
        </div>
        {answered !== null && (
          <div className="demo-feedback">
            <p className={isCorrect ? "demo-correct" : "demo-wrong"}>
              {isCorrect ? words.correct : timedOut ? "Time\u2019s up!" : words.wrong}
            </p>
            <div className="demo-score">Score: {score.toLocaleString()}</div>
            <button className="btn btn-gold" onClick={next}>
              {qi + 1 >= quiz.questions.length ? "See results" : "Next question"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ── results ── */

function Results({ quiz, score, band, onRestart }: {
  quiz: DemoQuiz; score: number; band: string; onRestart: () => void;
}) {
  const words = lookWords(band);
  const max = quiz.questionCount * 1000;
  const pct = Math.round((score / max) * 100);

  return (
    <section className={"room demo-results " + band}>
      <LookScene at="room" />
      <div className="wrap" style={{ textAlign: "center" }}>
        <div className="sec-head">
          <span className="eyebrow">{words.podium}</span>
          <h1 className="demo-score-big">{score.toLocaleString()}</h1>
          <p className="lead">{pct}% of the top score on {quiz.title}</p>
        </div>
        <div className="demo-results-cta">
          <Link className="btn btn-gold" href="/schools">Create your own quiz — Sign up</Link>
          <button className="btn btn-ghost" onClick={onRestart}>Play another</button>
        </div>
      </div>
    </section>
  );
}
