/*
 * Building a new game mode or quiz type? Its "how to play" belongs in the same piece of work, unasked:
 *   1. a note in HOW_TO_PLAY below (the Record's type makes a missing one a compile error), and
 *   2. its own moments in SCENE_CHANGES, so the picture demo shows that game and not a Classic one
 *      (howToPlay.test.ts fails when a mode changes nothing).
 * The new way of playing must also run in the teacher's self-test at /teacher/host/<pin>/test, so it can be
 * tried before a class sees it, and show up on "Every way to play" (/teacher/how-to-play).
 */
// A relative import: the unit tests run without the "@/" alias, and this one is needed at run time.
import { isPuzzle, type PuzzleGame, wordsOf, type Game } from "./arcade";
import type { ModeChoice } from "@/lib/confidencePreset";

/**
 * How to play each game, in a few lines a teacher can read once and then run the game: what the teacher does, in
 * order; what students do; and one tip. A mode's card says what it is for (GAME_MODES); this says how it goes.
 * Every choice a teacher can make has a note: the type below makes a new mode without one a compile error.
 */
export interface HowTo {
  /** The teacher's steps, in order. */
  teacher: string[];
  /** What students do and how they score. */
  students: string;
  tip: string;
}

const JOIN = "Press Host live game and put the join screen on the classroom screen. Students enter the Game PIN or scan the code.";

export const HOW_TO_PLAY: Record<ModeChoice, HowTo> = {
  CLASSIC: {
    teacher: [
      JOIN,
      "Press Start game when everyone is in. Each question runs on a timer.",
      "After each question the right answer and the leaderboard show. Move on when the class is ready.",
      "The game ends with a podium of the top players.",
    ],
    students: "Each student answers on their own device. A right answer scores, a faster one scores more, and a run of right answers adds a streak bonus.",
    tip: "Use it for ground the class has already covered. For new material choose Accuracy, where speed doesn't count.",
  },
  CONFIDENCE: {
    teacher: [
      JOIN,
      "Press Start game. It plays like Classic, on a timer.",
      "After each answer, players may bet extra points on it before the right answer shows.",
      "Talk about the bets as well as the answers: who was sure and wrong?",
    ],
    students: "Students answer, then choose whether to back their answer. A bet is won when the answer is right and lost when it is wrong.",
    tip: "Tell the class before you start that a wrong bet costs points, so a bet means \"I am sure\".",
  },
  TEAM: {
    teacher: [
      "Choose how many teams, and whether each player has a device or each team shares one.",
      JOIN + " Players are put into even teams as they join.",
      "Press Start game. Give teams a moment to talk before they answer.",
      "After each question the team scores show; the game ends with the winning team.",
    ],
    students: "Students answer on their own device, or the team answers on its shared one. A team's score is the average of its members', so every answer counts.",
    tip: "Seat each team together before you start, and set some team talk time so they argue the method first.",
  },
  RELAY: {
    teacher: [
      "Choose how many teams. Every player needs their own device.",
      JOIN + " Players are put into teams as they join.",
      "Press Start game. Each player sees only some of a question's answers.",
      "The first answer a team presses is the team's answer, so they must agree before anyone presses.",
    ],
    students: "Each student reads out the answers on their own screen. The team decides together, one of them presses, and every member scores it.",
    tip: "Seat teams close together: they can only find the right answer by saying their options out loud.",
  },
  ACCURACY: {
    teacher: [
      JOIN,
      "Press Start game. There is no timer.",
      "Watch how many have answered, and press Close question when the class is ready.",
      "The right answer and the scores show; move on at your own pace.",
    ],
    students: "Students take the time they need. Every fully right answer earns the same points, and a partly right one earns its share.",
    tip: "Use it for new or hard material, and for students the clock rattles.",
  },
  LECTURE: {
    teacher: [
      JOIN,
      "Press Start game in the middle of your lesson, when you want to check the class followed.",
      "There is no timer: press Close question when most have answered.",
      "Read the spread of answers, then move on or teach it again.",
    ],
    students: "Students answer on their own device. Nothing is at stake: no points, no leaderboard and no podium.",
    tip: "Answers are still kept for your report, so you can see later who needs help.",
  },
  UNPLUGGED: {
    teacher: [
      "Press Host live game. No student needs a device.",
      "Read each question out and let the class talk it over.",
      "Tap the class's answer on this screen yourself.",
      "The right answer shows and the class scores together; move on when you are ready.",
    ],
    students: "Students talk, argue and agree on one answer as a class. They play as one team called \"the class\".",
    tip: "Ask for a show of hands before you tap, so the quiet ones have a say.",
  },
  TILE_BOARD: {
    teacher: [
      "Choose how many teams and how many tiles, then press Host live game. No student needs a device.",
      "The first team calls out a number. Tap that tile and its question opens.",
      "Let the team talk it over, then tap its answer. There is no timer.",
      "The right answer shows and the next team chooses. Tap a played tile to undo it.",
    ],
    students: "Teams take turns to choose a tile and agree on one answer. A team's first tile is worth 100 points, its second 200, and so on, "
      + "so the last turns can change everything.",
    tip: "Ask the other teams to settle on their own answer too: if you turn stealing on, the next team gets a try after a miss.",
  },
  HOW_SURE: {
    teacher: [
      "Choose how many teams, how long each team talks, and how tall the mountain is.",
      JOIN,
      "Each team talks, votes on one answer and says how sure it is: Maybe, Yes or Totally. Press Lock now when the teams are ready, or wait for the clock.",
      "The answer shows and every team moves up or down the mountain. Keep playing, or end the game when a team reaches the summit.",
    ],
    students: "Teams talk it over and vote for one answer, then say how sure they are. Maybe wins 1 step and loses nothing. Yes wins 2 and loses 1. "
      + "Totally wins 3 and loses 3. The best call is the one that matches how likely the team is to be right.",
    tip: "Ask a team that said Totally and was wrong what made them so sure: that is the best moment to teach again.",
  },
  OWN_PACE: {
    teacher: [
      "Choose how long the round lasts: 2, 3, 5 or 10 minutes. Add at least four questions with a right answer.",
      JOIN,
      "Press Start. After a 3-2-1 every student goes through the questions at their own speed. Your screen shows the clock and one box for each student, never a name.",
      "A question missed or passed comes back after three others, for half the points. When the time is up, students finish the question they are on. Press End now to finish early.",
    ],
    students: "Answer the questions at your own speed. A right answer scores in full, and a miss comes back after a few others for half the points, up to three looks. "
      + "You can pass a question for now. Careful answers beat fast guesses.",
    tip: "Use it for revision: the report shows which questions came back most, so you know what to teach again.",
  },
  BUILD: {
    teacher: [
      "Choose how many teams and a class goal to build towards.",
      JOIN + " One device per team is enough.",
      "Press Start game. There is no timer: press Close question when the teams are ready.",
      "Watch the skyline grow after every question until the class reaches its goal.",
    ],
    students: "Teams earn blocks for right answers and build one skyline together. Wrong answers never take blocks away, and every team ends with a badge.",
    tip: "Nobody is ranked, so talk about the goal, not about who is ahead.",
  },
  EXPLORE: {
    teacher: [
      "Choose a map: Lab, Museum, Cave or School.",
      JOIN,
      "Press Start game. Players walk their avatar around the map.",
      "When someone walks into a locked door, the whole class gets a question. A right class answer opens the door.",
    ],
    students: "Students move their avatar through the map and answer the question at each locked door. The first player to reach the exit ends the game.",
    tip: "There is no timer, so let the class enjoy exploring between questions.",
  },
  MONSTER_BRAWL: {
    teacher: [
      "Choose a monster and how much energy it has. Your school must have Combat games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join.",
      "Press Start game. Each question runs on a timer, as in a Classic game.",
      "Watch the monster's energy drop after every question until the class beats it.",
    ],
    students: "The whole class works on one monster the game made up. Right answers take its energy down and score points as usual. "
      + "Nobody plays against a classmate, and a wrong answer never gives the monster energy back.",
    tip: "A student with no consent still plays every question and scores the same: their own device shows the ordinary quiz, and the class is never told whose.",
  },
  LASER_TAG: {
    teacher: [
      "Choose how many teams. Your school must have Combat games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join, each on their own device.",
      "Press Start game. Each question runs on a timer and lights targets for the teams that got it right.",
      "Watch the boards fill after every question, then end on the targets and the places.",
    ],
    students: "Each team lights targets on its own board with right answers. Nobody is tagged and nobody is out, "
      + "so no student is ever shown to the class as the one who missed.",
    tip: "Targets already lit stay lit, so a team that has a bad round never loses ground.",
  },
  CHEST_QUEST: {
    teacher: [
      "Choose Chest Quest. Your school must have Collect-and-take games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join.",
      "Press Start game. Each question runs on a timer, as in a Classic game.",
      "After each question, students who were right open a chest. Your screen counts the picks and shows the class's gold.",
    ],
    students: "A right answer opens one of three chests: gold, a double, or a take. A take collects a little from the whole class at once, "
      + "so no student is ever picked out, and nobody is told who took or who gave.",
    tip: "Give the class a few seconds after each question to open their chests. One left unopened opens itself, so nobody loses out.",
  },
  CODE_BREAKER: {
    teacher: [
      "Choose Code Breaker. Your school must have Collect-and-take games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join.",
      "Press Start game. Each question runs on a timer, as in a Classic game.",
      "After each question, students who were right guess the code. Your screen counts the guesses and shows the class's credits.",
    ],
    students: "A right answer earns credits and one guess at a three-button code. The right code is a take, shared out across the whole class. "
      + "A wrong guess costs nothing.",
    tip: "The guess is luck and the credits are not: a student who keeps answering right always ends up ahead.",
  },
  GEM_RUSH: {
    teacher: [
      "Choose Gem Rush. Your school must have Collect-and-take games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join.",
      "Press Start game. Each question runs on a timer, as in a Classic game.",
      "After each question, students who were right choose: collect, shield or take. Your screen counts the choices and shows the class's gems.",
    ],
    students: "A right answer is a choice: collect gems, put up a shield so the next take passes you by, or take a little from the whole class. "
      + "No student is ever named as giving or taking.",
    tip: "Talk about the choice afterwards: when was a shield worth more than the gems?",
  },
  STRIKE_SHIELD: {
    teacher: [
      "Choose Strike and Shield and how many teams. Your school must have Combat games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join, each on their own device.",
      "Press Start game. Each question runs on a timer. After it, every student who was right picks: strike, or shield their own wall.",
      "The walls move once, when every pick of the question is in, so no wall moves with one student's tap. A wall that falls goes straight back up, full.",
    ],
    students: "Every team starts behind a wall of 10 blocks. A right answer earns one pick: Strike takes a block off every other team's "
      + "wall at once, or Shield puts a shield on your own. Nobody chooses a target, and no strike touches anybody's score.",
    tip: "Ask a team to say, before the picks, whether they are striking or holding the wall: the choice is the lesson, and it is a team's "
      + "to make, not one student's.",
  },
  FOSSIL_HUNT: {
    teacher: [
      "Choose Fossil Hunt. Your school must have Deduction games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join.",
      "Press Start game. Each question runs on a timer. After it, your screen shows the dig site: every dinosaur name, its digs and its pile.",
      "A round is about three questions. At its end press Reveal the Trickster: the screen names the dinosaur, then shows the leaderboard.",
    ],
    students: "Each round the game gives every student a dinosaur name and deals one or a few a Trickster card. A right answer is a dig "
      + "for fossils, or a secret guess at which dinosaur holds the card. A guess names a dinosaur, never a classmate.",
    tip: "The clue is in the numbers: an ordinary dig is never more than 30 fossils, so ask the class which pile looks too big for its digs.",
  },
  TRUST_NO_ONE: {
    teacher: [
      "Choose Trust No One. Your school must have Deduction games on, and each student must have said yes.",
      JOIN + " Only signed-in students can join, and the right answer is always shown after each question.",
      "Press Start game. Each round the game puts students in crews of 4 to 6 under aliases. Your screen lists each crew's aliases, never students.",
      "A round is about three questions. At its end every student votes on an alias. Press Reveal the Decoy, or wait: the screen names each crew's Decoy alias and how many votes found it.",
    ],
    students: "Each round the game gives every student an alias and a small crew, and deals one student in each crew the Decoy card. After "
      + "answering, share a hint with your crew: it is only a suggestion. At the end of the round vote on an alias, or skip. "
      + "A vote names an alias, never a classmate, and a wrong vote costs nothing.",
    tip: "Ask the class afterwards: which hint did you trust, and what made you check it against the answer?",
  },
  PRESENTATION: {
    teacher: [
      JOIN,
      "Press Start game and talk through your slides. A slide stays until you move on.",
      "At a check-in question, wait for the answers, then press Close question.",
      "Read the spread of answers with the group before the next slide.",
    ],
    students: "People answer the check-in questions on their own device. Nothing is scored and nobody is ranked, so they can answer honestly.",
    tip: "Made for staff training, a briefing or a parents' evening.",
  },
};

