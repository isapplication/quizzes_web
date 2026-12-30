import { describe, expect, it } from "vitest";
import { groupAddress, isOnlyManager, shownGroup, type StaffGroup } from "@/lib/staffGroups";

const group = (groupId: string): StaffGroup => ({ groupId, name: groupId, members: 1, member: true, canManage: true });

describe("which staff group the page shows", () => {
  const groups = [group("math"), group("grade-7")];

  it("shows the one in the address, else the first", () => {
    expect(shownGroup(groups, "grade-7")?.groupId).toBe("grade-7");
    expect(shownGroup(groups, null)?.groupId).toBe("math");
    expect(shownGroup([], null)).toBeNull();
  });

  it("shows no other group in place of one that is gone", () => {
    expect(shownGroup(groups, "deleted")).toBeNull();
  });

  it("keeps the chosen group in the address", () => {
    expect(groupAddress("grade-7")).toBe("/teacher/groups?group=grade-7");
    expect(groupAddress(null)).toBe("/teacher/groups");
  });
});

describe("a group's last manager", () => {
  const member = (userId: string, manager: boolean) => ({ userId, name: userId, grades: [], manager });

  it("is held back only while nobody else manages the group", () => {
    expect(isOnlyManager([member("sara", true), member("omar", false)], "sara")).toBe(true);
    expect(isOnlyManager([member("sara", true), member("omar", true)], "sara")).toBe(false);
    expect(isOnlyManager([member("sara", true), member("omar", false)], "omar")).toBe(false);
  });
});
