/** What the Quiz API says about a new teacher's first steps: each is true once done, by any route. */
export interface FirstSteps {
  hidden: boolean;
  hasQuiz: boolean;
  triedGame: boolean;
  usedWithClass: boolean;
  readReport: boolean;
  /** The newest finished game they hosted; null before there is one. */
  latestGameId: string | null;
}

export interface FirstStep {
  title: string;
  help: string;
  button: string;
  isDone: boolean;
  /** Null while the step can't be started yet. */
  href: string | null;
}

/** The four steps in order. */
export function stepsOf(done: FirstSteps): FirstStep[] {
  return [
    { title: "Get your first quiz", help: "Copy a ready one, write your own or let AI draft one. Then publish it.",
      button: "Browse the library", isDone: done.hasQuiz, href: "/library" },
    { title: "Try it yourself first", help: "Play a game with test students before your class sees it. Nothing is saved against a real student.",
      button: "Try a game", isDone: done.triedGame, href: done.hasQuiz ? "/teacher/how-to-play" : null },
    { title: "Use it with your class", help: "Host it live or give it as homework. Students must sign in, so their marks are kept.",
      button: "Open my quizzes", isDone: done.usedWithClass, href: done.hasQuiz ? "/home#my-quizzes" : null },
    { title: "Read your first report", help: "See who needs help, and which questions were hard.",
      button: "Open the report", isDone: done.readReport, href: done.latestGameId && "/teacher/games/" + done.latestGameId },
  ];
}

/** The first step that is not done and can be started: it has the main button. */
export const nextStep = (steps: FirstStep[]) => steps.find((step) => !step.isDone && step.href !== null);
