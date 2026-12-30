import type { QuizSummary } from "./content";
import type { LibraryCard } from "./library";

/** A teacher's own arrangement of quizzes: folders and favourites (quiz-docs/docs/folders-favourites-trash-plan.md). */
export interface Folder {
  folderId: string;
  name: string;
  /** Who it is shared with; missing from an older server. */
  allStaff?: boolean;
  groupNames?: string[];
}

export function isShared(folder: Folder): boolean {
  return folder.allStaff === true || (folder.groupNames?.length ?? 0) > 0;
}

/** A folder a colleague shares; {@code quizIds}: their quizzes in it. */
export interface SharedFolder {
  folderId: string;
  name: string;
  ownerName: string;
  quizIds: string[];
}

/** One quiz the teacher marked or put in a folder; exactly one of the two quiz ids is set. */
export interface SavedQuiz {
  quizId: string | null;
  libraryQuizId: string | null;
  folderId: string | null;
  favourite: boolean;
}

export interface Arrangement {
  folders: Folder[];
  saved: SavedQuiz[];
  /** The cards of the saved library quizzes that are still published. */
  library: LibraryCard[];
}

export interface TrashedQuiz {
  quizId: string;
  title: string;
  subject: string;
  grade: number;
  questionCount: number;
  deletedAt: string;
  daysLeft: number;
  /** Who deleted it, when that was not its owner. */
  deletedBy: string | null;
  /** Restored, it opens to colleagues again. */
  shared?: boolean;
}

/** The folder all the quizzes are in; null when none is in a folder, undefined when they are in different places. */
export function sharedPlace(quizzes: ShelfQuiz[]): string | null | undefined {
  const places = new Set(quizzes.map((q) => q.folderId));
  return places.size === 1 ? [...places][0] : undefined;
}

/** Folders as a person would sort them: "Unit 2" before "Unit 10". */
export function inReadingOrder(arrangement: Arrangement): Arrangement {
  const folders = [...arrangement.folders].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { ...arrangement, folders };
}

/** The quizzes a change is about: the school's own and the library's. */
export interface ChosenQuizzes {
  quizIds: string[];
  libraryQuizIds: string[];
}

/** The most quizzes the API changes in one call (QuizFolders.MAX_AT_ONCE). */
export const MAX_AT_ONCE = 100;
export const MAX_FOLDER_NAME = 60;
/** On the cover of a favourite: short, so it fits beside the grade. The "⋯" menu says it in words. */
export const FAVOURITE_MARK = "★";

const SHOWS = ["all", "stories", "favourites", "drafts", "shared", "trash"] as const;
export type Show = (typeof SHOWS)[number];

export const SHOW_LABEL: Record<Show, string> = {
  all: "All", stories: "Stories", favourites: "Favourites", drafts: "Drafts", shared: "Shared with me", trash: "Trash",
};

/** The filters above the list. Stories show only where the server has them switched on. */
export function showsFor(me: { stories?: boolean }): readonly Show[] {
  return me.stories ? SHOWS : SHOWS.filter((s) => s !== "stories");
}

/** Which quizzes the page shows. It is kept in the page's address, so Back and a saved link open the same list. */
export interface Shelf {
  show: Show;
  folderId: string | null;
}

export function shelfOf(params: { get(name: string): string | null }): Shelf {
  const show = SHOWS.find((s) => s === params.get("show")) ?? "all";
  return { show, folderId: show === "trash" ? null : params.get("folder") };
}

export function shelfAddress({ show, folderId }: Shelf): string {
  const query = new URLSearchParams();
  if (show !== "all") query.set("show", show);
  if (folderId && show !== "trash") query.set("folder", folderId);
  return query.size > 0 ? "/home?" + query.toString() : "/home";
}

/** One quiz on the page, with the teacher's own marks on it. */
export type ShelfQuiz = {
  id: string;
  title: string;
  grade: number;
  folderId: string | null;
  favourite: boolean;
} & ({ from: "mine" | "colleague"; quiz: QuizSummary } | { from: "library"; quiz: LibraryCard });

