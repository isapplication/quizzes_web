/**
 * A class as people read it: by its group's name, such as "Grade 8 Maths Batch 2". The code ("B1207") is for addresses
 * and requests only.
 */
import type { Say } from "./say";

export interface ClassGroup {
  code: string;
  name: string;
  grade?: number | null;
}

/** More names than this would fill the top of a page, so they are counted instead. */
const MOST_NAMED = 3;

/** By name, for a list to choose from. Groups with the same name also show their code, to tell them apart. */
export function byName(groups: ClassGroup[]): ClassGroup[] {
  const shared = (name: string) => groups.filter((g) => g.name === name).length > 1;
  return groups.map((g) => (shared(g.name) ? { ...g, name: g.name + " (" + g.code + ")" } : g))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** The groups this person is in. An older server, or a sign-in before the first roster, knows only their codes. */
export function myGroups(me: { classes: string[]; classGroups?: ClassGroup[] }): ClassGroup[] {
  return byName(me.classes.map((code) => me.classGroups?.find((g) => g.code === code) ?? { code, name: code }));
}

/** The name of the group an assignment, a game or a result is for; empty when it is for none. */
export function groupName(of: { classCode: string | null; className?: string | null }): string {
  return of.className ?? of.classCode ?? "";
}

/** "Groups: Grade 8 A, Grade 8 B" for the top of a page, or how many there are. */
export function groupsLine(groups: ClassGroup[], say: Say): string {
  return groups.length > MOST_NAMED ? say("{n} batches", { n: groups.length })
    : say("Batches: {batches}", { batches: groups.map((g) => g.name).join(", ") });
}
