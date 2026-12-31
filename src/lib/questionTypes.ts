/**
 * The question types of Wave 1b (wave1b-contract.md): their limits, the editor's blank question and checks, and the
 * small pure helpers the player, host and assignment screens share (slider steps, how an answer key reads, typed-answer
 * normalising). The server decides every score; these helpers only shape what people see and send.
 */
import { pageTag } from "./pageTag";
import type { QuestionAudio } from "./media";
import { type Solid, SOLID_TYPES, solidOf, solidProblem } from "./solids";
import { type MediaRef, type Passage, type SlideVideo, passageProblem, videoProblem } from "./media";
import { english, type Say } from "./say";
import { SKILL_GAMES } from "./skillGames/games";
import type { SkillGameName } from "./skillGames/round";
import { solutionText } from "./skillGames/solution";

export type QType = "QUIZ" | "TRUE_FALSE" | "MULTI_SELECT" | "POLL" | "TYPE_ANSWER" | "SLIDER" | "PUZZLE" | "CATEGORISE" | "SLIDE"
  | "SCALE" | "WORD_CLOUD" | "OPEN_ENDED" | "PIN_ANSWER" | "DROP_PIN" | "BRAINSTORM" | "FILL_BLANKS" | "LABEL_DIAGRAM"
  | "DRAG_WORDS" | "HOT_TEXT" | "SKILL_GAME";

/** How a player answers, as the game server says in a question's {@code pick}. */
export type Pick = "one" | "many" | "text" | "number" | "order" | "categorise" | "none" | "scale" | "word" | "long" | "point" | "ideas"
  | "blanks" | "label" | "words" | "hot" | "skill";

export const QTYPES: QType[] = ["QUIZ", "TRUE_FALSE", "MULTI_SELECT", "POLL", "TYPE_ANSWER", "FILL_BLANKS", "DRAG_WORDS", "HOT_TEXT", "SLIDER", "PUZZLE",
  "CATEGORISE", "SCALE", "WORD_CLOUD", "OPEN_ENDED", "PIN_ANSWER", "LABEL_DIAGRAM", "DROP_PIN", "BRAINSTORM", "SKILL_GAME", "SLIDE"];

/** Wave 2h: answered on an image, which they need. */
export const IMAGE_TYPES: QType[] = ["PIN_ANSWER", "DROP_PIN", "LABEL_DIAGRAM"];
/** Wave 2h (W30): may uncover their image in five steps over the time limit. */
export const REVEAL_TYPES: QType[] = ["QUIZ", "TYPE_ANSWER"];

/**
 * A question's image (Wave 2h). A stand-in until part 2f's uploads join it: an address (https, or a path on this
 * site) and alt text (W21), with the picture's size so pins and circles keep its proportions.
 */
/**
 * A question's picture as the screens draw it: the signed address, the description and the size (pins keep its
 * proportions). Since the 2h/2f join it is always the question's uploaded picture ({@code mediaId}), never a typed address.
 */
export interface QuestionImage {
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  mediaId?: string;
}

/** A pin-answer circle: the centre as a share of the image's width and height, the radius as a share of its width. */
/** Gap 7: a label-a-diagram label, with its spot's centre as a share of the picture's width and height. */
export interface DiagramLabel {
  text: string;
  x: number;
  y: number;
}

export interface PinArea {
  x: number;
  y: number;
  r: number;
}

/** Wave 2e: the class's views, never scored (wave2-contract.md). */
export const OPINION_TYPES: QType[] = ["POLL", "SCALE", "WORD_CLOUD", "OPEN_ENDED", "BRAINSTORM"];

/** New gaps run N18: these collect typed text from students, so a young class (grade 2 or under) needs the teacher's OK. */
const FREE_TEXT_AGE_GATE: QType[] = ["BRAINSTORM", "WORD_CLOUD", "OPEN_ENDED"];
const YOUNG_GRADE_MAX = 2;

/** New gaps run N18: whether picking {@code type} for a class of {@code grade} needs the teacher's confirmation first. */
export function needsAgeConfirm(type: QType, grade: number | undefined): boolean {
  return grade !== undefined && grade <= YOUNG_GRADE_MAX && FREE_TEXT_AGE_GATE.includes(type);
}
/** Free text that may reach the classroom screen: filtered, and shown only when the teacher says so (W10). */
export const FREE_TEXT_TYPES: QType[] = ["WORD_CLOUD", "OPEN_ENDED"];

export const QTYPE_LABEL: Record<QType, string> = {
  QUIZ: "Multiple choice",
  TRUE_FALSE: "True or false",
  MULTI_SELECT: "Multi-select",
  POLL: "Poll",
  TYPE_ANSWER: "Type answer",
  FILL_BLANKS: "Fill in the blanks",
  DRAG_WORDS: "Drag words",
  HOT_TEXT: "Hot text",
  SKILL_GAME: "Skill game",
  SLIDER: "Slider",
  PUZZLE: "Puzzle",
  CATEGORISE: "Categorise",
  SLIDE: "Slide",
  SCALE: "Scale",
  WORD_CLOUD: "Word cloud",
  OPEN_ENDED: "Open-ended",
  PIN_ANSWER: "Pin answer",
  LABEL_DIAGRAM: "Label a diagram",
  DROP_PIN: "Drop pin",
  BRAINSTORM: "Brainstorm",
};

/** One line for the type picker. */
export const QTYPE_HINT: Record<QType, string> = {
  QUIZ: "One right answer out of 2 to 6.",
  TRUE_FALSE: "Is it true or false?",
  MULTI_SELECT: "Players pick every right answer. Partial points.",
  POLL: "Ask for opinions. No right answer, no points.",
  TYPE_ANSWER: "Players type a short answer.",
  FILL_BLANKS: "Players type a word into each gap of a sentence. Partial points.",
  DRAG_WORDS: "Players put words from a list into the gaps of a passage. Partial points.",
  HOT_TEXT: "Players tap every word marked hot in a passage that they think is right. Partial points.",
  SLIDER: "Players pick a number on a scale.",
  PUZZLE: "Players put 3 to 6 items in the right order.",
  CATEGORISE: "Players sort items into 2 to 8 categories. Partial points.",
  SLIDE: "A screen of information between questions. No answers.",
  SKILL_GAME: "Players solve a 3D game, such as Shape code or Angle launch. Up to 10 marks.",
  SCALE: "Players rate from 0 or 1 up to 10. No points.",
  WORD_CLOUD: "Players send one word or short phrase. Shown as a cloud when you're ready. No points.",
  OPEN_ENDED: "Players write up to 250 characters. You choose what the class sees. No points.",
  PIN_ANSWER: "Players tap the right place on an image. Right inside any of up to 3 circles.",
  LABEL_DIAGRAM: "Players put each label on its numbered spot on a picture. Partial points.",
  DROP_PIN: "Players drop a pin anywhere on an image; every pin shows afterwards. No points.",
  BRAINSTORM: "Players send up to 3 ideas, then vote for others' ideas. The top 3 show. No points.",
};