/** Every quiz the teacher can arrange: their own, the ones colleagues share, and the library's they saved. */
export function shelfQuizzes(mine: QuizSummary[], shared: QuizSummary[], arrangement: Arrangement): ShelfQuiz[] {
  const markOf = new Map(arrangement.saved.map((s) => [s.quizId ?? s.libraryQuizId, s]));
  const marksOn = (id: string) => ({ folderId: markOf.get(id)?.folderId ?? null, favourite: markOf.get(id)?.favourite ?? false });
  const fromSchool = (from: "mine" | "colleague") => (quiz: QuizSummary): ShelfQuiz =>
    ({ id: quiz.quizId, title: quiz.title, grade: quiz.grade, from, quiz, ...marksOn(quiz.quizId) });
  const myIds = new Set(mine.map((q) => q.quizId));
  return [
    ...mine.map(fromSchool("mine")),
    ...shared.filter((q) => !myIds.has(q.quizId)).map(fromSchool("colleague")),
    ...arrangement.library.map((quiz): ShelfQuiz =>
      ({ id: quiz.libraryQuizId, title: quiz.title, grade: quiz.grade, from: "library", quiz, ...marksOn(quiz.libraryQuizId) })),
  ];
}

/** "Shared with me" lists a colleague's folder in place of the quizzes in it; {@code searching} finds those one by one too. */
export function outsideFolders(quizzes: ShelfQuiz[], folders: SharedFolder[], searching: boolean): ShelfQuiz[] {
  if (searching || folders.length === 0) return quizzes;
  const inFolders = new Set(folders.flatMap((f) => f.quizIds));
  return quizzes.filter((q) => !inFolders.has(q.id));
}

export function isDraft(q: ShelfQuiz): boolean {
  return q.from === "mine" && !q.quiz.versionId;
}

export function isStory(q: ShelfQuiz): boolean {
  return q.from !== "library" && q.quiz.kind === "STORY";
}

/** "All" is the teacher's own quizzes; inside a folder it is everything in the folder. */
export function isOnShelf(q: ShelfQuiz, { show, folderId }: Shelf): boolean {
  if (folderId && q.folderId !== folderId) return false;
  switch (show) {
    case "all": return folderId !== null || q.from === "mine";
    case "stories": return isStory(q) && (folderId !== null || q.from === "mine");
    case "favourites": return q.favourite;
    case "drafts": return isDraft(q);
    case "shared": return q.from === "colleague";
    case "trash": return false;
  }
}

/** {@code withStandard}: the teacher's own quizzes that have the wanted standard; null when none is asked for. */
export function matches(q: ShelfQuiz, wanted: { words: string; grade: string; withStandard: Set<string> | null }): boolean {
  const words = wanted.words.trim().toLowerCase();
  return (!words || q.title.toLowerCase().includes(words))
    && (wanted.grade === "" || q.grade === Number(wanted.grade))
    && (!wanted.withStandard || wanted.withStandard.has(q.id));
}

export function countByFolder(quizzes: ShelfQuiz[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { folderId } of quizzes) if (folderId) counts.set(folderId, (counts.get(folderId) ?? 0) + 1);
  return counts;
}

export function chosenFrom(quizzes: ShelfQuiz[]): ChosenQuizzes {
  return {
    quizIds: quizzes.filter((q) => q.from !== "library").map((q) => q.id),
    libraryQuizIds: quizzes.filter((q) => q.from === "library").map((q) => q.id),
  };
}

/** The choice in groups small enough for one call each. */
export function inBatches({ quizIds, libraryQuizIds }: ChosenQuizzes): ChosenQuizzes[] {
  const batches: ChosenQuizzes[] = [];
  for (let i = 0; i < quizIds.length; i += MAX_AT_ONCE) batches.push({ quizIds: quizIds.slice(i, i + MAX_AT_ONCE), libraryQuizIds: [] });
  for (let i = 0; i < libraryQuizIds.length; i += MAX_AT_ONCE) {
    batches.push({ quizIds: [], libraryQuizIds: libraryQuizIds.slice(i, i + MAX_AT_ONCE) });
  }
  return batches;
}