/** The note of a running game, from the mode the server names (an unknown one reads as Classic) and its Confidence option. */
export function howToPlayGame(mode: string, confidence: boolean, payoff?: string | null): HowTo {
  if (mode === "OWN_PACE" && payoff === "PICTURE") return PICTURE_REVEAL_HOW;
  if (mode === "OWN_PACE" && payoff === "ESCAPE") return CLASS_ESCAPE_HOW;
  if (mode === "OWN_PACE" && payoff === "MAP") return MAP_TEAMS_HOW;
  if (mode === "OWN_PACE" && payoff === "CUBE") return CUBE_LINES_HOW;
  if (mode === "OWN_PACE" && payoff === "TOWER") return TOWER_TEAMS_HOW;
  if (mode === "OWN_PACE" && payoff === "GLOBE") return GLOBE_TREK_HOW;
  if (confidence && mode === "CLASSIC") return HOW_TO_PLAY.CONFIDENCE;
  return mode in HOW_TO_PLAY ? HOW_TO_PLAY[mode as ModeChoice] : HOW_TO_PLAY.CLASSIC;
}

/** Cube Lines and Tower played alone, in an assignment or from a practice link (solo-3d-games-design.md). */
const PUZZLE_HOW: Record<PuzzleGame, HowTo> = {
  CUBE: {
    teacher: [
      "Choose Cube Lines when you assign the quiz. It needs at least 4 questions with a right answer.",
      "Share the assignment link, or give it to a class.",
      "Students open it and answer at their own pace. Their score is the same as without the game.",
      "Open the report to see each student's score, and how many lines they made of the goal their page showed them.",
    ],
    students: "Each right answer earns a bead, and a right answer on a second try earns half of one. Whenever they like, they choose a peg in a cube of their own and drop a bead: it falls to the lowest free place. "
      + "Four beads in a row make a line, across, up or slanted.",
    tip: "Beads can be dropped between questions or all together at the end, so a student can plan. Wrong answers never take anything away, and the game never changes a score or a grade.",
  },
  TOWER: {
    teacher: [
      "Choose Tower when you assign the quiz. It needs at least 4 questions with a right answer.",
      "Share the assignment link, or give it to a class.",
      "Students open it and answer at their own pace. Their score is the same as without the game.",
      "Open the report to see each student's score, and how high their tower is against the goal their page showed them.",
    ],
    students: "Each right answer earns a block, and a right answer on a second try earns half of one. Whenever they like, they put a block of stone, window or garden on the open floor of their own tower. "
      + "A full floor makes the tower 1 higher, and a floor that matches across its fold line makes it 2 higher.",
    tip: "Ask students to draw the fold line of their best floor on paper afterwards. Wrong answers never take anything away, and the game never changes a score or a grade.",
  },
};

function puzzleScenes(game: PuzzleGame): Scene[] {
  const cube = game === "CUBE";
  return [
    { kind: "join", title: "You share the assignment", teacher: cube ? "Assign the quiz with Cube Lines and share the link, or give it to a class." : "Assign the quiz with Tower and share the link, or give it to a class.",
      student: "Opens the link, at school or at home. There is no live game to wait for." },
    { kind: "question", title: "Students answer at their own pace", teacher: "Nothing to run: each student works alone, when they like.",
      student: cube ? "Answers one question at a time. Each right answer earns a bead." : "Answers one question at a time. Each right answer earns a block." },
    { kind: "result", title: cube ? "A bead drops" : "A block goes on", teacher: "You see nothing here: the board is the student's own.",
      student: cube ? "Opens their cube, chooses a peg, sees where the bead would land, and drops it. Four in a row make a line."
        : "Opens their tower, chooses a place and what the block is, and builds. A floor that matches across its fold line counts double." },
    { kind: "end", title: "You read the report", teacher: cube ? "The report shows each student's score and the lines they made. The game never changes a score." : "The report shows each student's score and how high their tower is. The game never changes a score.",
      student: "Sees their score, places the pieces they still hold, and can go on past their goal." },
  ];
}