export const LIMITS = {
  question: 120,
  answer: 75,
  explanation: 160,
  minChoices: 2,
  maxChoices: 6,
  minAccept: 1,
  maxAccept: 10,
  accept: 20,
  minItems: 3,
  maxItems: 6,
  item: 30,
  slideTitle: 120,
  slideText: 300,
  unit: 10,
  maxSteps: 1000,
  typed: 20,
  minCategories: 2,
  maxCategories: 8,
  categoryLabel: 30,
  minCatItems: 2,
  maxCatItems: 16,
  /** A worked solution, step by step (Wave 3, W51). */
  solution: 1000,
  catItem: 40,
  scaleMax: 10,
  scaleLabel: 30,
  cloudWord: 20,
  openText: 250,
  alt: 120,
  maxAreas: 3,
  idea: 40,
  maxIdeas: 3,
  maxVotes: 3,
  /** Fill in the blanks: the sentence, its gaps, the accepted answers per gap and each answer's length. */
  blanksText: 200,
  maxBlanks: 6,
  blankAccepted: 5,
  blank: 30,
  /** Drag words (gap 8): words in the list that fit no gap. */
  maxExtras: 4,
  /** Label a diagram (gap 7): how many labels, each label's length, and how close two spots may be. */
  minLabels: 2,
  maxLabels: 8,
  label: 30,
  spotGap: 0.04,
} as const;

/** The slider's settings in the editor; a field is null while it isn't a number yet. */
export interface SliderSettings {
  min: number | null;
  max: number | null;
  step: number | null;
  answer: number | null;
  tol: number | null;
  unit: string;
}

export interface EditorPayload {
  accept?: string[];
  min?: number | null;
  max?: number | null;
  step?: number | null;
  answer?: number | null;
  tol?: number | null;
  unit?: string;
  title?: string;
  /** CATEGORISE: the category labels. */
  categories?: string[];
  /** CATEGORISE: each item's text (items list) and its correct category index (assignments list). */
  catItems?: { text: string; category: number }[];
  /** SCALE: the label at each end (min and max are above). */
  lowLabel?: string;
  highLabel?: string;
  /** Wave 2h: a pin answer's circles, and reveal (quiz, type answer). The picture is the question's own {@code image} (2f). */
  areas?: PinArea[];
  reveal?: boolean;
  /** Wave 2i: each brainstorm round's time in seconds. */
  ideaSeconds?: number | null;
  voteSeconds?: number | null;
  /** SLIDE: it explains the question before it, so it stays with that question in a shuffle. */
  why?: boolean;
  /** SLIDE: a YouTube clip (part 2g). */
  video?: SlideVideo | null;
  /** FILL_BLANKS: per gap (in the order of the ___ marks in the text), its accepted answers. */
  blanks?: string[][];
  /** DRAG_WORDS (gap 8): words in the list that fit no gap (each gap's one word is in blanks). */
  extras?: string[];
  /** Gap 5: the question's sound clip (any type); the server adds a signed url when it sends it. */
  audio?: QuestionAudio | null;
  /** Gap 11: a passage of text to show beside the question (any type). */
  passage?: Passage | null;
  /** Turn and find: the 3D object beside the question (the types of SOLID_TYPES). */
  solid?: Solid | null;
  /** Part run P16: the student must add a recording (sound, video, photo or drawing) to this question. */
  recordingRequired?: boolean;
  /** LABEL_DIAGRAM (gap 7): each label and its spot on the picture; spot numbers follow this order. */
  labels?: DiagramLabel[];
  /** SKILL_GAME: the game, and its level with the secret in it. */
  game?: SkillGameName | null;
  level?: Record<string, unknown> | null;
  /** SKILL_GAME: why the server says this level can't be played yet; only on this page, never sent. */
  levelProblem?: string | null;
}

/** One question in the editor. {@code correctIndexes} is empty until the teacher marks the right answer(s). */
export interface EditorQuestion {
  type: QType;
  text: string;
  timeLimitSeconds: number;
  points: number;
  choices: string[];
  correctIndexes: number[];
  payload: EditorPayload;
  explanation: string | null;
  /** The standard code the question covers (W63), in capitals; empty when none. */
  standard?: string | null;
  /** A worked solution, step by step, shown to players only after they answer (Math and Science); null for none. */
  solution?: string | null;
  /** Read only: what the server sent before 1b; never relied on after {@link fromServer}. */
  correctIndex?: number;
  /** The question's (or slide's) picture, with its description (part 2f). */
  image?: MediaRef | null;
  /** A picture per answer of a quiz, multi-select or poll question, in the answers' order (null where there is none). */
  choiceImages?: (MediaRef | null)[];
  /** The small picture mark a library question carries (an emoji or a short word); kept as it came, never edited. */
  visual?: string | null;
  /** Where a picked question came from (the question picker); kept as it came so a save does not lose it. */
  pickedFrom?: PickedFrom | null;
}

/** The note on a question added with the question picker: the library, or a quiz of the teacher's own school. */
export interface PickedFrom {
  kind: "LIBRARY" | "SCHOOL";
  id: string;
}

function pickedOf(v: unknown): PickedFrom | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  return (m.kind === "LIBRARY" || m.kind === "SCHOOL") && typeof m.id === "string" ? { kind: m.kind, id: m.id } : null;
}

/** The subjects whose questions get a worked solution (W51). */
export const SOLUTION_SUBJECTS = ["Math", "Science"];

/** Whether the editor offers a worked solution: for scored questions of Math and Science, or one that already has one. */
export function offersSolution(q: { type: QType; solution?: string | null }, subject: string | undefined): boolean {
  return scored(q.type) && (SOLUTION_SUBJECTS.includes(subject ?? "") || !!q.solution);
}

export const CHOICE_TYPES: QType[] = ["QUIZ", "MULTI_SELECT", "POLL"];
export const isChoiceType = (t: QType) => CHOICE_TYPES.includes(t) || t === "TRUE_FALSE";

/** Points are never given for a slide or an opinion question. */
export const scored = (t: QType) => t !== "SLIDE" && t !== "DROP_PIN" && !OPINION_TYPES.includes(t);

export function pickOf(type: QType | string | undefined): Pick {
  switch (type) {
    case "MULTI_SELECT": return "many";
    case "TYPE_ANSWER": return "text";
    case "SLIDER": return "number";
    case "PUZZLE": return "order";
    case "CATEGORISE": return "categorise";
    case "FILL_BLANKS": return "blanks";
    case "DRAG_WORDS": return "words";
    case "HOT_TEXT": return "hot";
    case "SKILL_GAME": return "skill";
    case "LABEL_DIAGRAM": return "label";
    case "SCALE": return "scale";
    case "WORD_CLOUD": return "word";
    case "OPEN_ENDED": return "long";
    case "PIN_ANSWER":
    case "DROP_PIN": return "point";
    case "BRAINSTORM": return "ideas";
    case "SLIDE": return "none";
    default: return "one";
  }
}

