import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAME_ROADMAP } from "@/lib/roadmap";

const page = (name: string) => readFileSync("src/app/(public)/" + name + "/page.tsx", "utf8");

/** The games page once kept its own "Coming soon", which went on promising power-ups, mini-games and levels long after they shipped. */
describe("what the public site says is still to come", () => {
  it("is one list, drawn by both pages", () => {
    for (const name of ["games", "roadmap"]) expect(page(name), name).toContain("GAME_ROADMAP");
    expect(page("games")).not.toContain("COMING_SOON");
  });

  it("promises nothing that is already built", () => {
    expect(GAME_ROADMAP.length).toBeGreaterThan(0);
    for (const i of GAME_ROADMAP) expect(i.title).not.toMatch(/power-?up|mini-?game|\bXP\b|level|class world|theme/i);
  });

  it("counts the Build Together goals a class can choose today", () => {
    expect(GAME_ROADMAP.find((i) => i.title === "More to build together")?.text).toMatch(/beyond the 1[0-9] a class/);
  });

  it("does not call the class world or levels unbuilt when comparing", () => {
    expect(page("compare")).not.toMatch(/Shared class world|no UI yet/);
  });
});
