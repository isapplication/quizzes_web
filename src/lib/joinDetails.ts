/**
 * Join details: a teacher may ask players for a grade, a course and one extra key (a roll number, a section) as they
 * join a live game. Every one is optional, nobody is held back for leaving them empty, and what the school already
 * knows about a signed-in student is never asked again (the server uses its own value either way).
 */

export interface JoinAsk {
  grade: boolean;
  course: boolean;
  /** The extra key's name ("Roll number"); null when the game does not ask for one. */
  keyLabel: string | null;
}

export interface JoinPrompt {
  ask: JoinAsk;
  /** The signed-in student's grade in their school profile (0 is Kindergarten), or null. */
  knownGrade: number | null;
  /** The signed-in student's courses by name; empty for a guest. */
  knownCourses: string[];
}

export interface TypedDetails {
  grade: string;
  course: string;
  key: string;
}

export const EMPTY_DETAILS: TypedDetails = { grade: "", course: "", key: "" };

export function asksAnything(prompt: JoinPrompt | null | undefined): boolean {
  return !!prompt && (prompt.ask.grade || prompt.ask.course || prompt.ask.keyLabel !== null);
}

/** Does the grade box show? Not when the school already knows it. */
export function showsGrade(prompt: JoinPrompt): boolean {
  return prompt.ask.grade && prompt.knownGrade === null;
}

/**
 * Does the course show, and how? A student with exactly one course is not asked (the server uses it); with several
 * they pick one of their own; a guest, or a student with none, may type one.
 */
export function courseInput(prompt: JoinPrompt): "none" | "pick" | "type" {
  if (!prompt.ask.course) return "none";
  if (prompt.knownCourses.length === 1) return "none";
  return prompt.knownCourses.length > 1 ? "pick" : "type";
}

/** Is there anything left for the player to type or pick? An auto-join waits for them only when there is. */
export function needsTyping(prompt: JoinPrompt | null | undefined): boolean {
  if (!prompt || !asksAnything(prompt)) return false;
  return showsGrade(prompt) || courseInput(prompt) !== "none" || prompt.ask.keyLabel !== null;
}

/** The grades a player may choose: Kindergarten, then 1 to 12. */
export const GRADE_CHOICES: { value: string; label: string }[] = [
  { value: "0", label: "Kindergarten" },
  ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: "Grade " + (i + 1) })),
];

/** What goes in the join request: only the parts the player filled in, or null when none. */
export function detailsBody(prompt: JoinPrompt | null | undefined, typed: TypedDetails): Partial<TypedDetails> | null {
  if (!prompt || !asksAnything(prompt)) return null;
  const out: Partial<TypedDetails> = {};
  if (showsGrade(prompt) && typed.grade.trim()) out.grade = typed.grade.trim();
  if (courseInput(prompt) !== "none" && typed.course.trim()) out.course = typed.course.trim();
  if (prompt.ask.keyLabel !== null && typed.key.trim()) out.key = typed.key.trim();
  return Object.keys(out).length > 0 ? out : null;
}

/** The report filter value that means "the player gave none". */
export const NOT_PROVIDED = "none";

export interface DetailFilter {
  grade: string;
  course: string;
  key: string;
}

export const NO_FILTER: DetailFilter = { grade: "", course: "", key: "" };

/** A grade as the report shows it: 0 is Kindergarten. */
export function gradeLabel(grade: number | null | undefined): string {
  if (grade === null || grade === undefined) return "–";
  return grade === 0 ? "Kindergarten" : "Grade " + grade;
}

/** The report's query string for the chosen filters ("" when none), encoded for the address. */
export function filterQuery(filter: DetailFilter): string {
  const parts = (["grade", "course", "key"] as const)
    .filter((k) => filter[k] !== "")
    .map((k) => k + "=" + encodeURIComponent(filter[k]));
  return parts.length > 0 ? "?" + parts.join("&") : "";
}

const STORE = "isquiz.joinDetails";

/** The values this device typed last time, so a student need not type them again. */
export function loadDetails(): TypedDetails {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (raw && typeof raw === "object") {
      return {
        grade: typeof raw.grade === "string" ? raw.grade : "",
        course: typeof raw.course === "string" ? raw.course : "",
        key: typeof raw.key === "string" ? raw.key : "",
      };
    }
  } catch {
    // Storage blocked or damaged: start empty.
  }
  return EMPTY_DETAILS;
}

export function storeDetails(typed: TypedDetails): void {
  try {
    localStorage.setItem(STORE, JSON.stringify(typed));
  } catch {
    // Private mode: the student simply types them again next time.
  }
}