export function blank(type: QType): EditorQuestion {
  const base = { type, text: "", timeLimitSeconds: 20, points: 1, choices: [] as string[], correctIndexes: [] as number[],
    payload: {} as EditorPayload, explanation: null };
  switch (type) {
    case "QUIZ":
    case "MULTI_SELECT":
    case "POLL":
      return { ...base, choices: ["", "", "", ""] };
    case "TRUE_FALSE":
      return { ...base, timeLimitSeconds: 10, choices: ["True", "False"] };
    case "TYPE_ANSWER":
      return { ...base, timeLimitSeconds: 30, payload: { accept: [""] } };
    case "SLIDER":
      return { ...base, payload: { min: 0, max: 10, step: 1, answer: null, tol: 0, unit: "" } };
    case "PUZZLE":
      return { ...base, timeLimitSeconds: 30, choices: ["", "", ""] };
    case "FILL_BLANKS":
      return { ...base, timeLimitSeconds: 45, payload: { blanks: [] } };
    case "DRAG_WORDS":
      return { ...base, timeLimitSeconds: 60, payload: { blanks: [], extras: [] } };
    case "HOT_TEXT":
      return { ...base, timeLimitSeconds: 45, payload: {} };
    case "CATEGORISE":
      return { ...base, timeLimitSeconds: 45, payload: { categories: ["", ""], catItems: [{ text: "", category: 0 }, { text: "", category: 0 }] } };
    case "SLIDE":
      return { ...base, payload: { title: "" } };
    case "SCALE":
      return { ...base, payload: { min: 1, max: 5, lowLabel: "", highLabel: "" } };
    case "WORD_CLOUD":
      return { ...base, timeLimitSeconds: 30 };
    case "OPEN_ENDED":
      return { ...base, timeLimitSeconds: 60 };
    case "PIN_ANSWER":
      return { ...base, timeLimitSeconds: 30, payload: { areas: [] } };
    case "DROP_PIN":
      return { ...base, timeLimitSeconds: 30 };
    case "LABEL_DIAGRAM":
      return { ...base, timeLimitSeconds: 60, payload: { labels: [] } };
    case "SKILL_GAME":
      return { ...base, timeLimitSeconds: 90, payload: { game: null, level: null } };
    case "BRAINSTORM":
      return { ...base, payload: { ideaSeconds: 120, voteSeconds: 30 } };
  }
}

function asType(t: unknown): QType {
  return QTYPES.includes(t as QType) ? (t as QType) : "QUIZ";
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** A picture as the API sends it, or null when there is none. */
function mediaOf(v: unknown): MediaRef | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  if (typeof m.mediaId !== "string") return null;
  return { mediaId: m.mediaId, alt: typeof m.alt === "string" ? m.alt : "", url: typeof m.url === "string" ? m.url : null,
    width: num(m.width), height: num(m.height) };
}

/** The YouTube clip of a slide as the API stores it ({id, start, end}). */
function videoOf(v: unknown): SlideVideo | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  return typeof m.id === "string" ? { id: m.id, start: num(m.start) ?? 0, end: num(m.end) } : null;
}

/** A passage of text beside a question, as the API stores it ({title, text}; gap 11). */
function passageOf(v: unknown): Passage | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  const text = typeof m.text === "string" ? m.text : "";
  const title = typeof m.title === "string" ? m.title : "";
  return title || text ? { title, text } : null;
}

/** A question as the editor API sends it, made whole: the old single {@code correctIndex} is read when the list is missing. */
export function fromServer(raw: Record<string, unknown>): EditorQuestion {
  const type = asType(raw.type);
  const choices = Array.isArray(raw.choices) ? (raw.choices as unknown[]).map(String) : [];
  const old = typeof raw.correctIndex === "number" ? raw.correctIndex : -1;
  const correctIndexes = Array.isArray(raw.correctIndexes)
    ? (raw.correctIndexes as unknown[]).filter((i): i is number => typeof i === "number")
    : old >= 0 ? [old] : [];
  const p = (raw.payload && typeof raw.payload === "object" ? raw.payload : {}) as Record<string, unknown>;
  const payload: EditorPayload = {};
  if (type === "TYPE_ANSWER") payload.accept = Array.isArray(p.accept) && p.accept.length ? (p.accept as unknown[]).map(String) : [""];
  if (type === "SLIDER") {
    Object.assign(payload, { min: num(p.min), max: num(p.max), step: num(p.step), answer: num(p.answer), tol: num(p.tol),
      unit: typeof p.unit === "string" ? p.unit : "" });
  }
  if (IMAGE_TYPES.includes(type) || REVEAL_TYPES.includes(type)) {
    if (type === "PIN_ANSWER") {
      payload.areas = Array.isArray(p.areas) ? (p.areas as Record<string, unknown>[])
        .map((a) => ({ x: num(a.x) ?? 0.5, y: num(a.y) ?? 0.5, r: num(a.r) ?? 0.1 })) : [];
    }
    if (REVEAL_TYPES.includes(type) && p.reveal === true) payload.reveal = true;
    if (type === "LABEL_DIAGRAM") payload.labels = labelsOf(p.labels);
  }
  if (type === "BRAINSTORM") Object.assign(payload, { ideaSeconds: num(p.ideaSeconds) ?? 120, voteSeconds: num(p.voteSeconds) ?? 30 });
  if (type === "SCALE") {
    Object.assign(payload, { min: num(p.min), max: num(p.max), lowLabel: typeof p.lowLabel === "string" ? p.lowLabel : "",
      highLabel: typeof p.highLabel === "string" ? p.highLabel : "" });
  }
  if (type === "CATEGORISE") {
    // The API's shape (wave1c-contract.md): categoryLabels, items, and correctCategory from item index to category.
    payload.categories = Array.isArray(p.categoryLabels) ? (p.categoryLabels as unknown[]).map(String) : ["", ""];
    const key = (p.correctCategory && typeof p.correctCategory === "object" ? p.correctCategory : {}) as Record<string, unknown>;
    payload.catItems = Array.isArray(p.items)
      ? (p.items as unknown[]).map((text, i) => ({
          text: String(text),
          category: typeof key[String(i)] === "number" ? (key[String(i)] as number) : 0,
        }))
      : [{ text: "", category: 0 }, { text: "", category: 0 }];
  }
  if (type === "SKILL_GAME") {
    payload.game = typeof p.game === "string" && Object.hasOwn(SKILL_GAMES, p.game) ? (p.game as SkillGameName) : null;
    payload.level = p.level && typeof p.level === "object" ? (p.level as Record<string, unknown>) : null;
  }
  if (type === "DRAG_WORDS") payload.extras = Array.isArray(p.extras) ? (p.extras as unknown[]).map(String) : [];
  if (type === "FILL_BLANKS" || type === "DRAG_WORDS") {
    payload.blanks = Array.isArray(p.blanks)
      ? (p.blanks as unknown[]).map((g) => (Array.isArray(g) ? (g as unknown[]).map(String) : []))
      : [];
  }
  if (type === "SLIDE") {
    payload.title = typeof p.title === "string" ? p.title : "";
    if (p.why === true) payload.why = true;
  }
  const clip = audioOf(p.audio);
  if (clip) payload.audio = clip;
  // Part 2g, and gap 10 for every type: a clip to watch first (as gap 5's sound clip: present only when there is one).
  const video = videoOf(p.video);
  if (video) payload.video = video;
  // Gap 11, for every type: a passage of text beside the question.
  const passage = passageOf(p.passage);
  if (passage) payload.passage = passage;
  const solid = SOLID_TYPES.includes(type) ? solidOf(p.solid) : null;
  if (solid) payload.solid = solid;
  const image = mediaOf(raw.image);
  const pictures = Array.isArray(raw.choiceImages) ? (raw.choiceImages as unknown[]).map(mediaOf) : [];
  return {
    type,
    text: String(raw.text ?? ""),
    timeLimitSeconds: typeof raw.timeLimitSeconds === "number" ? raw.timeLimitSeconds : 20,
    points: typeof raw.points === "number" ? raw.points : 1,
    choices: type === "TRUE_FALSE" ? ["True", "False"] : choices,
    correctIndexes: type === "POLL" || type === "PUZZLE" || type === "CATEGORISE" ? [] : correctIndexes,
    payload,
    explanation: typeof raw.explanation === "string" ? raw.explanation : null,
    image,
    choiceImages: CHOICE_TYPES.includes(type) && pictures.some(Boolean)
      ? choices.map((_, i) => pictures[i] ?? null) : [],
    standard: typeof raw.standard === "string" && raw.standard ? raw.standard : null,
    solution: typeof raw.solution === "string" && raw.solution.trim() ? raw.solution : null,
    visual: typeof raw.visual === "string" && raw.visual.trim() ? raw.visual : null,
    pickedFrom: pickedOf(raw.pickedFrom),
  };
}

