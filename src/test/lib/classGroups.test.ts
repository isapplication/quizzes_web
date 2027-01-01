import { describe, expect, it } from "vitest";
import { byName, groupName, groupsLine, myGroups } from "@/lib/classGroups";
import { english } from "@/lib/say";

const maths = { code: "B1207", name: "Grade 8 Maths Batch 2", grade: 8 };
const english8 = { code: "B1311", name: "Grade 8 English Evening Batch", grade: 8 };

describe("groups by name", () => {
  it("lists my groups by name, and keeps a code nobody has named yet", () => {
    expect(myGroups({ classes: ["B1207", "B1311", "9Z"], classGroups: [maths, english8] }).map((g) => g.name))
      .toEqual(["9Z", "Grade 8 English Evening Batch", "Grade 8 Maths Batch 2"]);
    expect(myGroups({ classes: ["8B"] })).toEqual([{ code: "8B", name: "8B" }]);
  });

  it("puts Batch 2 before Batch 10", () => {
    expect(byName([{ code: "a", name: "Batch 10" }, { code: "b", name: "Batch 2" }]).map((g) => g.code)).toEqual(["b", "a"]);
  });

  it("adds the code only to groups that share a name", () => {
    expect(byName([maths, { code: "B9", name: maths.name }, english8]).map((g) => g.name))
      .toEqual(["Grade 8 English Evening Batch", "Grade 8 Maths Batch 2 (B9)", "Grade 8 Maths Batch 2 (B1207)"]);
  });

  it("names what a row is for", () => {
    expect(groupName({ classCode: "B1207", className: maths.name })).toBe(maths.name);
    expect(groupName({ classCode: "B1207" })).toBe("B1207");
    expect(groupName({ classCode: null, className: null })).toBe("");
  });

  it("names up to three groups at the top of a page, then counts them", () => {
    expect(groupsLine([maths, english8], english)).toBe("Batches: Grade 8 Maths Batch 2, Grade 8 English Evening Batch");
    expect(groupsLine([maths, english8, maths, english8], english)).toBe("4 batches");
  });
});
