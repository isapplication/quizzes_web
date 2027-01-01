import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAME_MODES } from "@/components/Stage";
import { FORMAT_WORDS, LEVELS } from "@/lib/aiFormats";
import { SOURCES } from "@/lib/aiStudio";
import { ASSIGNMENT_GAMES, GAME_WORDS } from "@/lib/arcade";
import { CONFIDENCE_PRESET } from "@/lib/confidencePreset";
import { CONSENT_CATEGORIES, gamesList } from "@/lib/consentGames";
import * as howTo from "@/lib/howToPlay";
import { TREKS } from "@/lib/globeTrek";
import { PRESENTATION_PRESET } from "@/lib/presentationPreset";
import { QTYPE_HELP } from "@/lib/questionHelp";
import { QTYPE_HINT, QTYPE_LABEL } from "@/lib/questionTypes";
import { english, sayIn } from "@/lib/say";
import { words as STUDENT } from "@/lib/words/fr";
import { FILLED } from "@/lib/words/staff/filled";
import { words as STAFF } from "@/lib/words/staff/fr";

const CODES = ["fr", "zh", "pt", "es", "ar"] as const;
const places = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const ours = { ...STUDENT, ...STAFF } as Record<string, string>;

/** Every string inside a table of ours, except its keys and the values that are codes. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") { if (/[a-z]/.test(value) && /^[^a-z]|\s/.test(value)) out.push(value); }
  else if (value && typeof value === "object") for (const v of Object.values(value)) strings(v, out);
  return out;
}

describe("the words only staff read", () => {
  it.each(CODES)("fills the same places in %s, and leaves nothing out", async (code) => {
    const { words } = await import("../../lib/words/staff/" + code + ".ts") as { words: Record<string, string> };
    expect(Object.keys(words)).toEqual(Object.keys(STAFF));
    for (const [en, text] of Object.entries(words)) {
      expect(places(text), en + " → " + text).toBe(places(en));
      expect(text.trim(), en).not.toBe("");
    }
  });

  it("repeats nothing students already have", () => {
    expect(Object.keys(STAFF).filter((en) => Object.hasOwn(STUDENT, en))).toEqual([]);
  });

  it.each(FILLED)("recognises “%s” once it is filled in", (phrase) => {
    expect(Object.hasOwn(ours, phrase)).toBe(true);
    const filled = phrase.replace(/\{(\w+)\}/g, (_, name: string) => (/^([nm]|a2?|active|count|done|rank|total|window|opened)$/.test(name) ? "7" : "Zzq"));
    const said = sayIn("zh").known(filled);
    expect(said).not.toBe(filled);
    expect(said).not.toMatch(/\{\w+\}/);
    expect(english.known(filled)).toBe(filled);
  });

  it("knows every way to play, question help, consent game and question type", () => {
    const { arcadeHowTo, arcadeScenes, CHOICE_HELP, CLASS_ESCAPE_HELP, CLASS_ESCAPE_HOW, classEscapeScenes, CUBE_LINES_HELP, CUBE_LINES_HOW, cubeLinesScenes, TOWER_TEAMS_HELP, TOWER_TEAMS_HOW, towerTeamsScenes, GLOBE_TREK_HELP, GLOBE_TREK_HOW, globeTrekScenes, demoScenes, FEATURE_HELP, HOW_TO_PLAY, MAP_TEAMS_HELP, MAP_TEAMS_HOW, mapTeamsScenes, PICTURE_REVEAL_HELP, PICTURE_REVEAL_HOW, pictureRevealScenes, WORD_PRACTICE_HELP, WORD_PRACTICE_HOW, COURSE_HELP, COURSE_HOW, STORY_HELP, STORY_HOW, QUIZ_THEME_HELP, QUIZ_THEME_HOW, TURN_AND_FIND_HELP, TURN_AND_FIND_HOW, SKILL_GAMES_HELP, SKILL_GAMES_HOW, REVISION_HELP, REVISION_HOW, PAPER_SHEETS_HELP, PAPER_SHEETS_HOW } = howTo;
    const tables = [HOW_TO_PLAY, QTYPE_HELP, QTYPE_HINT, QTYPE_LABEL, GAME_MODES, CONSENT_CATEGORIES, GAME_WORDS, FEATURE_HELP, CHOICE_HELP, SOURCES, FORMAT_WORDS, LEVELS,
      CONFIDENCE_PRESET, PRESENTATION_PRESET, PICTURE_REVEAL_HELP, PICTURE_REVEAL_HOW, pictureRevealScenes(),
      CLASS_ESCAPE_HELP, CLASS_ESCAPE_HOW, classEscapeScenes(), QUIZ_THEME_HELP, QUIZ_THEME_HOW, TURN_AND_FIND_HELP, TURN_AND_FIND_HOW, SKILL_GAMES_HELP, SKILL_GAMES_HOW, REVISION_HELP, REVISION_HOW, PAPER_SHEETS_HELP, PAPER_SHEETS_HOW,
      MAP_TEAMS_HELP, MAP_TEAMS_HOW, mapTeamsScenes(), CUBE_LINES_HELP, CUBE_LINES_HOW, cubeLinesScenes(), TOWER_TEAMS_HELP, TOWER_TEAMS_HOW, towerTeamsScenes(), GLOBE_TREK_HELP, GLOBE_TREK_HOW, globeTrekScenes(), TREKS.map(({ code: _, ...trek }) => trek), COURSE_HELP, COURSE_HOW, STORY_HELP, STORY_HOW, WORD_PRACTICE_HELP, WORD_PRACTICE_HOW,
      CONSENT_CATEGORIES.map(gamesList), GAME_MODES.map((m) => demoScenes(m.value)),
      ASSIGNMENT_GAMES.flatMap((g) => [arcadeHowTo(g, 3), arcadeScenes(g, 3)])];
    const zh = sayIn("zh");
    const names = /^(Monster Brawl|Laser Tag|Strike and Shield|Chest Quest|Code Breaker|Gem Rush|Fossil Hunt|Trust No One|Build Together)$/;
    const missing = [...new Set(strings(tables))].filter((text) => !names.test(text) && zh.known(text) === text);
    expect(missing).toEqual([]);
  });

  it("says why a skill game's level can't be played, also when the reason has two sentences", () => {
    for (const problem of ["no angle lands on the mat. Bring the mat closer, make the rock lower or change the speed", "the scale is not level: the left weighs 11 and the right 9",
      "these cups can't fill the jar to exactly 3/4. Change a cup, or allow more cups", "say what \"re\" means, in up to 40 characters", "choose a level"]) {
      for (const code of CODES) expect(sayIn(code).known("This level can't be played yet: " + problem + "."), code).not.toMatch(/level can't|angle lands|weighs|these cups|say what|choose a/);
    }
  });

  it("knows what the teacher and school admin pages say when something goes wrong", () => {
    const pages: string[] = [];
    const walk = (dir: string) => readdirSync(dir).forEach((f) => (statSync(dir + "/" + f).isDirectory() ? walk(dir + "/" + f) : f.endsWith(".tsx") && pages.push(dir + "/" + f)));
    for (const dir of ["src/app/teacher", "src/app/library", "src/app/home", "src/app/admin", "src/app/lti/pick", "src/components/live"]) walk(dir);
    const missing = pages.flatMap((page) => [...readFileSync(page, "utf8").matchAll(/"((?:IS )?Quiz (?:could not|cannot) [^"]+)"/g)].map((m) => m[1]))
      .filter((text) => !Object.hasOwn(ours, text));
    expect([...new Set(missing)]).toEqual([]);
  });

  it.each(["lib/hunt", "components/crew", "lib/take", "lib/combat", "lib/build", "lib/howSure", "lib/raceFinish", "lib/tileBoard", "lib/ownPace", "lib/pictureReveal", "lib/classEscape", "lib/mapTeams", "lib/cubeLines", "lib/towerTeams", "lib/globeTrek"])("knows every sentence %s puts on the classroom screen", (game) => {
    const zh = sayIn("zh");
    // The game's own test lists what it says. Left out: names, the test's own label, and what the server words itself.
    // Also left out: a sentence with fewer than six letters of its own ("{team} win!", "A tie: {teams}!"). say.tsx's
    // hasOwnWords keeps those out of shape matching on purpose, or any sentence would be taken for them; the gapped
    // form is translated in every language, only the filled-in form is not recognised.
    const notOurs = /^([A-Z]\w+ [A-Z]\w+$|Trust No One$|Show the podium$|The class has moved on|Already picked|You can't guess your own)|^Your .*: \d+ \w+$|Nothing lost\.$|^\w+ win!$|^A tie: .+!$/;
    const lines = [...readFileSync(`src/test/${game}.test.ts`, "utf8").matchAll(/^.*(?:toBe|toEqual|label:|value:).*$/gm)].map((m) => m[0]);
    const quoted = (line: string) => [...line.replace(/^.*?(?=\.to(?:Be|Equal)\()/, "").matchAll(/"([^"\\]*[a-z]{3,} [^"\\]*)"/g)].map((m) => m[1]);
    const said = lines.flatMap(quoted);
    expect(said.length).toBeGreaterThan(5);
    // A line that passes a language in asserts that language's rendering, so its words are already translated, not ours to look up.
    const inEnglish = lines.filter((line) => !/,\s*(?:fr|zh|pt|es|ar)\)/.test(line)).flatMap(quoted);
    expect([...new Set(inEnglish)].filter((text) => !notOurs.test(text) && zh.known(text) === text)).toEqual([]);
  });

  it("puts several of our sentences together, and leaves other people's words alone", () => {
    const zh = sayIn("zh");
    expect(zh.known("Write the answers. Label both ends.")).toBe(zh.known("Write the answers.") + " " + zh.known("Label both ends."));
    expect(zh.known("My own title. Write the answers.")).toBe("My own title. Write the answers.");
    expect(zh.known("8B · Multiple choice")).toBe("8B · " + zh.known("Multiple choice"));
    // A filled-in name never swallows the sentence after it.
    const both = zh.known("Crew 1: the Decoy was Cosmic Koala. No votes were cast this round.");
    expect(both).toContain("Cosmic Koala");
    expect(both).not.toMatch(/Decoy|votes/);
    // "{rank} of {total}" is for numbers, not for every sentence with "of" in it.
    expect(zh.known("2 of 5")).not.toBe("2 of 5");
    expect(zh.known("Check whether the model reads photos of notes.")).toBe("Check whether the model reads photos of notes.");
    expect(zh.known("Science quizzes")).toBe("Science quizzes");
    expect(zh.known(null)).toBeNull();
  });
});