/**
 * Switches a question to another type, keeping what still fits: the text and explanation always, and the answers
 * between the choice types (a quiz keeps only its first right answer; a poll has none).
 */
export function changeType(q: EditorQuestion, type: QType): EditorQuestion {
  if (q.type === type) return q;
  const next: EditorQuestion = { ...blank(type), text: q.text, explanation: q.explanation, points: q.points, image: q.image ?? null,
    standard: q.standard ?? null, solution: scored(type) ? q.solution ?? null : null };
  if (CHOICE_TYPES.includes(q.type) && CHOICE_TYPES.includes(type)) {
    next.choices = [...q.choices];
    next.choiceImages = [...(q.choiceImages ?? [])];
    next.correctIndexes = type === "POLL" ? [] : type === "QUIZ" ? q.correctIndexes.slice(0, 1) : [...q.correctIndexes];
  }
  if (type === "SLIDE") next.text = q.text.slice(0, LIMITS.slideText);
  // Between fill in the blanks and drag words the gaps keep their words (drag words keeps the first of each).
  const words = q.type === "FILL_BLANKS" || q.type === "DRAG_WORDS" ? q.payload.blanks ?? [] : [];
  if (type === "FILL_BLANKS") next.payload = { blanks: fitBlanks(words, gapCount(q.text)) };
  if (type === "DRAG_WORDS") {
    next.payload = { blanks: fitBlanks(words, gapCount(q.text)).map((g) => g.slice(0, 1)), extras: [] };
  }
  // A sound clip fits every type, so it stays (gap 5).
  if (q.payload.audio) next.payload = { ...next.payload, audio: q.payload.audio };
  if (q.payload.passage) next.payload = { ...next.payload, passage: q.payload.passage };
  if (q.payload.solid && SOLID_TYPES.includes(type)) next.payload = { ...next.payload, solid: q.payload.solid };
  if (q.type === "SLIDE") next.text = q.text.slice(0, LIMITS.question);
  return next;
}

/** A diagram's labels as the server sends them: a text and a spot each; anything else is left out. */
export function labelsOf(raw: unknown): DiagramLabel[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((l) => {
    if (!l || typeof l !== "object") return [];
    const m = l as Record<string, unknown>;
    const x = num(m.x);
    const y = num(m.y);
    return x === null || y === null ? [] : [{ text: typeof m.text === "string" ? m.text : "", x, y }];
  });
}

/** The first pair of spots so close they would cover each other, as spot numbers from 1; null when none are. */
export function crowdedSpots(labels: { x: number; y: number }[]): [number, number] | null {
  for (let i = 0; i < labels.length; i++) {
    for (let j = 0; j < i; j++) {
      if (Math.abs(labels[i].x - labels[j].x) < LIMITS.spotGap && Math.abs(labels[i].y - labels[j].y) < LIMITS.spotGap) return [j + 1, i + 1];
    }
  }
  return null;
}

/** A question's sound clip as the server sent it (gap 5), or null when there is none. */
export function audioOf(raw: unknown): QuestionAudio | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (typeof a.mediaId !== "string" || !a.mediaId) return null;
  return { mediaId: a.mediaId, label: typeof a.label === "string" ? a.label : "",
    url: typeof a.url === "string" ? a.url : null, removed: a.removed === true ? true : null };
}

/** A picture with its description: only such a picture is sent (the API refuses one without). */
function described(m: MediaRef | null | undefined): m is MediaRef {
  return !!m && m.alt.trim() !== "";
}