/** How a student's own-pace assignment game goes; the three world games share one set of rules and differ in their words. */
export function arcadeHowTo(game: Exclude<Game, "NONE">, breakEvery: number): HowTo {
  if (isPuzzle(game)) return PUZZLE_HOW[game];
  const w = wordsOf(game);
  return {
    teacher: [
      "Choose " + w.title + " when you assign the quiz, and how often a build break opens.",
      "Share the assignment link, or give it to a class.",
      "Students open it and answer at their own pace. Their score is the same as without the game.",
      "Open the report to see each student's score and how much of their " + w.world + " they built.",
    ],
    students: "Each right answer earns " + w.resource + ". After every " + breakEvery + " questions a build break opens, and they spend it on their "
      + w.world + "; what they build earns more per right answer. In Kindergarten to Grade 2 the " + w.world + " grows by itself.",
    tip: "Wrong answers never take anything away, and the game never changes a score or a grade.",
  };
}

/** What a demo screen draws: the join screen, a question, what shows after it, and the end. */
export type SceneKind = "join" | "question" | "result" | "end";

/**
 * One moment of a game as the "See how it plays" demo shows it: the teacher's screen beside a student's device, each
 * with a line saying what that person does. {@code student} is null when students have no device (Unplugged, Tile Board).
 */
export interface Scene {
  kind: SceneKind;
  title: string;
  teacher: string;
  student: string | null;
}

const SCENES: Scene[] = [
  { kind: "join", title: "Everyone joins", teacher: "Your screen shows the Game PIN and a code to scan. Names appear as students join. Press Start game.",
    student: "Opens the join page, types the Game PIN and a name, and waits for you to start." },
  { kind: "question", title: "A question plays", teacher: "The question and its answers show on your screen, with how many have answered so far.",
    student: "Reads the question on your screen and taps the matching answer on their own device." },
  { kind: "result", title: "The answer shows", teacher: "You see the right answer and how the class answered. Talk it over, then move on.",
    student: "Sees whether they were right and the points they earned." },
  { kind: "end", title: "The game ends", teacher: "A podium shows the top three. The full report is saved for you.",
    student: "Sees their final place and score." },
];

/** What a mode changes in the four moments: only the lines that differ from a Classic game. */
const SCENE_CHANGES: Partial<Record<ModeChoice, Partial<Record<SceneKind, Partial<Scene>>>>> = {
  CONFIDENCE: {
    result: { teacher: "Before the right answer shows, players may bet on their answer. Then you see who was sure, and who was right.",
      student: "Chooses whether to bet extra points on their answer: won if right, lost if wrong." },
  },
  TEAM: {
    join: { student: "Types the Game PIN and a name, and is put into a team. Team-mates sit together." },
    question: { student: "Talks it over with the team, then answers on their own device (or the team's shared one)." },
    result: { teacher: "You see the right answer and each team's score: the average of its members.", student: "Sees their own result and their team's score." },
    end: { teacher: "The winning team is shown. The full report is saved for you.", student: "Sees where their team finished." },
  },
  RELAY: {
    join: { student: "Types the Game PIN and a name, and is put into a team. Everyone needs their own device." },
    question: { teacher: "The question shows on your screen. Each player's device holds only some of the answers.",
      student: "Reads their own answers out loud. The team agrees, and one of them presses: the first press is the team's answer." },
    result: { teacher: "You see the right answer and each team's score.", student: "Every member of the team scores the team's answer." },
    end: { teacher: "The winning team is shown. The full report is saved for you.", student: "Sees where their team finished." },
  },
  ACCURACY: {
    question: { teacher: "There is no timer. Watch how many have answered and press Close question when the class is ready.",
      student: "Takes the time they need, then taps their answer." },
    result: { student: "Sees whether they were right. Every right answer earns the same points, fast or slow." },
  },
  LECTURE: {
    question: { teacher: "There is no timer. Press Close question when most have answered.", student: "Taps their answer. Nothing is at stake." },
    result: { teacher: "You see the spread of answers, with no points. Decide whether to move on or teach it again.",
      student: "Sees the right answer. There are no points and no leaderboard." },
    end: { teacher: "No podium: the game just ends. The answers are kept in your report.", student: "Sees that the check is over. Nobody is ranked." },
  },
  UNPLUGGED: {
    join: { teacher: "Press Host live game. There is no PIN to share: only your screen is used.", student: null },
    question: { teacher: "Read the question out, let the class talk, then tap the class's answer on your screen.", student: null },
    result: { teacher: "The right answer shows and the class scores together, as one team.", student: null },
    end: { teacher: "The class's final score shows. The report is saved for you.", student: null },
  },
  TILE_BOARD: {
    join: { title: "Teams get ready", teacher: "Press Host live game. There is no PIN to share: your screen shows the teams, then a board of numbered tiles.", student: null },
    question: { title: "A team chooses a tile", teacher: "Tap the tile the team calls out. Its question opens; tap the answer the team agrees on.", student: null },
    result: { teacher: "The right answer shows and the team's points are added. The next team chooses a tile.", student: null },
    end: { teacher: "A podium shows the top teams, with the questions worth another look. The report is saved for you.", student: null },
  },
  HOW_SURE: {
    join: { teacher: "Your screen shows the Game PIN and the mountain. Teams form as players join.",
      student: "Types the Game PIN and a name, and joins a team." },
    question: { teacher: "Each team votes and says how sure it is. You see who has voted, never which answer. Press Lock now when the teams are ready.",
      student: "Talks it over with the team, votes for an answer, and taps Maybe, Yes or Totally." },
    result: { teacher: "The answer shows, with each team's call and how far it moved. A tied team gets ten more seconds, then passes.",
      student: "Sees how the team's call came out and where it stands on the mountain." },
    end: { teacher: "The mountain shows where every team ended. The report shows how sure each team was, and what to teach again.",
      student: "Sees where the team finished on the mountain." },
  },
  OWN_PACE: {
    join: { teacher: "Your screen shows the Game PIN and who has joined.",
      student: "Types the Game PIN and a name, and waits for the 3-2-1." },
    question: { teacher: "The clock runs and each student shows as a box that fills as they go. You see counts, never names or answers.",
      student: "Answers a question, or taps Pass for now. Each student has their own questions in their own order." },
    result: { teacher: "Nothing changes on your screen until a student is stuck: it tells you how many have been on one question for over a minute.",
      student: "Sees if it was right and the right answer after a miss. A missed question comes back after a few others for half the points." },
    end: { teacher: "A podium shows the points, and who got the most right the first time. The report shows which questions came back most.",
      student: "Sees how many they reached and got right the first time." },
  },
  BUILD: {
    join: { teacher: "Your screen shows the Game PIN and the class goal. Teams form as players join.",
      student: "Types the Game PIN and a name, and joins a team. One device per team is enough." },
    question: { teacher: "There is no timer. Press Close question when the teams are ready.", student: "Talks it over with the team and taps an answer." },
    result: { teacher: "Right answers add blocks, and the class skyline grows towards its goal. Wrong answers take nothing away.",
      student: "Sees the blocks their team earned and added to the skyline." },
    end: { teacher: "The finished skyline shows, and every team gets a badge. Nobody is ranked.", student: "Sees their team's badge." },
  },
  EXPLORE: {
    join: { teacher: "Your screen shows the Game PIN and the map you chose. Press Start game when everyone is in." },
    question: { teacher: "When a player walks into a locked door, a question opens for the whole class.",
      student: "Walks their avatar around the map. At a locked door, answers the question with the class." },
    result: { teacher: "A right class answer opens the door, and everyone walks on.", student: "Sees the door open and keeps exploring." },
    end: { teacher: "The first player to reach the exit ends the game. A ranking shows.", student: "Sees their place when someone reaches the exit." },
  },
  MONSTER_BRAWL: {
    join: { teacher: "Your screen shows the Game PIN and the monster waiting. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Sees the monster on their own device." },
    question: { teacher: "The question plays on a timer, with the monster's energy bar above it.",
      student: "Answers on their own device, as in any game." },
    result: { teacher: "Right answers take energy off the monster. You see how much the class took this round.",
      student: "Sees whether they were right, their points, and the energy the class took off together." },
    end: { teacher: "The monster runs out of energy and sits down. A podium of the top players follows.",
      student: "Sees whether the class beat the monster, then their own place." },
  },
  LASER_TAG: {
    join: { teacher: "Your screen shows the Game PIN and an empty board per team. Teams fill as students join.",
      student: "Signs in, types the Game PIN and joins a team. Everyone needs their own device." },
    question: { teacher: "The question plays on a timer. Each team's targets sit beside it.",
      student: "Talks it over with the team, then answers on their own device." },
    result: { teacher: "Right answers light each team's targets. You see the boards fill, then the leaderboard.",
      student: "Sees their own result and the targets their team lit. Nobody is named as having missed." },
    end: { teacher: "The finished boards show, then the podium. Targets already lit are never taken away.",
      student: "Sees their team's targets and their own place." },
  },
  CHEST_QUEST: {
    join: { teacher: "Your screen shows the Game PIN. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Starts with no gold." },
    question: { teacher: "The question plays on a timer, with the class's gold above it.",
      student: "Answers on their own device, as in any game." },
    result: { teacher: "Students who were right each open a chest. You see how many picks are in, and what the takes moved.",
      student: "If they were right, picks one of three chests and sees what it held. A wrong answer loses nothing." },
    end: { teacher: "The class's gold shows, then a podium by gold. No taker and no giver is ever named.",
      student: "Sees the gold they finished with and their own place." },
  },
  CODE_BREAKER: {
    join: { teacher: "Your screen shows the Game PIN. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Starts with no credits." },
    question: { teacher: "The question plays on a timer, with the class's credits above it.",
      student: "Answers on their own device, as in any game." },
    result: { teacher: "Students who were right each guess the code. You see how many guesses are in, and what the takes moved.",
      student: "If they were right, earns credits and guesses one of three codes. A wrong guess costs nothing." },
    end: { teacher: "The class's credits show, then a podium by credits. No taker and no giver is ever named.",
      student: "Sees the credits they finished with and their own place." },
  },
  GEM_RUSH: {
    join: { teacher: "Your screen shows the Game PIN. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Starts with no gems." },
    question: { teacher: "The question plays on a timer, with the class's gems above it.",
      student: "Answers on their own device, as in any game." },
    result: { teacher: "Students who were right each choose. You see how many choices are in, and what the takes moved.",
      student: "If they were right, chooses: collect gems, a shield, or a take from the whole class." },
    end: { teacher: "The class's gems show, then a podium by gems. No taker and no giver is ever named.",
      student: "Sees the gems they finished with and their own place." },
  },
  STRIKE_SHIELD: {
    join: { teacher: "Your screen shows the Game PIN and every team's wall, full. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins a team. Their team's wall starts at 10 blocks." },
    question: { teacher: "The question plays on a timer, with the walls above it.",
      student: "Answers on their own device, as in any game." },
    result: { teacher: "Students who were right each strike or shield. The walls move once, when every pick is in, and your screen shows teams, never students.",
      student: "If they were right, strikes every other team's wall at once or shields their own. A wrong answer loses nothing." },
    end: { teacher: "The game ends with a podium by points, with the walls each team knocked down beside the teams.",
      student: "Sees how their team's wall ended and their own place. No strike ever changed a score." },
  },
  FOSSIL_HUNT: {
    join: { teacher: "Your screen shows the Game PIN. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Starts with no fossils." },
    question: { teacher: "The question plays on a timer, with the class's fossils above it.",
      student: "Answers on their own device, as in any game. Their device shows their dinosaur name for the round." },
    result: { teacher: "Students who were right each dig or guess. Your screen shows the dig site by dinosaur name, never by student.",
      student: "If they were right, digs for fossils or guesses which dinosaur holds the Trickster card. A wrong answer loses nothing." },
    end: { teacher: "Each round ends with a reveal of the Trickster's dinosaur. The game ends with a podium by fossils.",
      student: "Sees how their own guess came out, the fossils they finished with and their own place." },
  },
  TRUST_NO_ONE: {
    join: { teacher: "Your screen shows the Game PIN. Only signed-in students can join.",
      student: "Signs in, types the Game PIN and joins. Starts with no trust." },
    question: { teacher: "The question plays on a timer, with the class's trust above it.",
      student: "Answers on their own device, as in any game. They may see hints from crewmates under an alias, and share their own once they have answered." },
    result: { teacher: "The answer is shown. Your screen lists each crew's aliases, never students. After a round's last question each student votes on an alias.",
      student: "Sees the answer, the hints their crew shared, and at the end of a round a list of aliases to vote on, or skip. A wrong vote loses nothing." },
    end: { teacher: "Each round ends with a reveal of each crew's Decoy alias and how many votes found it. The game ends with the ordinary podium by points.",
      student: "Sees how their own vote came out, the trust they finished with and their own place." },
  },
  PRESENTATION: {
    question: { title: "A slide, then a check-in", teacher: "Talk through your slides. At a check-in question, wait for answers, then press Close question.",
      student: "Follows the slides on your screen and answers the check-in on their own device." },
    result: { teacher: "You see the spread of answers, with no scores. Talk it over before the next slide.", student: "Sees the right answer. Nothing is scored." },
    end: { teacher: "The presentation ends with no podium. The answers are kept in your report.", student: "Sees that it is over. Nobody is ranked." },
  },
};

