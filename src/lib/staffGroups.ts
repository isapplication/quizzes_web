/** Groups of a school's staff, to share quizzes with (quiz-docs/docs/collections-and-staff-groups-plan.md). */
export const STAFF_GROUPS = "/api/v1/staff-groups";
export const MAX_GROUP_NAME = 60;
/** The API searches from this many letters on. */
export const MIN_SEARCH_LETTERS = 2;

export interface StaffGroup {
  groupId: string;
  name: string;
  members: number;
  /** The reader is in it; false only for a school admin, who sees every group. */
  member: boolean;
  /** They manage it, or are a school admin. */
  canManage: boolean;
}

export interface GroupMember {
  userId: string;
  name: string;
  /** The grades they said they teach, 0 for Kindergarten; often empty. */
  grades: number[];
  manager: boolean;
}

export interface GroupPage {
  group: StaffGroup;
  members: GroupMember[];
  /** What its members share with it, by name. */
  folders: { folderId: string; name: string; ownerName: string }[];
  quizzes: { quizId: string; title: string; ownerName: string }[];
}

export interface Colleague {
  userId: string;
  name: string;
  grades: number[];
}

/** Which group the page shows is kept in its address, so Back and a saved link open the same one. */
export function groupAddress(groupId: string | null): string {
  return groupId ? "/teacher/groups?group=" + encodeURIComponent(groupId) : "/teacher/groups";
}

/** The group the page shows: the one in its address, else the first. Null when there is none, or the address names one that is gone. */
export function shownGroup(groups: StaffGroup[], asked: string | null): StaffGroup | null {
  return asked ? groups.find((g) => g.groupId === asked) ?? null : groups[0] ?? null;
}

/** A group's last manager can neither leave nor step down. */
export function isOnlyManager(members: GroupMember[], userId: string): boolean {
  const managers = members.filter((m) => m.manager);
  return managers.length === 1 && managers[0].userId === userId;
}