/** What is sent to the editor API: empty optional answers and items dropped, the right answers re-numbered. */
export function toServer(q: EditorQuestion) {
  let choices = q.choices;
  let correctIndexes = [...q.correctIndexes].sort((a, b) => a - b);
  let choiceImages: ({ mediaId: string; alt: string } | null)[] = [];
  if (CHOICE_TYPES.includes(q.type) || q.type === "PUZZLE") {
    const min = q.type === "PUZZLE" ? LIMITS.minItems : LIMITS.minChoices;
    // A picture still waiting for its description stays in the editor and is not sent yet (a draft saves without it).
    const pictured = (i: number) => CHOICE_TYPES.includes(q.type) && described(q.choiceImages?.[i]);
    // An answer that is only a picture is kept even with no text.
    const keep = q.choices.map((c, i) => i < min || c.trim() !== "" || correctIndexes.includes(i) || pictured(i));
    choices = q.choices.filter((_, i) => keep[i]);
    correctIndexes = correctIndexes.filter((i) => keep[i]).map((i) => keep.slice(0, i).filter(Boolean).length);
    if (CHOICE_TYPES.includes(q.type)) {
      const kept = q.choices.map((_, i) => (described(q.choiceImages?.[i]) ? q.choiceImages![i] : null)).filter((_, i) => keep[i]);
      choiceImages = kept.some(Boolean) ? kept.map((m) => (m ? { mediaId: m.mediaId, alt: m.alt.trim() } : null)) : [];
    }
  }
  let payload: Record<string, unknown> = {};
  switch (q.type) {
    case "TYPE_ANSWER":
      choices = [];
      correctIndexes = [];
      payload = { accept: (q.payload.accept ?? []).map((a) => a.trim()).filter((a) => a !== "") };
      break;
    case "SLIDER": {
      const p = q.payload;
      choices = [];
      correctIndexes = [];
      payload = { min: p.min ?? null, max: p.max ?? null, step: p.step ?? null, answer: p.answer ?? null, tol: p.tol ?? 0,
        unit: (p.unit ?? "").trim() };
      break;
    }
    case "SLIDE":
      choices = [];
      correctIndexes = [];
      payload = { title: (q.payload.title ?? "").trim(), ...(q.payload.why ? { why: true } : {}) };
      break;
    case "CATEGORISE": {
      const cp = q.payload;
      choices = [];
      correctIndexes = [];
      const labels = (cp.categories ?? []).map((c) => c.trim());
      const items = (cp.catItems ?? []).filter((it) => it.text.trim());
      const correctCategory: Record<string, number> = {};
      items.forEach((it, i) => {
        if (it.category >= 0 && it.category < labels.length) correctCategory[String(i)] = it.category;
      });
      payload = { categoryLabels: labels, items: items.map((it) => it.text.trim()), correctCategory };
      break;
    }
    case "FILL_BLANKS":
      choices = [];
      correctIndexes = [];
      payload = { blanks: fitBlanks(q.payload.blanks ?? [], gapCount(q.text))
        .map((gap) => gap.map((a) => a.trim()).filter((a) => a !== "")) };
      break;
    case "DRAG_WORDS":
      choices = [];
      correctIndexes = [];
      payload = { blanks: fitBlanks(q.payload.blanks ?? [], gapCount(q.text)).map((gap) => [gap[0].trim()]),
        extras: (q.payload.extras ?? []).map((w) => w.trim()).filter((w) => w !== "") };
      break;
    case "HOT_TEXT": {
      // Gap 12: the hot words are not typed as separate options; they are the words marked in the passage itself
      // (*word*), in the order they appear there (QuizEditor.choices() does the same on the server).
      const words = hotWords(q.text);
      choices = words;
      correctIndexes = q.correctIndexes.filter((i) => i >= 0 && i < words.length).sort((a, b) => a - b);
      payload = {};
      break;
    }
    case "SCALE":
      choices = [];
      correctIndexes = [];
      payload = { min: q.payload.min ?? null, max: q.payload.max ?? null, lowLabel: (q.payload.lowLabel ?? "").trim(),
        highLabel: (q.payload.highLabel ?? "").trim() };
      break;
    case "WORD_CLOUD":
    case "OPEN_ENDED":
      choices = [];
      correctIndexes = [];
      break;
    case "BRAINSTORM":
      choices = [];
      correctIndexes = [];
      payload = { ideaSeconds: q.payload.ideaSeconds ?? 120, voteSeconds: q.payload.voteSeconds ?? 30 };
      break;
    case "PIN_ANSWER":
    case "DROP_PIN":
      choices = [];
      correctIndexes = [];
      payload = {};
      if (q.type === "PIN_ANSWER") payload.areas = (q.payload.areas ?? []).map(roundArea);
      break;
    case "LABEL_DIAGRAM":
      choices = [];
      correctIndexes = [];
      payload = { labels: (q.payload.labels ?? []).map((l) => ({ text: l.text.trim(), x: round4(l.x), y: round4(l.y) })) };
      break;
    case "SKILL_GAME":
      choices = [];
      correctIndexes = [];
      payload = { game: q.payload.game ?? null, level: q.payload.level ?? null };
      break;
    case "POLL":
    case "PUZZLE":
      correctIndexes = [];
      break;
    case "TRUE_FALSE":
      choices = ["True", "False"];
      break;
  }
  if (REVEAL_TYPES.includes(q.type) && q.payload.reveal === true && q.image) {
    payload = { ...payload, reveal: true };
  }
  // Gap 5: a sound clip on any type goes up as its id and label; the signed address is the server's to add.
  const clip = q.payload.audio;
  if (clip?.mediaId) payload = { ...payload, audio: { mediaId: clip.mediaId, label: (clip.label ?? "").trim() } };
  // Part 2g, and gap 10 for every type: a clip to watch first. A pasted link goes up as it is: the server keeps only
  // the YouTube id and the times.
  const v = q.payload.video;
  if (v && (v.url?.trim() || v.id)) {
    payload = { ...payload, video: v.url?.trim() ? { url: v.url.trim(), start: v.start, end: v.end } : { id: v.id, start: v.start, end: v.end } };
  }
  // Gap 11, for every type: a passage of text beside the question.
  const psg = q.payload.passage;
  if (psg && (psg.title.trim() || psg.text.trim())) {
    payload = { ...payload, passage: { title: psg.title.trim(), text: psg.text.trim() } };
  }
  if (q.payload.solid && SOLID_TYPES.includes(q.type)) payload = { ...payload, solid: q.payload.solid };
  return {
    type: q.type,
    text: q.text,
    timeLimitSeconds: q.timeLimitSeconds,
    points: q.points,
    choices,
    correctIndexes,
    // Kept for a server that still reads one right answer: the same as correctIndexes[0] for quiz and true/false.
    correctIndex: q.type === "QUIZ" || q.type === "TRUE_FALSE" ? correctIndexes[0] ?? -1 : -1,
    payload,
    explanation: q.explanation,
    image: described(q.image) ? { mediaId: q.image!.mediaId, alt: q.image!.alt.trim() } : null,
    choiceImages,
    standard: standardCode(q.standard),
    solution: scored(q.type) && q.solution && q.solution.trim() ? q.solution.trim() : null,
    visual: q.visual ?? null,
    pickedFrom: q.pickedFrom ?? null,
  };
}

/** Decimal places a step needs: 0.25 → 2, 5 → 0. */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step >= 1 && Number.isInteger(step)) return 0;
  const s = String(step);
  if (s.includes("e-")) return Number(s.split("e-")[1]);
  return (s.split(".")[1] ?? "").length;
}

const EPS = 1e-9;

/** How many steps the slider has from min to max, or null when it doesn't divide evenly. */
export function stepCount(min: number, max: number, step: number): number | null {
  const n = (max - min) / step;
  const r = Math.round(n);
  return Math.abs(n - r) < 1e-6 ? r : null;
}

export function onStep(value: number, min: number, step: number): boolean {
  const n = (value - min) / step;
  return Math.abs(n - Math.round(n)) < 1e-6;
}

/** The nearest value on a step within [min, max], rounded to the step's decimals so 0.1 + 0.2 stays 0.3. */
export function snap(value: number, s: { min: number; max: number; step: number }): number {
  const k = Math.round((value - s.min) / s.step);
  const v = Math.min(s.max, Math.max(s.min, s.min + k * s.step));
  return Number(v.toFixed(decimalsOf(s.step)));
}

/** Where a slider starts: the step nearest the middle. */
export function sliderStart(s: { min: number; max: number; step: number }): number {
  return snap((s.min + s.max) / 2, s);
}

/** A number in the slider's own precision, with the unit when there is one: "7.5 m". */
export function formatNumber(value: number, step: number, unit = ""): string {
  const d = decimalsOf(step);
  const text = value.toLocaleString(pageTag(), { minimumFractionDigits: d, maximumFractionDigits: d });
  return unit ? text + " " + unit : text;
}

/**
 * A typed answer as the server compares it: NFKC, lower case, trimmed, trailing . , ! ? ; : removed, and inner runs of
 * white space made one space.
 */
export function normaliseTyped(text: string): string {
  return text.normalize("NFKC").toLowerCase().trim().replace(/[.,!?;:]+$/u, "").trim().replace(/\s+/gu, " ");
}

