import { describe, expect, it } from "vitest";
import { loadWords, sayIn } from "@/lib/say";
import { type Choice, choiceOf, isSameChoice, lossOf, opensToMore, wantedOf } from "@/lib/sharing";

const math = { groupId: "m", name: "Math team", members: 5, shared: true };
const grade7 = { groupId: "g", name: "Grade 7", members: 3, shared: false };
const groups = [math, grade7];
const everyone: Choice = { shareWith: "everyone", groupIds: [] };
const nobody: Choice = { shareWith: "nobody", groupIds: [] };
const only = (...groupIds: string[]): Choice => ({ shareWith: "groups", groupIds });
const folder = (allStaff: boolean, ...groupNames: string[]) => ({ folderId: "f", name: "Fractions", allStaff, groupNames });

describe("the sharing window", () => {
  it("opens on what is set now, the widest first", () => {
    expect(choiceOf({ allStaff: true, groups })).toEqual({ shareWith: "everyone", groupIds: ["m"] });
    expect(choiceOf({ allStaff: false, groups })).toEqual(only("m"));
    expect(choiceOf({ allStaff: false, groups: [grade7] })).toEqual(nobody);
  });

  it("sends the ticked groups only while groups are chosen", () => {
    expect(wantedOf(only("m"))).toEqual({ allStaff: false, groupIds: ["m"] });
    expect(wantedOf({ shareWith: "nobody", groupIds: ["m"] })).toEqual({ allStaff: false, groupIds: [] });
    expect(wantedOf({ shareWith: "everyone", groupIds: ["m"] })).toEqual({ allStaff: true, groupIds: [] });
  });

  it("has nothing to save until the choice changes", () => {
    expect(isSameChoice(only("m", "g"), only("g", "m"))).toBe(true);
    expect(isSameChoice(only("m"), only("g"))).toBe(false);
    expect(isSameChoice({ shareWith: "nobody", groupIds: ["m"] }, nobody)).toBe(true);
  });

  it("says who loses it before that is saved", () => {
    expect(lossOf(everyone, only("m"), groups, null)).toEqual({ who: "all-but", groups: ["Math team"] });
    expect(lossOf(everyone, nobody, groups, null)).toEqual({ who: "colleagues" });
    expect(lossOf(only("m", "g"), only("m"), groups, null)).toEqual({ who: "groups", groups: ["Grade 7"] });
    expect(lossOf(only("m"), only("m", "g"), groups, null)).toBeNull();
    expect(lossOf(only("m"), everyone, groups, null)).toBeNull();
  });

  it("never says that someone loses it while a shared folder goes on opening it to them", () => {
    expect(lossOf(everyone, nobody, groups, folder(true))).toBeNull();
    expect(lossOf(only("m"), nobody, groups, folder(false, "Math team"))).toBeNull();
    expect(lossOf(everyone, nobody, groups, folder(false, "Grade 7"))).toEqual({ who: "all-but", groups: ["Grade 7"] });
  });

  it("knows when a folder opens to more people", () => {
    expect(opensToMore(nobody, only("m"))).toBe(true);
    expect(opensToMore(only("m"), only("g"))).toBe(true);
    expect(opensToMore(only("m", "g"), only("m"))).toBe(false);
    expect(opensToMore(everyone, only("m"))).toBe(false);
  });
});

/** The API words these with names in them (QuizFolders.requireMaySharePrivateQuizzes). */
describe("the server's question before a move that shares", () => {
  it("is asked in the teacher's language, with the names kept", async () => {
    await loadWords("fr", true);
    const say = sayIn("fr");
    expect(say.known("\"Unit 2\" is shared with all staff of your school. The quizzes you move into it open to them too."))
      .toBe("« Unit 2 » est partagé avec tout le personnel de votre école. Les quiz que vous y déplacez s'ouvrent à eux aussi.");
    expect(say.known("\"Unit 2\" is shared with Math team, Grade 7. The quizzes you move into it open to them too."))
      .toBe("« Unit 2 » est partagé avec Math team, Grade 7. Les quiz que vous y déplacez s'ouvrent à eux aussi.");
  });
});
