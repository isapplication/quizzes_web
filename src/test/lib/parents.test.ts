import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isParentPage, PARENT_STATES, PERIODS, practiceTime, progressAddress } from "@/lib/parents";
import { english, loadWords, sayIn } from "@/lib/say";

describe("a parent's page", () => {
  it("keeps a parent on their child's page and their own account", () => {
    expect(["/home", "/account", "/account/password"].every(isParentPage)).toBe(true);
    // Pages for staff and students show nothing to a parent, so the frame sends them home instead.
    expect(["/teacher/reports", "/admin/people", "/library", "/houses", "/play", "/homework", "/accounting", "/"].some(isParentPage)).toBe(false);
  });

  it("writes the time a child worked in words a parent reads at a glance", () => {
    expect(practiceTime(0, 0, english)).toBe("0 min");
    // Some work, but too little for a whole minute, must not read as no work.
    expect(practiceTime(0, 3, english)).toBe("under 1 min");
    expect(practiceTime(45, 30, english)).toBe("45 min");
    expect(practiceTime(120, 90, english)).toBe("2 h");
    expect(practiceTime(125, 90, english)).toBe("2 h 5 min");
  });

  it("asks for whole days, today included, and never for more than the API gives", () => {
    const today = new Date(2027, 0, 1);
    expect(progressAddress("c1", 30, today)).toBe("/api/v1/parent/children/c1/progress?from=2026-12-03&to=2027-01-01");
    expect(progressAddress("c1", 90, today)).toContain("from=2026-10-04");
    expect(Math.max(...PERIODS.map((p) => p.days))).toBeLessThanOrEqual(366);
  });

  it("names every state of a link, so colour is never the only sign", () => {
    for (const state of Object.values(PARENT_STATES)) expect(english(state.words)).toMatch(/\w+/);
    expect(new Set(Object.values(PARENT_STATES).map((s) => s.words)).size).toBe(5);
  });

  it("says the API's answers to the admin and the parent in their own language", async () => {
    await loadWords("fr", true);
    const fr = sayIn("fr");
    for (const text of ["Huda Parent is invited. They see nothing until they accept the invitation.",
      "Huda Parent already has a parent account here, so this student was added to what they see.",
      "This child isn't linked to your account now. Ask the school if you think that's a mistake."]) {
      expect(fr.known(text)).not.toBe(text);
    }
    expect(fr.known("Huda Parent is invited. They see nothing until they accept the invitation.")).toContain("Huda Parent");
  });

  it("offers a parent none of the pages the API refuses them", () => {
    // From the plain top bar down: the sidebar and its phone bar above it are for staff.
    const file = readFileSync("src/components/AppFrame.tsx", "utf8");
    const lines = file.slice(file.indexOf("function PlainTopBar")).split("\n");
    const links = lines.flatMap((line, i) => (/href="\/(play|workspaces|communication)"/.test(line) && !line.includes("Emails are switched off") ? [lines[i - 1] + line] : []));
    expect(links).toHaveLength(4);
    for (const link of links) expect(link).toContain('me.role !== "PARENT"');
  });
});
