import { describe, expect, it } from "vitest";
import type { QuizSummary } from "@/lib/content";
import type { LibraryCard } from "@/lib/library";
import { type Arrangement, chosenFrom, countByFolder, inBatches, inReadingOrder, isOnShelf, isShared, matches, outsideFolders, type SavedQuiz, shelfAddress, shelfOf, shelfQuizzes, sharedPlace, type Show, showsFor } from "@/lib/quizFolders";

const quiz = (quizId: string, more: Partial<QuizSummary> = {}) => ({ quizId, title: "Quiz " + quizId, grade: 5, versionId: "v", ...more }) as QuizSummary;
const mark = (more: Partial<SavedQuiz>): SavedQuiz => ({ quizId: null, libraryQuizId: null, folderId: null, favourite: false, ...more });
const arrangement: Arrangement = {
  folders: [{ folderId: "f1", name: "Fractions" }],
  saved: [
    mark({ quizId: "a", folderId: "f1", favourite: true }), mark({ quizId: "c", folderId: "f1" }),
    mark({ libraryQuizId: "l", folderId: "f1", favourite: true }), mark({ quizId: "no-longer-shared", folderId: "f1", favourite: true }),
  ],
  library: [{ libraryQuizId: "l", title: "From the library", grade: 0 } as LibraryCard],
};
const quizzes = shelfQuizzes([quiz("a"), quiz("b", { versionId: null })], [quiz("c"), quiz("a")], arrangement);
const shelf = (show: Show, folderId: string | null = null) => quizzes.filter((q) => isOnShelf(q, { show, folderId })).map((q) => q.id);

describe("a teacher's folders and favourites", () => {
  it("shows the teacher's own quizzes under All, and everything of a folder inside it", () => {
    expect(shelf("all")).toEqual(["a", "b"]);
    expect(shelf("all", "f1")).toEqual(["a", "c", "l"]);
    expect(shelf("favourites")).toEqual(["a", "l"]);
    expect(shelf("drafts")).toEqual(["b"]);
    expect(shelf("shared")).toEqual(["c"]);
    expect(shelf("shared", "f1")).toEqual(["c"]);
    expect(shelf("drafts", "f1")).toEqual([]);
  });

  it("shows a teacher's own stories, and every story of a folder inside it", () => {
    const list = shelfQuizzes([quiz("a", { kind: "STORY" }), quiz("b", { kind: "QUIZ" })], [quiz("c", { kind: "STORY" })], arrangement);
    const stories = (folderId: string | null) => list.filter((q) => isOnShelf(q, { show: "stories", folderId })).map((q) => q.id);
    expect(stories(null)).toEqual(["a"]);
    expect(stories("f1")).toEqual(["a", "c"]);
    expect(showsFor({ stories: true })).toContain("stories");
    expect(showsFor({})).not.toContain("stories");
  });

  it("lists a colleague's folder in place of its quizzes, until the teacher searches", () => {
    const folder = { folderId: "f9", name: "Sara's", ownerName: "Sara", quizIds: ["c"] };
    const ids = (searching: boolean) => outsideFolders(quizzes, [folder], searching).map((q) => q.id);
    expect(ids(false)).toEqual(["a", "b", "l"]);
    expect(ids(true)).toEqual(["a", "b", "c", "l"]);
  });

  it("knows a shared folder, also from a server that says nothing about sharing", () => {
    expect(isShared({ folderId: "f", name: "F" })).toBe(false);
    expect(isShared({ folderId: "f", name: "F", allStaff: false, groupNames: [] })).toBe(false);
    expect(isShared({ folderId: "f", name: "F", allStaff: false, groupNames: ["Math team"] })).toBe(true);
    expect(isShared({ folderId: "f", name: "F", allStaff: true, groupNames: [] })).toBe(true);
  });

  it("counts only quizzes the teacher can still see", () => {
    expect(countByFolder(quizzes)).toEqual(new Map([["f1", 3]]));
  });

  it("finds by words, by grade (kindergarten too) and by standard", () => {
    const found = (wanted: Partial<Parameters<typeof matches>[1]>) =>
      quizzes.filter((q) => matches(q, { words: "", grade: "", withStandard: null, ...wanted })).map((q) => q.id);
    expect(found({ words: " LIBRARY " })).toEqual(["l"]);
    expect(found({ grade: "0" })).toEqual(["l"]);
    expect(found({ withStandard: new Set(["b"]) })).toEqual(["b"]);
  });

  it("knows where picked quizzes are only when they are all in one place", () => {
    const at = (...ids: string[]) => sharedPlace(quizzes.filter((q) => ids.includes(q.id)));
    expect(at("a", "c")).toBe("f1");
    expect(at("b")).toBeNull();
    expect(at("a", "b")).toBeUndefined();
  });

  it("sorts folders the way a person would", () => {
    const folders = ["Unit 10", "algebra", "Unit 2"].map((name) => ({ folderId: name, name }));
    expect(inReadingOrder({ ...arrangement, folders }).folders.map((f) => f.name)).toEqual(["algebra", "Unit 2", "Unit 10"]);
  });

  it("keeps the list in the page's address", () => {
    const of = (address: string) => shelfOf(new URL("https://quiz.test" + address).searchParams);
    for (const s of [{ show: "all", folderId: null }, { show: "drafts", folderId: "f1" }, { show: "trash", folderId: null }] as const) {
      expect(of(shelfAddress(s))).toEqual(s);
    }
    expect(of("/home?show=nonsense")).toEqual({ show: "all", folderId: null });
    expect(of("/home?show=trash&folder=f1")).toEqual({ show: "trash", folderId: null });
    expect(shelfAddress({ show: "trash", folderId: "f1" })).toBe("/home?show=trash");
  });

  it("sends a large choice in calls of at most 100", () => {
    const many = Array.from({ length: 150 }, (_, i) => "q" + i);
    const batches = inBatches({ quizIds: many, libraryQuizIds: ["l"] });
    expect(batches.map((b) => [b.quizIds.length, b.libraryQuizIds.length])).toEqual([[100, 0], [50, 0], [0, 1]]);
    expect(batches.flatMap((b) => b.quizIds)).toEqual(many);
    expect(chosenFrom(quizzes)).toEqual({ quizIds: ["a", "b", "c"], libraryQuizIds: ["l"] });
  });
});
