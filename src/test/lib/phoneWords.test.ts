import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TREKS } from "@/lib/globeTrek";
import { sayIn } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import { words as STUDENT } from "@/lib/words/fr";
import { words as STAFF } from "@/lib/words/staff/fr";

/*
 * A phone never downloads the staff's words (say.tsx), so a sentence a student reads must be in words/ and not in
 * words/staff/, or it stays in English whatever language they chose. The Own-pace files hold class-screen and phone
 * parts side by side: these are the phone's.
 */
const PHONE: Record<string, string[] | null> = {
  "components/PlayerGame.tsx": null,
  "components/live/OwnPace.tsx": ["OwnRoundBar", "OwnResultCard", "OwnWait"],
  "components/live/PictureReveal.tsx": ["Under", "PaintedPicture", "Corner", "PictureVotePhone", "PaintPanel", "PicturePhoneBar", "PictureAward"],
  "components/live/ClassEscape.tsx": ["EscapeRoute", "EscapeStep", "EscapePush", "EscapeStop", "EscapeBeatBar", "EscapeThrough", "EscapeFinal"],
  "components/live/MapTeams.tsx": ["MapPicture", "Mark", "Garden", "MapPhoneBar", "MapFinal"],
  "components/live/Stage3D.tsx": null,
  "components/live/GlobeTrekPhone.tsx": null,
  "components/live/CubeLines.tsx": ["FlatCube", "Pegs", "DropPanel", "CubePhoneBar", "CubeFinal"],
  "components/live/Solid.tsx": null,
  "components/live/PiecePhoneBar.tsx": null,
  "components/live/TowerTeams.tsx": ["FlatTowers", "Places", "KindChoice", "PlacePanel", "TowerPhoneBar", "TowerFinal"],
  "components/SoloPuzzle.tsx": null,
  "components/words/WordPractice.tsx": null,
  "components/words/WordSound.tsx": null,
  "components/words/MyWordLists.tsx": null,
  "app/words/page.tsx": null,
  "lib/wordPractice.ts": null,
  "lib/ownPace.ts": ["reachedText", "resultLine"],
  "lib/pictureReveal.ts": ["pieceLabel", "paintedText", "tookPart", "awardText", "awardFigures", "paintNoteText", "costText", "earnText", "needsText", "needsLabel", "gainedText", "piecesText", "outcomeText"],
  "lib/classEscape.ts": ["answerWords", "oasisText", "stepText", "beatOutcome", "mineText", "outcomeText", "myAwardText", "myPartLines"],
  "lib/globeTrek.ts": ["trekStepText", "stopText", "stopOutcome", "trekOutcome", "myTrekLines"],
  "lib/mapTeams.ts": ["cellLabel", "heldLabel", "gainedText", "nowHas", "plantText", "gardenText", "closedText", "nudgeText", "myTeamText", "myPartLines"],
  "lib/cubeLines.ts": ["cubeText", "newCubeText", "pegLabel", "whatNowText", "droppedText", "broughtText", "cubeClosedText", "myTeamText", "myPartLines"],
  "lib/solids.ts": ["solidTitle", "whereText", "solidWords", "pieceWord", "drawingWords"],
  "lib/towerTeams.ts": ["KIND_NAMES", "kindName", "towerText", "foldText", "matchText", "placeLabel", "towerNowText", "placedText", "blocksBroughtText", "towerClosedText", "myTowerText", "myBlocksLines"],
  "lib/soloPuzzle.ts": ["cubeAlone", "towerAlone", "doneText", "goalText", "reachedText"],
  "lib/arcade.ts": ["puzzleStartText"],
  "components/skill/SkillRound.tsx": null,
  "components/skill/SkillMarks.tsx": null,
  "components/skill/parts.tsx": null,
  "components/skill/games/CubePath.tsx": null,
  "components/skill/games/BalanceScale.tsx": null,
  "components/skill/games/FractionPour.tsx": null,
  "components/skill/games/AngleLaunch.tsx": null,
  "components/skill/games/ShapeCode.tsx": null,
  "components/skill/games/AtomBuilder.tsx": null,
  "components/skill/games/LogicLamp.tsx": null,
  "components/skill/games/LineHunter.tsx": null,
  "components/skill/games/CountCubes.tsx": null,
  "components/skill/games/TimeOrder.tsx": null,
  "components/skill/games/WordBuilder.tsx": null,
  "components/skill/games/ColourLab.tsx": null,
  "lib/skillGames/solution.ts": null,
};
/** Codes in PlayerGame that happen to be spelled like a staff word. */
const CODES = ["vote", "votes", "player"];

function part(file: string, name: string): string {
  const found = new RegExp("^(?:export )?(?:function|const) " + name + "\\b[\\s\\S]*?(?=^(?:export |function |const |/\\*\\*|// ---)|(?![\\s\\S]))", "m").exec(file);
  expect(found, name + " is not in this file any more: name the function that took its place").not.toBeNull();
  return found![0];
}

describe("what a student's phone says", () => {
  it.each(Object.keys(PHONE))("%s says nothing that only the staff's words translate", (path) => {
    const file = readFileSync("src/" + path, "utf8");
    const code = (PHONE[path]?.map((name) => part(file, name)).join("\n") ?? file).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, "");
    const said = [...code.matchAll(/say(?:\.parts)?\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).filter((text) => /[A-Za-z]{2}/.test(text));
    const staffOnly = [...code.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).filter((text) => Object.hasOwn(STAFF, text) && !CODES.includes(text));
    expect([...new Set([...said.filter((text) => !Object.hasOwn(STUDENT, text)), ...staffOnly])]).toEqual([]);
  });

  it("knows the name and the steps of every skill game", () => {
    const said = Object.values(SKILL_GAMES).flatMap((game) => [game.title, game.practises, ...game.steps]);
    expect(said.filter((text) => !Object.hasOwn(STUDENT, text))).toEqual([]);
  });

  it("knows every place a Globe Trek goes to", () => {
    expect(TREKS.flatMap((trek) => [trek.start, ...trek.stops]).map((place) => place.name).filter((name) => !Object.hasOwn(STUDENT, name))).toEqual([]);
  });

  it("knows what the server says about a work it can't check", () => {
    for (const text of ["You can use up to 6 cards.", "You can pour up to 3 cups.", "Fill the row with 4 shapes, then try the code.", "That was the last try for this round. Finish it to go on."]) {
      expect(sayIn("fr").known(text)).not.toBe(text);
    }
  });

  it("knows what the game server refuses in an Own-pace round, in every language", () => {
    for (const locale of ["fr", "zh", "pt", "es", "ar"] as const) {
      for (const text of ["Your time for this question is up. Look at the class screen: the result comes next.",
        "There is no vote open right now.", "That picture is not in the vote. Pick one of the 3 pictures on your screen.",
        "You have already voted. Everyone has one vote.", "There is no question to answer right now.", "That question has moved on.",
        "The whole class is answering one question together. Look up at the class screen: your own question is waiting and comes back straight after.",
        "That answer is not one of the options. Choose one of the answers on your phone.", "That answer is not one of the options.",
        "That answer doesn't fit this question. Try again.", "That is not the question on the class screen. Answer the one your phone shows now."]) {
        expect(sayIn(locale).known(text), locale + ": " + text).not.toMatch(/[a-z]{3,} (?:the|is|not|have) |\{\w+\}/);
        expect(sayIn(locale).known(text)).not.toBe(text);
      }
    }
  });
});