/** The four moments of a live game in the chosen mode, for the "See how it plays" demo. */
export function demoScenes(choice: ModeChoice): Scene[] {
  return SCENES.map((s) => ({ ...s, ...SCENE_CHANGES[choice]?.[s.kind] }));
}

/** The four moments of an own-pace assignment with an arcade game. */
export function arcadeScenes(game: Exclude<Game, "NONE">, breakEvery: number): Scene[] {
  if (isPuzzle(game)) return puzzleScenes(game);
  const w = wordsOf(game);
  return [
    { kind: "join", title: "You share the assignment", teacher: "Assign the quiz with " + w.title + " and share the link, or give it to a class.",
      student: "Opens the link, at school or at home. There is no live game to wait for." },
    { kind: "question", title: "Students answer at their own pace", teacher: "Nothing to run: each student works alone, when they like.",
      student: "Answers one question at a time. Each right answer earns " + w.resource + "." },
    { kind: "result", title: "A build break opens", teacher: "You see nothing here: the break is the student's own.",
      student: "After every " + breakEvery + " questions, spends their " + w.resource + " on their " + w.world + ". What they build earns more per right answer." },
    { kind: "end", title: "You read the report", teacher: "The report shows each student's score and how much of their " + w.world + " they built. The game never changes a score.",
      student: "Sees their score and their finished " + w.world + "." },
  ];
}

/** The demo of a running game, from the mode the server names (an unknown one reads as Classic) and its Confidence option. */
export function demoScenesOfGame(mode: string, confidence: boolean, payoff?: string | null): Scene[] {
  if (mode === "OWN_PACE" && payoff === "PICTURE") return pictureRevealScenes();
  if (mode === "OWN_PACE" && payoff === "ESCAPE") return classEscapeScenes();
  if (mode === "OWN_PACE" && payoff === "MAP") return mapTeamsScenes();
  if (mode === "OWN_PACE" && payoff === "CUBE") return cubeLinesScenes();
  if (mode === "OWN_PACE" && payoff === "TOWER") return towerTeamsScenes();
  if (mode === "OWN_PACE" && payoff === "GLOBE") return globeTrekScenes();
  if (confidence && mode === "CLASSIC") return demoScenes("CONFIDENCE");
  return demoScenes(mode in HOW_TO_PLAY ? (mode as ModeChoice) : "CLASSIC");
}

/**
 * Help for the two features behind the RANDOM_REWARD and PROFILE consent categories
 * (quiz-docs/docs/consent-gated-games-items-6-8-plan.md). They are not game modes, so they sit beside HOW_TO_PLAY,
 * not inside it; the teacher's "Every way to play" page and the public games page both show them.
 */
