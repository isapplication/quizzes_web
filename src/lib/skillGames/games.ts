import type { Phrase } from "@/lib/say";
import type { SkillGameName } from "./round";

/** How a skill game is named and explained. All of it is on a student's phone, so the words are in words/. */
export interface SkillGameText {
  title: Phrase;
  /** What a learner practises, for the teacher who chooses and for the result. */
  practises: Phrase;
  /** How to play, in the order things happen. The marks are explained once, for all games. */
  steps: Phrase[];
}

export const SKILL_GAMES: Record<SkillGameName, SkillGameText> = {
  SHAPE_CODE: {
    title: "Shape code", practises: "Working out a rule from clues",
    steps: ["A secret row of shapes locks the chest. Fill your row with shapes, then try the code.",
      "The clues say how many shapes are in the right place, and how many are right but in the wrong place.",
      "The clues do not say which shape they are about. Compare your tries to work it out."],
  },
  FRACTION_POUR: {
    title: "Fraction pour", practises: "Adding fractions",
    steps: ["The line on the jar shows how much juice is needed. Press a cup to pour it into the jar.",
      "The jar and the cups are equally wide, so you can compare their heights.",
      "Too much juice? Pour the last one out and try another way."],
  },
  LINE_HUNTER: {
    title: "Line hunter", practises: "Slope and start height of a line",
    steps: ["Set the slope and the start height so that one line goes through all the gems.",
      "The slope is how far the line goes up for each step across. The start height is where it crosses the middle.",
      "Draw the line. The gems it goes through light up."],
  },
  ATOM_BUILDER: {
    title: "Atom builder", practises: "Protons, neutrons and electrons",
    steps: ["Add protons, neutrons and electrons with + and take them away with −.",
      "Protons make the element. Protons and neutrons together make the mass.",
      "With no charge there are as many electrons as protons."],
  },
  LOGIC_LAMP: {
    title: "Logic lamp", practises: "AND, OR, XOR and NAND",
    steps: ["The table shows when the lamp should be on. Choose the gates that make it so.",
      "Turn the switches to see what your lamp does.",
      "Test the lamp. Every setting is tried, one after the other."],
  },
  TIME_ORDER: {
    title: "Time order", practises: "Putting events in order",
    steps: ["Put the boards in order, the oldest at the top.",
      "Choose a board, then move it up or down.",
      "Check the order. The dates show when it is right."],
  },
  WORD_BUILDER: {
    title: "Word builder", practises: "Word parts and their meaning",
    steps: ["Read the meaning. Choose a beginning, a root and an ending that make this word.",
      "Think of other words with the same part: what do they share?",
      "Check the word. The bell rings when it is right."],
  },
  COLOUR_LAB: {
    title: "Colour lab", practises: "Mixing red, green and blue light",
    steps: ["Make your light look the same as the light beside it.",
      "Light adds up: more light is brighter, and red, green and blue together make white.",
      "Hard to see the difference? Show the numbers."],
  },
  BALANCE_SCALE: {
    title: "Balance the scale", practises: "Solving equations",
    steps: ["Every sack marked x has the same secret weight. Every iron weighs 1.",
      "Take things off, but always do the same to both sides, so that the scale stays level.",
      "When you know what one sack weighs, set the number and check it."],
  },
  ANGLE_LAUNCH: {
    title: "Angle launch", practises: "Angles, speed and distance",
    steps: ["Set the angle so that the parcel lands on the mat. On some levels you also choose the speed.",
      "The dots show the first part of the way.",
      "Change one thing at a time and compare where the parcel lands."],
  },
  COUNT_CUBES: {
    title: "Count the cubes", practises: "Seeing solid shapes from every side",
    steps: ["Turn the stack to see it from every side, or look from above.",
      "A cube never floats: every high cube stands on others, even if you can't see them.",
      "Set your number and check it. Then the layers show their counts."],
  },
  CUBE_PATH: {
    title: "Cube path", practises: "Planning steps in order",
    steps: ["Add cards to lead the rover to the flag. It must pick up every star on the way.",
      "Forward goes to the next block of the same height. Jump goes one step up or down. A turn does not move the rover.",
      "Repeat does every card after it again. Run plays your list, and says which card stopped the rover."],
  },
};
