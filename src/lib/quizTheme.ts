import { api } from "./api";
import type { QuizColours } from "./gameSkin";
import type { MediaRef } from "./media";

/**
 * A quiz's own theme (quiz-looks-plan.md, part A): the two colours of a live game's wall and a picture behind the class screen.
 * Phones get only the colours. The Quiz API decides who may change it, and darkens a colour white words cannot be read on.
 */
export interface QuizTheme {
  /** Null while the quiz has no theme. */
  wall: string | null;
  glow: string | null;
  background: MediaRef | null;
  /** False while the school keeps one look for every game; the saved theme is kept. */
  allowed: boolean;
  /** A colour was too light for white words, so a darker one was saved. */
  darkened: boolean;
}

/** One of the teacher's own quizzes whose theme can be used again. */
export interface ThemedQuiz {
  quizId: string;
  title: string;
  theme: QuizTheme;
}

const address = (quizId: string) => "/api/v1/content/quizzes/" + encodeURIComponent(quizId) + "/theme";

export const readTheme = (quizId: string) => api<QuizTheme>(address(quizId));

export const saveTheme = (quizId: string, colours: QuizColours, backgroundId: string | null) =>
  api<QuizTheme>(address(quizId), { method: "PUT", body: { ...colours, backgroundId } });

export const removeTheme = (quizId: string) => api<void>(address(quizId), { method: "DELETE" });

export const themedQuizzes = () => api<ThemedQuiz[]>("/api/v1/content/quizzes/themes");

/** The colours of a theme, or null when the quiz has none. */
export function coloursOf(theme: Pick<QuizTheme, "wall" | "glow">): QuizColours | null {
  return theme.wall && theme.glow ? { wall: theme.wall, glow: theme.glow } : null;
}

export const isColour = (typed: string) => /^#[0-9a-f]{6}$/i.test(typed.trim());

/** As a new school's own defaults on the Brand page, for a school colour that is not written as #RRGGBB. */
const STARTING: QuizColours = { wall: "#001b47", glow: "#0b66e4" };

/** A new theme starts from the school's own colours, so nothing jumps when the card opens. */
export function startingColours(schoolTheme: Record<string, string>): QuizColours {
  const wall = schoolTheme["--sc"] ?? "", glow = schoolTheme["--pc"] ?? "";
  return { wall: isColour(wall) ? wall : STARTING.wall, glow: isColour(glow) ? glow : STARTING.glow };
}

const WHITE_TEXT_CONTRAST = 4.5;

/** How well white words can be read on this colour (WCAG 2), 1 to 21. */
export function whiteContrast(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(colour.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** The colour the API will save for this one (QuizTheme.java has the same rule), so the preview shows it before saving. */
export function readableColour(chosen: string): string {
  const colour = chosen.trim().toLowerCase();
  let darker = colour;
  for (let kept = 99; whiteContrast(darker) < WHITE_TEXT_CONTRAST; kept--) {
    darker = "#" + [1, 3, 5].map((at) => Math.floor((parseInt(colour.slice(at, at + 2), 16) * kept) / 100).toString(16).padStart(2, "0")).join("");
  }
  return darker;
}

/** The narrowest picture a class screen takes; the API checks it again. */
export const MIN_BACKGROUND_WIDTH = 1000;