export interface FeatureHelp {
  /** The consent category that gates it. */
  category: "RANDOM_REWARD" | "PROFILE";
  title: string;
  /** What it is, in two plain, kind sentences. */
  summary: string;
  /** Short lines: what is always true of it. */
  points: string[];
}

export const FEATURE_HELP: FeatureHelp[] = [
  {
    category: "RANDOM_REWARD",
    title: "Prize packs and the prize wheel",
    summary: "After a live game a student has finished, they may get a free prize pack or a spin of the prize wheel. "
      + "It holds one cosmetic item to wear, like a hat or a badge.",
    points: [
      "Always free: packs and spins are earned by playing, and are never bought or sold.",
      "Cosmetic only: an item changes how a student looks, never their points, time or grades.",
      "One for each live game a student finishes, whatever their score. They can open three a day, and the rest wait.",
      "The chances are shown before opening, and it is always something the student does not have yet.",
      "Opened privately on the student's own device, so the class is never told who got what. A student who chooses to wear "
        + "an item is seen wearing it in the next game, like any item.",
      "The host picks the wheel or a pack for each game: the prize and the chances are the same.",
      "A school switches it on, and each student needs a yes on file. Without one, the student plays as usual.",
    ],
  },
  {
    category: "PROFILE",
    title: "Student profiles",
    summary: "A profile is a small page a student can choose to share inside their school: their character, what "
      + "they wear, the items they have earned, their day streak and a tagline picked from a short list.",
    points: [
      "Shared only inside the school, never on the open internet or in a search engine.",
      "Hidden until the student chooses to share it. Then anyone signed in at the school can see it. Their teachers and the "
        + "school's admins can always see it.",
      "Never shows scores, rank against classmates, contact details, a photo or anything about other students.",
      "A student finds theirs under My profile on their home page. A teacher opens one from the class roster or the "
        + "student's report.",
      "A teacher or school admin can hide a profile or take its tagline off, and the student is told.",
      "A school switches it on, and each student needs a yes on file.",
    ],
  },
];

/**
 * Help for Race finish (race-finish-design.md): an ending a teacher switches on for a Classic, Team or Accuracy game. It is an
 * option, not a mode, so it sits beside HOW_TO_PLAY like the features above; the teacher's "Every way to play" page shows it.
 */
export const RACE_FINISH_HELP = {
  title: "Race finish",
  summary: "An ending you can switch on for Classic, Team and Accuracy games. After the last question, a race of paper boats runs "
    + "on the classroom screen for about 30 seconds.",
  points: [
    "Every player (or team) starts with one free boat, and every right answer adds one more. More boats means a better chance, "
      + "and anyone can win.",
    "A bit of luck decides the race. It changes no points, no leaderboard place, no report row and no mark.",
    "The class screen shows two results side by side: Race winners, and Most right answers, so luck never hides who knew the most.",
    "Press Skip race to go straight to the result. Where places are hidden, no winner is named and the boats cross together.",
    "Nothing is bought, bet or lost, so it needs no consent.",
  ],
};

/**
 * Picture reveal (picture-reveal-design.md): a payoff a teacher switches on for an Own-pace round. It is an option, not a
 * mode, so like Race finish it sits beside HOW_TO_PLAY: its own note and demo for a running game (the lobby of a game
 * that has one), and its help on the teacher's "Every way to play" page, where it can be tested with a picture.
 */
export const PICTURE_REVEAL_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it a picture reveal. Add one picture with a short description, or up to four for the class to vote on.",
    JOIN,
    "Press Start. Students answer at their own speed, and each fully right answer earns brushes. Your screen shows the covered picture, never a name or a question.",
    "When the time is up the canvas stays open for up to 2 minutes so students can spend their brushes. Press Finish the picture to stop the questions sooner, or End now.",
  ],
  students: "Answer the questions at your own speed. A fully right answer earns 2 brushes the first time and 1 when the question comes back. "
    + "Spend brushes to paint a numbered piece of the picture for the whole class: tap it, or choose it from the list. Nobody is ranked.",
  tip: "Pick a picture worth talking about: the game ends on the picture and a question such as “What do you notice?”.",
};

export const PICTURE_REVEAL_HELP = {
  title: "Picture reveal",
  summary: "A payoff you can switch on for an Own-pace round. Right answers earn brushes, and the class spends them to uncover one "
    + "covered picture together, piece by piece.",
  points: [
    "The picture is cut into 24, 60 or 120 numbered pieces to fit the class, and the setup card tells you whether your class should finish it.",
    "A student can paint by tapping a piece or by choosing its number from a list, so a keyboard, a switch or read-aloud works as well as a finger.",
    "Nobody is ranked. There is no podium and there are no places: every student ends with one line about their own part.",
    "The class screen shows no names and no questions. Your report shows who painted which pieces.",
    "Nothing is bought, bet, random or lost, so it needs no consent. A wrong answer costs nothing.",
  ],
};

/** The four moments of an Own-pace round with a picture reveal: the round's own, with the picture in each. */
export function pictureRevealScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN and who has joined. With two to four pictures, the class votes for one before the 3-2-1.",
      student: "Types the Game PIN and a name. If there is a vote, taps the corner of the picture they want." },
    question: { teacher: "Your screen shows the covered picture, the clock and how many pieces are painted. You see counts, never names or questions.",
      student: "Answers a question, or taps Pass for now. A fully right answer earns brushes." },
    result: { teacher: "Pieces lift off the picture as students paint them. You can press Finish the picture to stop the questions and leave the canvas open.",
      student: "Sees their brushes, opens the canvas and paints a covered piece: by tapping it, or by choosing its number from the list." },
    end: { teacher: "The pieces lift again in the order they were painted, then the picture and its question fill the screen. The report shows who painted what.",
      student: "Sees one line about their own part, such as how many pieces they painted. There are no places." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/**
 * Class escape (class-escape-design.md): the other payoff on an Own-pace round. Like Picture reveal it is an option, not
 * a mode, so it has its own note, demo and help here, and its own card with a self-test on "Every way to play".
 */
export const CLASS_ESCAPE_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it a class escape. Choose 2 or 3 legs and 3, 5 or 10 minutes. You need 6 questions with a right answer for 2 legs and 7 for 3.",
    JOIN + " Keep that screen where everyone can see it: the journey is on it.",
    "Press Start. Students answer at their own speed, and every third right answer moves the caravan a step. At an oasis say “look up”: the round pauses and one question opens for everyone, on your screen and on their devices, for 30 seconds, or less once everyone has answered.",
    "Press +1 minute, twice at most, if the class is close: the storm falls back a little too. At the end read the three awards out. Press Show points only if you want them on the screen.",
  ],
  students: "Answer your own questions at your own speed. Every 3 right answers from anyone in the class push everyone one step forward. At each oasis the whole "
    + "class answers the same question: if half of the answers are right it opens, and a second try always opens it. A wrong answer never costs the class anything.",
  tip: "Choose it for revision the class has met before, with questions that are quick to read. The shared question is the moment to talk: ask why before the next leg.",
};

export const CLASS_ESCAPE_HELP = {
  title: "Class escape",
  summary: "A payoff you can switch on for an Own-pace round. The class is one caravan crossing a desert ahead of a sandstorm: right answers push it forward, and at "
    + "each oasis the whole class answers one question together.",
  points: [
    "The route is laid out for the students who are there when you press Start, and it never changes after that.",
    "The storm only follows the clock. If it passes the caravan the game goes on, and nobody loses.",
    "The clock stands still while the class answers a shared question, and every student's own question is kept for them.",
    "The class screen names nobody until the three awards at the end: Knew the most, Pushed the hardest and Kept going. Places are off unless you switch them on.",
    "The journey is also written in words, so it does not depend on seeing the picture or the movement.",
    "Your report shows each shared question, what to teach again and who landed the pushes. A push is never a mark.",
    "Nothing is bought, bet, random or lost, so it needs no consent.",
  ],
};