function sameAfterTrim(list: string[], pictures: ({ mediaId: string } | null | undefined)[] = []): boolean {
  return new Set(list.map((c, i) => c.trim() + (pictures[i] ? "|" + pictures[i]!.mediaId : ""))).size !== list.length;
}

/** The picture's description is required (part 2f, W21): screen readers and read-aloud need it. */
function pictureProblem(image: MediaRef | null | undefined, name: string): string | null {
  if (image && !image.alt.trim()) return "Describe " + name + " in a few words, for people who can't see it.";
  return null;
}

/** What still stops a question from being published, in plain words; null when it is ready. Mirrors the server's rules. */
export function missing(raw: EditorQuestion): string | null {
  const wire = toServer(raw);
  const q = { ...raw, choices: wire.choices, correctIndexes: wire.correctIndexes };
  const pictures = wire.choiceImages;
  const pictureIssue = pictureProblem(raw.image, q.type === "SLIDE" ? "the slide's picture" : "the question's picture");
  // Part 2g, and gap 10 for every type: a clip to watch first.
  const videoIssue = videoProblem(raw.payload.video);
  // Gap 11, for every type: a passage of text beside the question.
  const passageIssue = passageProblem(raw.payload.passage);
  if (q.type === "SLIDE") {
    const title = (raw.payload.title ?? "").trim();
    if (!title) return "Give the slide a title.";
    if (title.length > LIMITS.slideTitle) return `Shorten the title to ${LIMITS.slideTitle} characters or fewer.`;
    if (q.text.length > LIMITS.slideText) return `Shorten the slide's text to ${LIMITS.slideText} characters or fewer.`;
    return pictureIssue ?? videoIssue ?? passageIssue;
  }
  if (!q.text.trim()) return "Write the question.";
  if (pictureIssue) return pictureIssue;
  if (videoIssue) return videoIssue;
  if (passageIssue) return passageIssue;
  const solidIssue = SOLID_TYPES.includes(q.type) ? solidProblem(raw.payload.solid, q.choices) : null;
  if (solidIssue) return solidIssue;
  const maxText = q.type === "FILL_BLANKS" || q.type === "DRAG_WORDS" || q.type === "HOT_TEXT" ? LIMITS.blanksText : LIMITS.question;
  if (q.text.length > maxText) return `Shorten the question to ${maxText} characters or fewer.`;

  if (REVEAL_TYPES.includes(q.type) && raw.payload.reveal && !raw.image) return "Add a picture to uncover, or untick Uncover.";

  if (CHOICE_TYPES.includes(q.type)) {
    const undescribed = (raw.choiceImages ?? []).findIndex((m) => m && !m.alt.trim());
    if (undescribed >= 0) return "Describe answer " + (undescribed + 1) + "'s picture in a few words, for people who can't see it.";
    if (q.choices.filter((c, i) => c.trim() || pictures[i]).length < LIMITS.minChoices) return "Write at least two answers.";
    if (q.choices.length > LIMITS.maxChoices) return "A question can have at most six answers. Remove one.";
    if (q.choices.some((c, i) => !c.trim() && !pictures[i])) return "Fill in or remove the empty answer, or give it a picture.";
    if (q.choices.some((c) => c.length > LIMITS.answer)) return `Shorten each answer to ${LIMITS.answer} characters or fewer.`;
    if (sameAfterTrim(q.choices, pictures)) return "Make every answer different.";
    if (q.type === "QUIZ" && q.correctIndexes.length !== 1) return "Mark the correct answer.";
    if (q.type === "MULTI_SELECT") {
      if (q.correctIndexes.length < 1) return "Mark at least one correct answer.";
      if (q.correctIndexes.length >= q.choices.length) {
        return "Leave at least one answer unmarked: when every answer is correct, there is nothing to choose.";
      }
    }
    return null;
  }
  if (q.type === "TRUE_FALSE") return q.correctIndexes.length === 1 ? null : "Mark the correct answer.";

  if (q.type === "TYPE_ANSWER") {
    const all = (raw.payload.accept ?? []).map((a) => a.trim());
    const accept = all.filter((a) => a !== "");
    if (accept.length < LIMITS.minAccept) return "Add at least one accepted answer.";
    if (all.length > accept.length) return "Fill in or remove the empty accepted answer.";
    if (accept.length > LIMITS.maxAccept) return "A question can accept at most " + LIMITS.maxAccept + " answers. Remove one.";
    if (accept.some((a) => a.length > LIMITS.accept)) return `Shorten each accepted answer to ${LIMITS.accept} characters or fewer.`;
    if (new Set(accept.map(normaliseTyped)).size !== accept.length) {
      return "Two accepted answers are the same once capitals and end punctuation are ignored. Remove one.";
    }
    return null;
  }

  if (q.type === "FILL_BLANKS") {
    const gaps = gapCount(q.text);
    if (gaps === 0) return "Mark each gap in the sentence with three underscores: ___";
    if (gaps > LIMITS.maxBlanks) return `A sentence can have at most ${LIMITS.maxBlanks} gaps. Remove one.`;
    const blanks = fitBlanks(raw.payload.blanks ?? [], gaps);
    for (let i = 0; i < gaps; i++) {
      const all = blanks[i].map((a) => a.trim());
      const accept = all.filter((a) => a !== "");
      if (accept.length < 1) return `Give gap ${i + 1} at least one accepted answer.`;
      if (all.length > accept.length) return `Fill in or remove the empty answer in gap ${i + 1}.`;
      if (accept.length > LIMITS.blankAccepted) return `Gap ${i + 1} can accept at most ${LIMITS.blankAccepted} answers. Remove one.`;
      if (accept.some((a) => a.length > LIMITS.blank)) return `Shorten each answer in gap ${i + 1} to ${LIMITS.blank} characters or fewer.`;
    }
    return null;
  }

  if (q.type === "DRAG_WORDS") return dragWordsProblem(q.text, raw.payload.blanks ?? [], raw.payload.extras ?? []);

  if (q.type === "HOT_TEXT") return hotTextProblem(raw.text, raw.correctIndexes);

  if (q.type === "SKILL_GAME") {
    if (!raw.payload.game) return "Choose a skill game.";
    if (!raw.payload.level) return "Choose a level for the game.";
    return raw.payload.levelProblem ? "This level can't be played yet: " + raw.payload.levelProblem + "." : null;
  }

  if (q.type === "SLIDER") {
    const { min, max, step, answer, tol, unit = "" } = raw.payload;
    if (min == null || max == null) return "Enter the slider's lowest and highest values.";
    if (step == null) return "Enter the slider's step.";
    if (answer == null) return "Enter the right answer.";
    if (tol == null) return "Enter the tolerance (0 for an exact answer).";
    if (!(min < max)) return "Make the highest value bigger than the lowest.";
    if (!(step > 0)) return "Make the step bigger than 0.";
    const steps = stepCount(min, max, step);
    if (steps === null) return "The step must divide the range evenly, from the lowest value to the highest.";
    if (steps > LIMITS.maxSteps) {
      return `That makes ${steps.toLocaleString(pageTag())} steps; a slider allows at most 1,000. Use a bigger step or a smaller range.`;
    }
    if (answer < min - EPS || answer > max + EPS) return "Put the right answer between the lowest and highest values.";
    if (!onStep(answer, min, step)) return `Put the right answer on a step: from ${min}, in steps of ${step}.`;
    if (tol < 0 || tol > max - min + EPS) return `Make the tolerance between 0 and ${Number((max - min).toFixed(6))}.`;
    if (unit.trim().length > LIMITS.unit) return `Shorten the unit to ${LIMITS.unit} characters or fewer.`;
    return null;
  }

  if (q.type === "PUZZLE") {
    if (q.choices.filter((c) => c.trim()).length < LIMITS.minItems) return "Write at least three items to put in order.";
    if (q.choices.length > LIMITS.maxItems) return "A puzzle can have at most six items. Remove one.";
    if (q.choices.some((c) => !c.trim())) return "Fill in or remove the empty item.";
    if (q.choices.some((c) => c.trim().length > LIMITS.item)) return `Shorten each item to ${LIMITS.item} characters or fewer.`;
    if (sameAfterTrim(q.choices)) return "Make every item different.";
    return null;
  }

  if (q.type === "SCALE") {
    const { min, max, lowLabel = "", highLabel = "" } = raw.payload;
    if (min !== 0 && min !== 1) return "Start the scale at 0 or 1.";
    if (max == null || !Number.isInteger(max) || max <= min || max > LIMITS.scaleMax) return "End the scale at a whole number above its start, up to 10.";
    if (!lowLabel.trim() || !highLabel.trim()) return "Label both ends of the scale.";
    if (lowLabel.trim().length > LIMITS.scaleLabel || highLabel.trim().length > LIMITS.scaleLabel) {
      return `Shorten each end label to ${LIMITS.scaleLabel} characters or fewer.`;
    }
    return null;
  }
  if (q.type === "WORD_CLOUD" || q.type === "OPEN_ENDED") return null;
  if (q.type === "BRAINSTORM") {
    const { ideaSeconds, voteSeconds } = raw.payload;
    if (ideaSeconds == null || ideaSeconds < 30 || ideaSeconds > 240) return "The ideas round lasts 30 seconds to 4 minutes.";
    if (voteSeconds == null || voteSeconds < 15 || voteSeconds > 120) return "The votes round lasts 15 seconds to 2 minutes.";
    return null;
  }
  if (IMAGE_TYPES.includes(q.type)) {
    // The picture to answer on is the question's own upload (its description is checked with every picture above).
    if (!raw.image) return "Add a picture to answer on.";
    if (q.type === "PIN_ANSWER") {
      const areas = raw.payload.areas ?? [];
      if (areas.length === 0) return "Mark the right area on the image.";
      if (areas.length > LIMITS.maxAreas) return "Mark up to 3 right areas.";
    }
    if (q.type === "LABEL_DIAGRAM") {
      const labels = raw.payload.labels ?? [];
      if (labels.length < LIMITS.minLabels) return "Click the picture to add at least two spots, then label each one.";
      if (labels.length > LIMITS.maxLabels) return `A diagram can have at most ${LIMITS.maxLabels} labels. Remove one.`;
      const empty = labels.findIndex((l) => !l.text.trim());
      if (empty >= 0) return `Write the label for spot ${empty + 1}.`;
      if (labels.some((l) => l.text.trim().length > LIMITS.label)) return `Shorten each label to ${LIMITS.label} characters or fewer.`;
      if (new Set(labels.map((l) => l.text.trim().toLowerCase())).size !== labels.length) return "Make every label different.";
      const crowded = crowdedSpots(labels);
      if (crowded) return `Spots ${crowded[0]} and ${crowded[1]} are on top of each other. Move one.`;
    }
    return null;
  }

  if (q.type === "CATEGORISE") {
    const cats = raw.payload.categories ?? [];
    const items = raw.payload.catItems ?? [];
    const filledCats = cats.filter((c) => c.trim());
    if (filledCats.length < LIMITS.minCategories) return "Add at least two categories.";
    if (cats.length > LIMITS.maxCategories) return `A question can have at most ${LIMITS.maxCategories} categories. Remove one.`;
    if (cats.some((c) => !c.trim())) return "Fill in or remove the empty category.";
    if (cats.some((c) => c.trim().length > LIMITS.categoryLabel)) return `Shorten each category to ${LIMITS.categoryLabel} characters or fewer.`;
    if (sameAfterTrim(cats)) return "Make every category different.";
    const filledItems = items.filter((it) => it.text.trim());
    if (filledItems.length < LIMITS.minCatItems) return "Add at least two items to sort.";
    if (items.length > LIMITS.maxCatItems) return `A question can have at most ${LIMITS.maxCatItems} items. Remove one.`;
    if (items.some((it) => !it.text.trim())) return "Fill in or remove the empty item.";
    if (items.some((it) => it.text.trim().length > LIMITS.catItem)) return `Shorten each item to ${LIMITS.catItem} characters or fewer.`;
    if (sameAfterTrim(items.map((it) => it.text))) return "Make every item different.";
    if (filledItems.some((it) => it.category < 0 || it.category >= cats.length)) return "Assign every item to a category.";
    return null;
  }
  return null;
}

