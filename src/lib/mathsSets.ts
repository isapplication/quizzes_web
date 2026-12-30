import type { Phrase } from "./say";
import { type EditorQuestion, fromServer } from "./questionTypes";

/** Maths sets with a 3D object, made by the server from numbers (Maths3DSets.java): what a teacher picks from. */

export type MathsSetKind = "COUNT_CUBES" | "BLOCK_ARRAY" | "FAIR_SLICES" | "TAP_PART" | "MATCH";

export const MATHS_SETS: { kind: MathsSetKind; name: Phrase; about: Phrase; lowestGrade: number }[] = [
  { kind: "COUNT_CUBES", name: "Count the cubes", about: "How many cubes are in the stack? From grade 3 some cubes are hidden behind others.", lowestGrade: 0 },
  { kind: "BLOCK_ARRAY", name: "Block arrays", about: "Rows, columns and layers of cubes: multiplication, and volume from grade 5.", lowestGrade: 3 },
  { kind: "FAIR_SLICES", name: "Fair slices", about: "Which fraction of the cake or bar is coloured? Equal fractions from grade 4.", lowestGrade: 3 },
  { kind: "TAP_PART", name: "Tap the part", about: "Find a corner, an edge or a face of a solid, by tapping its letter.", lowestGrade: 3 },
  { kind: "MATCH", name: "Match nets and views", about: "Which net folds into the solid? Which drawing shows the stack from above or from the front?", lowestGrade: 3 },
];

/** At most this many questions in one set (Maths3DSets.MAX_QUESTIONS). */
export const SET_SIZES = [5, 10, 15, 20];

export const setsForGrade = (grade: number) => MATHS_SETS.filter((set) => grade >= set.lowestGrade);

/** The server's questions in the editor's shape: drafts, saved only when the teacher adds them. */
export const draftsOf = (questions: Record<string, unknown>[]): EditorQuestion[] => questions.map(fromServer);