/** The four moments of an Own-pace round with a class escape: the round's own, with the journey in each. */
export function classEscapeScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN and who has joined. The route is laid out for this class when you press Start.",
      student: "Types the Game PIN and a name, and waits for the 3-2-1." },
    question: { title: "The caravan sets off", teacher: "Your screen shows the caravan, the oases, the storm behind and the clock. You see counts, never names or questions.",
      student: "Answers their own questions. One line says how far the caravan is, and the phone says so when their answer lands a push." },
    result: { title: "Everyone looks up", teacher: "At an oasis the clock and the storm stop. The shared question fills your screen for 30 seconds, or less once everyone has answered, with how many have answered. Then it shows if the oasis opened.",
      student: "Sees “Look up!”, then the same question on their own device. Afterwards their own question is back." },
    end: { teacher: "Your screen shows how far the class got and three awards to read out. Press Show points if you want the podium. The report says what to teach again.",
      student: "Sees how the class did and their own part: questions, pushes and any award." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/**
 * Map teams (map-teams-design.md) is a payoff on the Own-pace round too, with its own note and demo. It never says what a
 * cell costs or how long a board takes: the server sets both, and every screen shows the price it was sent.
 */
export const MAP_TEAMS_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it Map teams. Choose 2, 3 or 4 teams, name them if you like, pick the size of the board, and 5 or 10 minutes.",
    JOIN + " They are put in even teams, and you can move a student in the lobby. Keep that screen where everyone can see it: the board is on it.",
    "Press Start. Students answer at their own speed, and a right answer earns tiles. In the garden they spend tiles on an empty cell next to their team's land: each spot shows its price. The clock keeps running while they plant.",
    "The round ends when the time is up or the board is full. Tiles nobody spent are planted at the end. Then the board grows again on your screen, and the team with the most cells for each player wins.",
  ],
  students: "Answer your own questions at your own speed: each right answer earns tiles. Open the garden and plant an empty cell next to your team's land. Each spot shows its price. "
    + "Nobody can take a cell your team has planted, and if someone gets to a cell first you lose nothing.",
  tip: "Tell the class at the start that cells for each player decide it, so a smaller team has the same chance. Choose questions that are quick to read, and remind students to visit the garden.",
};

export const MAP_TEAMS_HELP = {
  title: "Map teams",
  summary: "An Own-pace round where 2 to 4 teams plant one shared board. Right answers earn tiles, tiles plant empty cells, and nothing is ever taken from anyone.",
  points: [
    "Not the same as Tile Board: there the class answers on your screen and no phones are needed. Here every student answers on their own device.",
    "Only empty cells can be planted, next to the team's own land. A team with no empty cell beside its land starts a new patch anywhere, so nobody is shut out.",
    "The most cells for each player wins, so teams do not have to be the same size.",
    "Tiles nobody spent are planted at the end, while there is empty land. The report shows those cells apart, and how many tiles each student had left over.",
    "No student gets a place, and your screen names teams and never a student. Cells and tiles are not a mark and never reach the gradebook.",
    "Nothing is left to chance and nothing is bought, so it needs no consent.",
    "Every cell can also be chosen from a numbered list or with a keyboard, and teams are told apart by a letter and a pattern as well as a colour.",
  ],
};

/** The four moments of an Own-pace round with Map teams: the round's own, with the board in each. */
export function mapTeamsScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN, the teams filling up and how big the board will be. Move a student to another team if you need to, then press Start game.",
      student: "Types the Game PIN and a name, and sees which team they are in." },
    question: { title: "Answers earn tiles", teacher: "Your screen shows the board, each team's cells, the cells for each player and the clock. You see teams, never a student's name.",
      student: "Answers their own questions. Each right answer earns tiles, and the phone says how many they hold." },
    result: { title: "The garden fills", teacher: "Cells take a team's colour, pattern and letter as students plant them. When a team is boxed in and starts somewhere else, your screen says so.",
      student: "Opens the garden, picks a marked cell next to the team's land or from the numbered list, and goes back to the questions." },
    end: { teacher: "The board grows again in the order it was planted, then your screen names the winner and what decided it. The report shows each team's cells and each student's tiles left over.",
      student: "Sees how their team did and what they planted themselves. There are no places for students." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/**
 * Cube Lines (cube-lines-design.md) is a payoff on the Own-pace round too, with its own note and demo. It never says how
 * many right answers a bead takes: the server decides, and the phone shows how far the next one is.
 */
export const CUBE_LINES_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it Cube Lines. Choose 2, 3 or 4 teams, name them if you like, and 5 or 10 minutes.",
    JOIN + " They are put in even teams, and you can move a student in the lobby. Keep that screen where everyone can see it: the cube is on it.",
    "Press Start. Students answer at their own speed, and right answers earn beads. On the cube they choose a peg, see where the bead would land, and drop it. The clock keeps running while they choose.",
    "Four beads of one team in a row, in any direction, is a line. When the time is up your screen counts each team's lines, and the most lines wins.",
  ],
  students: "Answer your own questions at your own speed: right answers earn beads. Open the cube, choose a peg, and drop your bead: it falls to the lowest free place. "
    + "Four of your team's beads in a row make a line, across, up or slanted. Nobody can take a bead away, and you can block a line with one of your own.",
  tip: "Before you start, ask the class to find a line that goes up through the layers. Afterwards, ask which line was the hardest to see, and why.",
};

export const CUBE_LINES_HELP = {
  title: "Cube Lines",
  summary: "An Own-pace round where 2 to 4 teams share one cube of pegs. Right answers earn beads, a bead falls onto the peg a student chooses, and four in a row is a line.",
  points: [
    "Every student answers on their own device. Your screen shows the cube, each team's lines and who dropped the last bead; Hide names covers that name too.",
    "The cube is smaller for a small class. A full cube is put aside with its lines and a fresh one starts, so nobody is left without a move.",
    "A shorter team earns its beads a little faster, so teams do not have to be the same size.",
    "Two students can drop on the same peg at once: both beads stay, one on the other, and the phone says so.",
    "Flat view shows one grid for each layer. It is the whole game, on any device, with a keyboard or a screen reader.",
    "Teams are told apart by a shape and a letter as well as a colour. Hints mark the pegs that finish a line, and you can switch them on or off.",
    "No student gets a place. Lines and beads are not a mark and never reach the gradebook. Nothing is left to chance and nothing is bought, so it needs no consent.",
  ],
};

/** The four moments of an Own-pace round with Cube Lines: the round's own, with the cube in each. */
export function cubeLinesScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN, the teams filling up and how big the cube will be. Move a student to another team if you need to, then press Start game.",
      student: "Types the Game PIN and a name, and sees which team they are in." },
    question: { title: "Answers earn beads", teacher: "Your screen shows the cube, each team's lines and the clock.",
      student: "Answers their own questions. A bar shows how close the next bead is." },
    result: { title: "Beads drop, lines appear", teacher: "Each bead falls into the cube with its team's colour, shape and letter. A finished line gets a heavy ring and its own sound.",
      student: "Opens the cube, chooses a peg, sees which layer the bead would land on, and presses Drop the bead. Then back to the questions." },
    end: { teacher: "Your screen counts the lines one by one, then names the winning team. The report shows every cube, and the beads each student earned, dropped and had left over.",
      student: "Sees how their team did and the lines they finished themselves. There are no places for students." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/**
 * Tower teams (tower-teams-design.md): the payoff where each team builds for itself, with its own note and demo. Like Cube
 * Lines it never says how many right answers a block takes.
 */
export const TOWER_TEAMS_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it Tower teams. Choose 2, 3 or 4 teams, name them if you like, and 5 or 10 minutes.",
    JOIN + " They are put in even teams, and you can move a student in the lobby. Keep that screen where everyone can see it: the towers are on it.",
    "Press Start. Students answer at their own speed, and right answers earn blocks. They choose a place on their team's open floor and make the block stone, a window or a garden. The clock keeps running while they choose.",
    "A full floor makes the tower 1 higher, and a floor that is the same on both sides of its fold line makes it 2 higher. When the time is up, the tallest tower wins.",
  ],
  students: "Answer your own questions at your own speed: right answers earn blocks. Open your team's tower, choose a place on the floor, and choose stone, a window or a garden. "
    + "If the floor is the same on both sides of the dashed line, it stands twice as tall. A block that is placed is safe: nobody can take it away.",
  tip: "Before you start, fold a sheet of paper and ask what matching across the fold means. Afterwards, ask a team how they agreed on a pattern without a leader.",
};

