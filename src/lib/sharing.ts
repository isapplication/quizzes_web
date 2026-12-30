/** Who a teacher's quiz or folder is shared with (the Quiz API's QuizSharing and QuizFolders). */
export interface GroupChoice {
  groupId: string;
  name: string;
  members: number;
  shared: boolean;
}

/** The folder a quiz is in, when that folder is shared: it opens the quiz whatever the quiz's own setting says. */
export interface SharedFolderOfQuiz {
  folderId: string;
  name: string;
  allStaff: boolean;
  groupNames: string[];
}

export interface QuizSharing {
  allStaff: boolean;
  groups: GroupChoice[];
  folder: SharedFolderOfQuiz | null;
}

export interface FolderSharing {
  folderId: string;
  name: string;
  allStaff: boolean;
  groups: GroupChoice[];
  /** Titles of the owner's quizzes in the folder: sharing it opens these. */
  opened: string[];
  /** Titles of colleagues' quizzes in it: sharing it never opens these. */
  notOpened: string[];
}

export const quizSharingAddress = (quizId: string) => "/api/v1/content/quizzes/" + quizId + "/sharing";
export const folderSharingAddress = (folderId: string) => "/api/v1/content/folders/" + folderId + "/sharing";

export type ShareWith = "nobody" | "groups" | "everyone";

/** What the teacher picked in the window. The groups count only while {@code shareWith} is "groups". */
export interface Choice {
  shareWith: ShareWith;
  groupIds: string[];
}

export function choiceOf({ allStaff, groups }: { allStaff: boolean; groups: GroupChoice[] }): Choice {
  const groupIds = groups.filter((g) => g.shared).map((g) => g.groupId);
  return { shareWith: allStaff ? "everyone" : groupIds.length > 0 ? "groups" : "nobody", groupIds };
}

/** As the API takes it: everything not named is no longer shared. */
export function wantedOf({ shareWith, groupIds }: Choice): { allStaff: boolean; groupIds: string[] } {
  return { allStaff: shareWith === "everyone", groupIds: shareWith === "groups" ? groupIds : [] };
}

export function isSameChoice(a: Choice, b: Choice): boolean {
  const [one, other] = [wantedOf(a), wantedOf(b)];
  return one.allStaff === other.allStaff && one.groupIds.length === other.groupIds.length && one.groupIds.every((id) => other.groupIds.includes(id));
}

/** Who can't open it any more after the change: everyone but some groups, these groups, or all who could. Null: nobody loses it. */
export type Loss = { who: "all-but"; groups: string[] } | { who: "groups"; groups: string[] } | { who: "colleagues" };

/** {@code folder}: a shared folder the quiz is in goes on opening it, so whoever it is shared with loses nothing. */
export function lossOf(before: Choice, after: Choice, groups: GroupChoice[], folder: SharedFolderOfQuiz | null): Loss | null {
  if (folder?.allStaff || after.shareWith === "everyone") return null;
  const namesOf = (choice: Choice) => groups.filter((g) => wantedOf(choice).groupIds.includes(g.groupId)).map((g) => g.name);
  const still = [...new Set([...namesOf(after), ...(folder?.groupNames ?? [])])];
  if (before.shareWith === "everyone") return still.length > 0 ? { who: "all-but", groups: still } : { who: "colleagues" };
  const lost = namesOf(before).filter((name) => !still.includes(name));
  return lost.length > 0 ? { who: "groups", groups: lost } : null;
}

/** Someone can open it after the change who couldn't before. */
export function opensToMore(before: Choice, after: Choice): boolean {
  if (before.shareWith === "everyone") return false;
  return after.shareWith === "everyone" || wantedOf(after).groupIds.some((id) => !wantedOf(before).groupIds.includes(id));
}