/** The answer key of a closed question, as the server sends it in {@code key}. */
export interface AnswerKey {
  accept?: string[];
  answer?: number;
  tol?: number;
  unit?: string;
  order?: string[];
  categories?: string[];
  catItems?: { text: string; category: number }[];
  /** FILL_BLANKS: per gap, its accepted answers; DRAG_WORDS: per gap, its one word. */
  blanks?: string[][];
  /** DRAG_WORDS: the words that fit no gap. */
  extras?: string[];
  /** LABEL_DIAGRAM: each label with its spot, in spot order. */
  labels?: DiagramLabel[];
  /** SKILL_GAME: which game (a report only), and one work that solves the level. */
  game?: SkillGameName;
  solution?: Record<string, unknown>;
}

/** The right answer in words, for the player's result and the host's results: "7.5 m (± 0.5)", "Seed → Sprout → Tree". */
export function keyText(qtype: QType | string, key: AnswerKey | null | undefined, choices: string[], correctIndexes: number[],
                        step = 1, say: Say = english): string | null {
  const or = say.tag ? " / " : " or ";
  switch (qtype) {
    case "POLL":
    case "SLIDE":
      return null;
    case "TYPE_ANSWER":
      return key?.accept?.length ? key.accept.join(or) : null;
    case "SLIDER": {
      if (key?.answer === undefined || key.answer === null) return null;
      const tol = key.tol ?? 0;
      const text = formatNumber(key.answer, step, key.unit ?? "");
      return tol > 0 ? `${text} (± ${formatNumber(tol, step)})` : text;
    }
    case "SKILL_GAME":
      return solutionText(key?.solution, say);
    case "PUZZLE":
      return key?.order?.length ? key.order.join(" → ") : null;
    case "FILL_BLANKS":
    case "DRAG_WORDS":
      if (!key?.blanks?.length) return null;
      return key.blanks.map((gap, i) => (key.blanks!.length > 1 ? `${i + 1}: ` : "") + gap.join(or)).join(" · ");
    case "LABEL_DIAGRAM":
      return key?.labels?.length ? key.labels.map((l, i) => `${i + 1} ${l.text}`).join(" · ") : null;
    case "CATEGORISE":
      if (!key?.categories?.length || !key?.catItems?.length) return null;
      return key.categories.map((cat, ci) => {
        const items = key.catItems!.filter((it) => it.category === ci).map((it) => it.text);
        return cat + ": " + (items.length ? items.join(", ") : "—");
      }).join(" · ");
    default: {
      const picked = correctIndexes.filter((i) => i >= 0 && i < choices.length).map((i) => choices[i]);
      return picked.length ? picked.join(", ") : null;
    }
  }
}