export const TOWER_TEAMS_HELP = {
  title: "Tower teams",
  summary: "An Own-pace round where 2 to 4 teams each build a tower. Right answers earn blocks, a student chooses where each block goes and what it is, and floors that match across a fold line stand twice as tall.",
  points: [
    "Every student answers on their own device. Your screen shows every tower, its height and who placed the last block; Hide names covers that name too.",
    "Floors have 4 places for small teams and 9 for larger ones, so every team finishes some. The size is set when you press Start.",
    "A matching floor needs at least 2 kinds of block on a small floor and all 3 on a large one, so one kind everywhere is not a pattern.",
    "The fold line turns on every floor: left to right, then front to back.",
    "A shorter team earns its blocks a little faster, so teams do not have to be the same size.",
    "Nothing falls and nothing is taken. A floor that can't match any more still makes the tower 1 higher.",
    "Flat view shows the towers from the front and each open floor from above. It is the whole game, on any device, with a keyboard or a screen reader.",
    "Teams are told apart by a shape and a letter as well as a colour, and each kind of block has its own drawing. Hints show which block matches the other side, and you can switch them on or off.",
    "No student gets a place. Heights and blocks are not a mark and never reach the gradebook. Nothing is left to chance and nothing is bought, so it needs no consent.",
    "Best for grades 3 to 12, and for Math and Arts above all: symmetry and patterns the class can see grow.",
  ],
};

