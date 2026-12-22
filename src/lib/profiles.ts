import type { Key } from "./i18n";

/** Student profiles (consent-gated-games-items-6-8-plan.md, item 8): the shapes the Quiz API returns, and the words. */
export interface Profile {
  name: string;
  character: number;
  /** The worn item's key; null for none. */
  item: string | null;
  earnedItems: { key: string; name: string }[];
  /** Days played in a row; 0 for none. */
  streak: number;
  /** A code of TAGLINES; null for none. */
  tagline: string | null;
}

export interface MyProfile {
  /** Sharing can be offered: the school has profiles on, the grade is in its window and consent is on file. */
  available: boolean;
  shared: boolean;
  tagline: string | null;
  taglines: string[];
  hiddenByStaff: boolean;
  taglineReset: boolean;
  preview: Profile;
}

export interface Classmate { userId: string; name: string; character: number }

export type ProfileState = "SCHOOL_OFF" | "GRADE" | "NO_CONSENT" | "HIDDEN" | "NOT_SHARED" | "VISIBLE";

export interface StaffView { state: ProfileState; hidden: boolean; hasTagline: boolean }

/** The taglines, by the API's code (StudentProfiles.TAGLINES). There is no free text: a code not listed here shows nothing. */
const WORDS: Record<string, Key> = {
  CURIOUS: "taglineCurious", PUZZLES: "taglinePuzzles", NEW_EVERY_DAY: "taglineNewEveryDay", TEAM: "taglineTeam",
  PRACTICE: "taglinePractice", MISTAKES: "taglineMistakes", NEXT_QUESTION: "taglineNextQuestion", BOOKS: "taglineBooks",
  SCIENCE: "taglineScience", NUMBERS: "taglineNumbers",
};

export const TAGLINES = Object.keys(WORDS);

export function taglineKey(code: string | null): Key | null {
  return code !== null && Object.hasOwn(WORDS, code) ? WORDS[code] : null;
}

/** For staff: whether the school sees the profile now, and if not, why. */
export const STATE_TEXT: Record<ProfileState, string> = {
  SCHOOL_OFF: "Other people at your school can't see this profile: student profiles are switched off for your school.",
  GRADE: "Other people at your school can't see this profile: student profiles are not switched on for this student's grade.",
  NO_CONSENT: "Other people at your school can't see this profile: nobody has said yes to student profiles for this student yet.",
  HIDDEN: "Other people at your school can't see this profile: a member of staff has hidden it. The student has been told.",
  NOT_SHARED: "Other people at your school can't see this profile: the student has not chosen to share it.",
  VISIBLE: "Anyone signed in at your school can see this profile.",
};