/** A gap in a fill-in-the-blanks sentence: three or more underscores, as the server reads it. */
const GAP = /_{3,}/gu;

/** How many gaps the sentence has. */
export function gapCount(text: string): number {
  return (text.match(GAP) ?? []).length;
}

/**
 * The sentence cut at its gaps: the texts around them, always one more than the gaps ("Plants make food by ___." →
 * ["Plants make food by ", "."]).
 */
export function sentenceParts(text: string): string[] {
  return text.split(GAP);
}

/** Gap 12: a hot word in a passage, wrapped in one asterisk, mirroring {@link GAP}'s underscore convention. */
const HOT = /\*([^*]+)\*/gu;

/** How many words {@code text} marks hot (each wrapped in one asterisk). */
export function hotWordsIn(text: string): number {
  return (text.match(HOT) ?? []).length;
}

/** The hot words themselves, trimmed, in the order they appear in the passage. */
export function hotWords(text: string): string[] {
  return Array.from(text.matchAll(HOT), (m) => m[1].trim());
}

/**
 * The passage cut at its hot words: the texts around them, always one more than the hot words, mirroring
 * {@link sentenceParts}.
 */
export function hotTextParts(text: string): string[] {
  return text.split(HOT).filter((_, i) => i % 2 === 0);
}

/** The accepted answers made to fit {@code count} gaps: extra gaps dropped, missing ones added with one empty answer. */
export function fitBlanks(blanks: string[][], count: number): string[][] {
  return Array.from({ length: count }, (_, i) => (blanks[i]?.length ? [...blanks[i]] : [""]));
}

/** A share in whole percent, 0 when there is nothing to share. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** Where a value sits on a slider's scale, from 0 to 100, for drawing the spread. */
export function position(value: number, min: number, max: number): number {
  if (!(max > min)) return 0;
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

/** Adds or removes one choice in a multi-select answer, keeping the list in order. */
export function toggle(picked: number[], i: number): number[] {
  return picked.includes(i) ? picked.filter((p) => p !== i) : [...picked, i].sort((a, b) => a - b);
}

/** A player's own result, read for its kind: right, partly right (some points), wrong, no answer, or a poll vote. */
export type Outcome = "correct" | "partial" | "wrong" | "none" | "vote";

export function outcomeOf(r: { answered: boolean; correct: boolean; fraction?: number; counted?: boolean; points?: number }): Outcome {
  if (r.counted === false) return r.answered ? "vote" : "none";
  if (!r.answered) return "none";
  if (r.correct) return "correct";
  const fraction = r.fraction ?? 0;
  return fraction > 0 ? "partial" : "wrong";
}

const round4 = (v: number) => Math.round(v * 10000) / 10000;

function roundArea(a: PinArea): PinArea {
  return { x: round4(a.x), y: round4(a.y), r: round4(a.r) };
}

/** Is the point inside the circle, judged in the image's proportions (as the server judges it, W28)? */
export function insideArea(p: { x: number; y: number }, a: PinArea, aspect: number): boolean {
  const dx = p.x - a.x;
  const dy = (p.y - a.y) / aspect;
  return dx * dx + dy * dy <= a.r * a.r + 1e-9;
}

/** Image reveal (W30): how many of the five tiles are uncovered at {@code now}, timed from when the question opened. */
export function revealStep(openedAt: number, closesAt: number, now: number): number {
  if (!(closesAt > openedAt)) return 5;
  const share = (now - openedAt) / (closesAt - openedAt);
  return Math.max(1, Math.min(5, Math.floor(share * 5) + 1));
}

/** The longest standard code the API takes (W63). */
export const STANDARD_MAX = 30;

/** A standard code as it is sent: trimmed, in capitals, null when empty. The API refuses anything but letters, digits, dots and dashes. */
export function standardCode(raw: string | null | undefined): string | null {
  const code = (raw ?? "").trim().toUpperCase();
  return code === "" ? null : code;
}

/** True when a code is empty or 2 to 30 letters, digits, dots and dashes (what the API accepts). */
export function standardOk(raw: string | null | undefined): boolean {
  const code = standardCode(raw);
  return code === null || /^[A-Z0-9][A-Z0-9.-]{1,29}$/.test(code);
}

/**
 * What a drag-words question still needs (gap 8), or null: gaps in the passage, one word for each, up to 4 extra
 * words, none empty or too long, and every word different (so each has one place).
 */
export function dragWordsProblem(text: string, blanks: string[][], extras: string[]): string | null {
  const gaps = gapCount(text);
  if (gaps === 0) return "Mark each gap in the passage with three underscores: ___";
  if (gaps > LIMITS.maxBlanks) return `A passage can have at most ${LIMITS.maxBlanks} gaps. Remove one.`;
  const words = fitBlanks(blanks, gaps).map((g) => g[0].trim());
  const missing = words.findIndex((w) => w === "");
  if (missing >= 0) return `Write the word for gap ${missing + 1}.`;
  if (extras.length > LIMITS.maxExtras) return `Add at most ${LIMITS.maxExtras} extra words. Remove one.`;
  if (extras.some((w) => !w.trim())) return "Fill in or remove the empty extra word.";
  const all = [...words, ...extras.map((w) => w.trim())];
  if (all.some((w) => w.length > LIMITS.blank)) return `Shorten each word to ${LIMITS.blank} characters or fewer.`;
  if (new Set(all.map(normaliseTyped)).size !== all.length) return "Make every word different, so each has one place.";
  return null;
}

/**
 * What a hot-text question still needs (gap 12), or null: 2 to 6 words marked hot in the passage, at least one of
 * them right, at least one wrong (the same rule as multi-select). {@code correctIndexes} here are the raw ones from
 * the editor, before they are filtered to the current hot-word count.
 */
export function hotTextProblem(text: string, correctIndexes: number[]): string | null {
  const hot = hotWordsIn(text);
  if (hot < LIMITS.minChoices || hot > LIMITS.maxChoices) {
    return `Mark ${LIMITS.minChoices} to ${LIMITS.maxChoices} words hot in the passage, by wrapping each in one asterisk (*word*).`;
  }
  const words = hotWords(text);
  if (words.some((w) => w.length > LIMITS.answer)) return `Shorten each hot word to ${LIMITS.answer} characters or fewer.`;
  const right = correctIndexes.filter((i) => i >= 0 && i < hot);
  if (right.length < 1) return "Mark at least one hot word right.";
  if (right.length >= hot) return "Leave at least one hot word wrong: when every word is right, there is nothing to choose.";
  return null;
}