/** The four moments of an Own-pace round with Tower teams: the round's own, with the towers in each. */
export function towerTeamsScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN, the teams filling up and how large the floors will be. Move a student to another team if you need to, then press Start game.",
      student: "Types the Game PIN and a name, and sees which team they are in." },
    question: { title: "Answers earn blocks", teacher: "Your screen shows every team's tower, its height and the clock.",
      student: "Answers their own questions. A bar shows how close the next block is." },
    result: { title: "Floors fill, towers grow", teacher: "Each block lands on its team's open floor. A matching floor stands twice as tall, with a heavy band and a diamond, and has its own sound.",
      student: "Opens the tower, chooses a place and a kind of block, and presses Place the block. Then back to the questions." },
    end: { teacher: "Your screen raises the towers floor by floor, then names the winning team. The report shows every tower, and the blocks each student earned, placed and had left over.",
      student: "Sees how their team did and the matching floors they finished themselves. There are no places for students." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/**
 * Globe Trek (interactive-3d-games-plan.md, 6.3): the payoff where the whole class makes one journey round the Earth, with
 * its own note and demo.
 */
export const GLOBE_TREK_HOW: HowTo = {
  teacher: [
    "On the Own-pace round, switch on Make it a Globe Trek. Choose one of the three routes and 5 or 10 minutes. A route needs 9 or 10 questions with a right answer.",
    JOIN + " Keep that screen where everyone can see it: the globe is on it.",
    "Press Start. Students answer at their own speed, and every right answer moves the class one step along the route. At a stop say “look up”: the round pauses and one question opens for everyone, for 30 seconds, or less once everyone has answered.",
    "At each stop, read out the place and the sentence about it. Press +1 minute, twice at most, if the class is close to the last stop.",
  ],
  students: "Answer your own questions at your own speed. Every right answer, from anyone in the class, takes everyone one step further along the route. At each stop the whole "
    + "class answers the same question: if half of the answers are right the journey goes on, and a second try always opens the way. A wrong answer never costs the class anything.",
  tip: "Look at the route on this page first. Before you start, ask the class which continents and oceans they expect to cross, and afterwards find the stops on a map.",
};

export const GLOBE_TREK_HELP = {
  title: "Globe Trek",
  summary: "An Own-pace round where the whole class travels between real places on a globe. Every right answer is a step for everyone, and at each stop the class answers one question together.",
  points: [
    "There are three routes: across the oceans, rivers and mountains, and the Silk Road. Each has 5 or 6 stops, and the class screen tells one thing about every place.",
    "The route is as long as this class can travel: it is laid out for the students who are there when you press Start, and it never changes after that.",
    "No dead ends. If a shared question goes badly the class gets a second try, and that one always opens the way. If everyone has finished their questions, the wind carries the class to the next stop.",
    "The clock stands still while the class answers a shared question, and every student's own question is kept for them.",
    "There are no teams, places, awards or names on the class screen, and nobody can lose. The ending says how far the class travelled.",
    "The journey is also written in words, and Flat view shows a map instead of the globe, so it does not depend on seeing the picture or the movement.",
    "The globe shows land, sea and mountains and draws no borders between countries.",
    "Your report shows each shared question and what to teach again. A step is never a mark and never reaches the gradebook.",
    "Nothing is bought, bet, random or lost, so it needs no consent.",
  ],
};

/** The four moments of an Own-pace round with a Globe Trek: the round's own, with the journey in each. */
export function globeTrekScenes(): Scene[] {
  const changes: Partial<Record<SceneKind, Partial<Scene>>> = {
    join: { teacher: "Your screen shows the Game PIN and who has joined. The route is laid out for this class when you press Start.",
      student: "Types the Game PIN and a name, and waits for the 3-2-1." },
    question: { title: "The journey begins", teacher: "Your screen shows the globe with the class on its route, the next stop and the clock. You see counts, never names or questions.",
      student: "Answers their own questions. One line says how far the class is and which stop comes next." },
    result: { title: "The class reaches a stop", teacher: "The clock stops. The shared question fills your screen for 30 seconds, or less once everyone has answered. Then your screen tells something about the place, and the journey goes on.",
      student: "Sees “Look up!”, then the same question on their own device. Afterwards their own question is back." },
    end: { teacher: "Your screen shows how far the class travelled and every stop on the way. The report says what to teach again.",
      student: "Sees how far the class travelled and their own part in it: questions and steps. There are no places." },
  };
  return demoScenes("OWN_PACE").map((s) => ({ ...s, ...changes[s.kind] }));
}

/** Help for the student's own yes or no (/choices), which every consent category shares; on the teacher's page only. */
export const CHOICE_HELP = {
  category: "CHOICES",
  title: "Students say yes or no themselves",
  summary: "On their home page, under My yes or no, students see each kind of consent game or extra your school has on for "
    + "their grade, and choose.",
  points: [
    "From the grade your school chooses, a student can say yes themselves. Younger students are told that a parent says "
      + "yes, and a teacher records it.",
    "Any student can take a yes back at any time, a parent's included.",
    "If staff take a yes back, only staff can put it back.",
    "Doing nothing means no. The student still plays every question, and the class is never told.",
  ],
};

/** Language learning (language-learning-plan.md): practice from a word list. Not a game, so it sits beside HOW_TO_PLAY too. */
/** Turn and find (turn-and-find-design.md) is a question, not a game: it goes wherever a question goes. */
export const TURN_AND_FIND_HOW: HowTo = {
  teacher: [
    "Open a quiz in the editor and choose Make a 3D maths set. Pick what it is about, the grade and how many questions.",
    "Look at the drafts, untick the ones you don't want and add the rest. You can change each one like any other question.",
    "For an object of your own, open 3D object under a question and build a stack, a cake or a solid with letters on it.",
    "Choose Preview as a student and answer them all. Nothing is saved. Then host the quiz or assign it as usual.",
  ],
  students: "Turn the object until you see what you need. Choose an answer, or tap a letter on the object and press Answer.",
  tip: "Ask the class to say the answer before anyone turns the object, then turn it together to check.",
};

export const TURN_AND_FIND_HELP = {
  title: "Turn and find",
  summary: "A question with a solid, a stack of cubes or a cut cake beside it. Students turn it with a finger, a mouse or the Turn left and Turn right buttons, then answer.",
  points: [
    "Five kinds of maths set are made for you from numbers, without AI: Count the cubes, Block arrays, Fair slices, Tap the part, and Match nets and views.",
    "It works in live games, assignments, tests and practice. On a printed worksheet the object is shown as flat pictures.",
    "The flat pictures and the object in words are always there, for a device without 3D, a keyboard or a screen reader.",
    "A letter can be tapped on the object, and the answer buttons are always there too. Some parts are seen only after a turn.",
    "The server marks every answer. Nothing on a phone says which one is right before it is answered.",
    "Count the cubes is for every grade. With Kindergarten to Grade 2, show it on the class screen and count together. The other sets are for grades 3 to 12.",
  ],
};

export const SKILL_GAMES_HOW: HowTo = {
  teacher: [
    "Open a quiz in the editor, add a question and choose 3D skill game. Pick one of the 12 games.",
    "Choose a ready level, or set your own values. IS Quiz refuses a level that can't be solved and says why.",
    "Press Try it and play the level yourself. Then add the 5 related questions, if you like.",
    "Host the quiz or assign it as usual. The report shows each student's marks, tries and grade.",
  ],
  students: "Work it out, set your answer and check it. After a mistake you read what happened and try again. Fewer mistakes give more marks.",
  tip: "Play one level together on the class screen first and ask the class to say what will happen before you check it.",
};

export const SKILL_GAMES_HELP = {
  title: "3D skill games",
  summary: "Twelve small games in which students do the maths, science, language or coding instead of choosing an answer. Each game is one question of a quiz.",
  points: [
    "Solving a level gives 10 marks. Each mistake takes 2 away, but a solved level never gives less than 4. A level that is not solved gives 0.",
    "Some games have free tries, because trying is how they are played: 6 in Shape code, 2 in Angle launch and Colour lab, 1 in Line hunter.",
    "In a live game a quick answer gives more points and a better place. It never changes the marks.",
    "They work in live games, assignments, tests and practice, but not on a printed worksheet.",
    "On a device without 3D, with a keyboard or with a screen reader, students play the same level on a flat picture.",
    "The server checks every try. The answer is never on a student's device before the level is solved.",
  ],
};

export const REVISION_HOW: HowTo = {
  teacher: [
    "On your home page, look at Ready for revision. It lists the topics, with the class and how many students need each one.",
    "Press Look and send. See who gets it and the questions they missed most, and untick any you don't want.",
    "Press Try it yourself to answer it the way a student will. Only you see that try.",
    "Choose the day it is due and press Send. The line then shows how many are done, and the same questions before and after.",
  ],
  students: "It is ordinary homework: a few questions to answer alone. A question they miss comes back for another try.",
  tip: "Send it soon after the game or homework it comes from, while the topic is fresh.",
};

export const REVISION_HELP = {
  title: "Ready for revision",
  summary: "IS Quiz finds the topics your students got wrong and prepares a short revision for just those students. You decide whether it is sent.",
  points: [
    "IS Quiz looks at each student's latest answer to every question of the last 14 days.",
    "A topic is listed when a student has under half of its questions right, with at least 5 answered.",
    "You look at the questions, take out what you don't want, and press Send.",
    "Only those students get it, as homework. Nobody else in the class sees who did.",
  ],
};

export const PAPER_SHEETS_HOW: HowTo = {
  teacher: [
    "Print the practice sheet, fill in a few circles and scan it. You see how it works, and nothing is saved.",
    "Print the answer sheets, one for each student with their name on it, and the questions if your students have no screen.",
    "When the sheets come back, scan them one by one with the camera, or choose a photo of each.",
    "Look at the rows marked “Please check”, compare them with the paper and press Save the answers.",
  ],
  students: "They find the question's number on their own sheet and fill in the circle with the letter of their answer, in dark pencil or pen.",
  tip: "Keep the four round marks in the corners clean and uncovered: the camera finds the page by them.",
};

export const PAPER_SHEETS_HELP = {
  title: "Paper answer sheets",
  summary: "For students with little internet: they answer an assignment on paper, and you read their sheets with a camera.",
  points: [
    "Questions answered by choosing go on the sheet. The page lists the ones that don't.",
    "The picture is read on your own device. It is never sent or kept.",
    "IS Quiz gives the marks, and the answers land in the same reports as work done online.",
    "Work a student has done online is never replaced by a paper sheet.",
  ],
};

export const WORD_PRACTICE_HOW: HowTo = {
  teacher: [
    "On your home page, under Start something, open Word lists and make a list. Type the words with their meanings, or paste them from a sheet.",
    "Record how each word sounds, if you can. A word you have not recorded is read by the device's own voice, where the device has one.",
    "Open Try it yourself on the list and do a practice the way your students will. Nothing is saved.",
    "On the Batches tab, give the list to your batches. On the Progress tab, see the words they miss most.",
  ],
  students: "Open Words to practise on the home page. Each practice is about ten words: meet a new word, match it to its meaning, then hear it, then spell it. "
    + "A word you miss comes back tomorrow, and a word you know comes back later.",
  tip: "Five to ten minutes on most days teaches more than one long session. Start with 10 to 20 words and add more each week.",
};

export const WORD_PRACTICE_HELP = {
  title: "Word practice",
  summary: "Words of a new language, a few minutes at a time. You make the list and give it to a class, and each student practises the words that are due for them.",
  points: [
    "A missing accent is \"Almost\": the right spelling is shown and the word comes back tomorrow.",
    "Grades 3 to 5 spell with letter tiles, and grades 6 to 12 type. Older students can ask for the tiles too.",
    "A student who cannot listen now can leave the listening out. Those words wait for the next practice.",
    "Nobody is ranked. A student sees only their own words, and what they type is not kept.",
    "It is not a mark: it never reaches the gradebook, mastery or a class town.",
    "For grades 3 to 12, in Spanish, French, English and Arabic.",
  ],
};

export const STORY_HOW: HowTo = {
  teacher: [
    "Open Create and choose Write a story. Write a page at a time: a title, a few lines, and a picture or a YouTube video if you like.",
    "Put a check question between pages to see who followed. You can also add a PDF: each of its pages becomes a page of the story.",
    "Choose Preview as a student and read it to the end. Nothing is saved.",
    "Publish it and assign it to a class, or make it a step of a course.",
  ],
  students: "Open the story from the home page and read down the page. Choose Continue for the next page. "
    + "The pages you have read stay above, and you can stop and go on later on another device.",
  tip: "Keep a page to one idea, and ask one question every three or four pages.",
};

export const STORY_HELP = {
  title: "Stories",
  summary: "Pages to read at your own pace, with pictures, videos and check questions between them. Each student reads alone, on any device.",
  points: [
    "Kindergarten to Grade 2 have larger words and a Read to me button.",
    "You see who finished and how many check questions were right. Finished means the last page was reached, not that a video was watched.",
    "A story without questions has no mark and sends nothing to the gradebook.",
    "Add a line of text to every video page: some schools block YouTube.",
  ],
};

export const COURSE_HOW: HowTo = {
  teacher: [
    "On your home page open Assignments and choose Make a course. Give it a name and choose the class.",
    "Add 2 to 10 steps: a story, a video, a document, a page to read, a quiz or an assignment already set. The up and down buttons change their order.",
    "Choose Save course. Every new step is set for the class together, with no due date.",
    "Choose Try the course to go through it as a student. Nothing is saved.",
  ],
  students: "Open My courses on the home page and choose Continue. It goes on with the next step, and each finished step gets a tick.",
  tip: "Start with something short to read or watch, and end with a quiz.",
};

export const COURSE_HELP = {
  title: "Courses",
  summary: "Stories, videos, documents and quizzes put in order for a class, so that everyone knows what comes next.",
  points: [
    "In order, a step opens only when the one before is finished.",
    "You see how many of the class finished each step. Students see only their own progress.",
    "Only signed-in students of the class do a course. Guests can't.",
    "If you change a story and publish it again, the course keeps the old version until you choose Use the new version.",
  ],
};

export const QUIZ_THEME_HOW: HowTo = {
  teacher: [
    "Open your quiz in the editor, find Theme and choose Add a theme.",
    "Choose a wall and a glow. The preview shows the class screen and a phone, and a colour that is too light is made darker.",
    "Add a picture for the class screen if you like. No photos of students: everyone in the room will see it.",
    "Choose Save the theme. When you host the quiz, its own theme is chosen under Skin, and you can pick another there.",
  ],
  students: "Join as always. Your phone shows the quiz's colours, and the picture is on the class screen only.",
  tip: "A calm picture with little detail in the middle keeps the question easy to read from the back of the room.",
};

export const QUIZ_THEME_HELP = {
  title: "A quiz's own theme",
  summary: "Two colours and a picture for one quiz, shown in its live games in place of your school's game background.",
  points: [
    "Your school's logo and name stay, and so do the answer colours and shapes.",
    "Students choose their own phone theme as before. A quiz's theme changes only the wall and the light.",
    "Quiet mode hides the picture, and a picture reveal shows only the colours.",
    "A copy of the quiz keeps its theme, and you can use a theme again in another quiz.",
    "A school admin can keep one look for every game in Brand settings.",
  ],
};
