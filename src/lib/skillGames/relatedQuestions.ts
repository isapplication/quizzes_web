import { blank, type EditorQuestion } from "@/lib/questionTypes";
import type { SkillGameName } from "./round";

/*
 * Five ready questions for each skill game, on the same skill asked in another way. A teacher adds them behind the game with one
 * press and may change every one of them. They are quiz content, like a teacher's own questions, so they are not translated.
 */

const choose = (text: string, choices: string[], right: number, explanation: string): EditorQuestion => ({ ...blank("QUIZ"), text, choices, correctIndexes: [right], timeLimitSeconds: 30, explanation });
const isTrue = (text: string, isRight: boolean, explanation: string): EditorQuestion => ({ ...blank("TRUE_FALSE"), text, correctIndexes: [isRight ? 0 : 1], timeLimitSeconds: 20, explanation });
const number = (text: string, answer: string, explanation: string): EditorQuestion => ({ ...blank("TYPE_ANSWER"), text, payload: { accept: [answer] }, timeLimitSeconds: 60, explanation });
const order = (text: string, items: string[], explanation: string): EditorQuestion => ({ ...blank("PUZZLE"), text, choices: items, timeLimitSeconds: 60, explanation });

export const RELATED_QUESTIONS: Record<SkillGameName, EditorQuestion[]> = {
  ANGLE_LAUNCH: [
    choose("Without wind, which angle sends a ball farthest over flat ground?", ["45°", "20°", "70°", "90°"], 0, "45° shares the speed evenly between up and forward."),
    isTrue("At the same speed, 30° and 60° land at the same distance on flat ground.", true, "Two angles that add up to 90° give the same distance."),
    choose("You keep the angle and use more speed. Where does the parcel land?", ["Nearer", "Farther away", "At the same place", "Straight below"], 1, "More speed carries it farther before it comes down."),
    number("A ball is fired at 25°. Which other angle lands at the same place?", "65", "25 + 65 = 90."),
    order("Put the angles in order, from the lowest flight to the highest.", ["15°", "35°", "55°", "80°"], "A steeper angle flies higher."),
  ],
  FRACTION_POUR: [
    choose("Which is the same as 1/2 + 1/4?", ["2/6", "1/6", "3/4", "2/4"], 2, "1/2 is 2/4, and 2/4 + 1/4 = 3/4."),
    isTrue("1/3 of a jar is more than 1/2 of the same jar.", false, "Three equal parts are each smaller than two equal parts."),
    number("How many 1/8 cups fill a whole jar?", "8", "Eight eighths make one whole."),
    choose("1/2 + 1/3 = ?", ["2/5", "1/6", "2/6", "5/6"], 3, "In sixths: 3/6 + 2/6 = 5/6."),
    order("Put the amounts in order, smallest first.", ["1/8", "1/4", "1/2", "3/4"], "In eighths they are 1, 2, 4 and 6."),
  ],
  SHAPE_CODE: [
    choose("A code has 3 places and 4 shapes, and a shape may come again. How many codes are there?", ["64", "12", "24", "7"], 0, "4 × 4 × 4 = 64."),
    isTrue("A try with no clue at all still helps.", true, "It rules out every shape in that try."),
    choose("Triangle, triangle, triangle gives one “right place” clue. What do you know?", ["There are three triangles", "There is one triangle", "There is no triangle", "The first tile is a triangle"], 1, "Only one of the three places holds a triangle, but not yet which one."),
    number("How many different codes have 2 places and 5 shapes?", "25", "5 × 5 = 25."),
    choose("What makes a clue easiest to understand?", ["Changing every tile", "Trying the same code again", "Changing one tile at a time", "Choosing tiles by luck"], 2, "When one thing changes, you know what caused the new clue."),
  ],
  LINE_HUNTER: [
    choose("In y = 2x + 3, where does the line cross the upright axis?", ["At 2", "At 5", "At 0", "At 3"], 3, "When x = 0, y = 3."),
    number("What is y when y = 3x − 1 and x = 4?", "11", "3 × 4 − 1 = 11."),
    isTrue("A line with a negative slope goes down from left to right.", true, "For each step to the right, y gets smaller."),
    choose("A line goes through (0, 1) and (2, 5). What is its slope?", ["2", "4", "1/2", "5"], 0, "It rises 4 while it goes 2 to the right: 4 ÷ 2 = 2."),
    order("Put the lines in order, flattest first.", ["y = x ÷ 2", "y = x", "y = 2x", "y = 5x"], "A larger slope is steeper."),
  ],
  ATOM_BUILDER: [
    choose("What decides which element an atom is?", ["The number of neutrons", "The number of protons", "The number of electrons", "Its size"], 1, "Every element has its own number of protons."),
    number("Carbon has 6 protons. How many neutrons does carbon-14 have?", "8", "14 − 6 = 8."),
    choose("An atom loses one electron. What is its charge?", ["1−", "0", "1+", "2+"], 2, "There is one more proton than there are electrons."),
    isTrue("Neutrons carry a negative charge.", false, "Neutrons have no charge. Electrons are negative."),
    order("Put the elements in order of protons, fewest first.", ["Hydrogen", "Helium", "Carbon", "Oxygen"], "They have 1, 2, 6 and 8 protons."),
  ],
  LOGIC_LAMP: [
    choose("A is on and B is off. Which gate gives off?", ["OR", "XOR", "NAND", "AND"], 3, "AND needs both sides on."),
    isTrue("XOR is on when both sides are on.", false, "XOR is on only when the two sides differ."),
    number("Three switches can each be on or off. How many settings are there?", "8", "2 × 2 × 2 = 8."),
    choose("A car beeps if the driver’s door or the back door is open. Which gate is that?", ["OR", "AND", "NAND", "XOR"], 0, "One open door is enough, and two also beep."),
    choose("Which gate always gives the opposite of AND?", ["OR", "NAND", "XOR", "No gate does"], 1, "NAND means “not AND”."),
  ],
  TIME_ORDER: [
    choose("Which came first?", ["The printing press", "The telephone", "The wheel", "Paper"], 2, "The wheel is about 5,500 years old."),
    isTrue("The year 300 BC came after the year 100 BC.", false, "BC years count down, so 300 BC is earlier."),
    choose("In which century is the year 1789?", ["The 17th century", "The 19th century", "The 178th century", "The 18th century"], 3, "1701 to 1800 is the 18th century."),
    number("How many years lie between 1903 and 1969?", "66", "1969 − 1903 = 66. That is from the first powered flight to the first people on the Moon."),
    order("Put the events in order, oldest first.", ["Magna Carta", "Columbus reaches the Americas", "French Revolution begins", "First World War begins"], "1215, 1492, 1789 and 1914."),
  ],
  WORD_BUILDER: [
    choose("“Port” means carry. What does “portable” mean?", ["Able to be carried", "A person who carries", "To carry again", "Not carried"], 0, "“Able” means able to be."),
    choose("Which beginning means before?", ["re", "pre", "ex", "trans"], 1, "As in preview: to see before."),
    isTrue("“Export” means to bring goods into a country.", false, "“Ex” means out, so goods go out."),
    choose("Which word means to say the opposite?", ["predict", "dictate", "contradict", "diction"], 2, "“Contra” means against and “dict” means say."),
    order("Put the parts in order to make a word that means carrying across.", ["trans", "port", "ation"], "Trans + port + ation = transportation."),
  ],
  COLOUR_LAB: [
    choose("Red light and green light together make…", ["Brown", "Purple", "Orange", "Yellow"], 3, "With light, equal red and green make yellow."),
    isTrue("Red, green and blue light together make black.", false, "Together at full strength they make white. No light is black."),
    choose("Which two lights make cyan, a blue-green?", ["Green and blue", "Red and blue", "Red and green", "Red and white"], 0, "Cyan has no red in it."),
    choose("Where are colours mixed from red, green and blue light?", ["In a paint box", "On a screen", "In crayons", "In a printer’s ink"], 1, "Screens shine; paint and ink take light away."),
    order("Red stays at full strength. Put the lights in order of how much green they have, least first.", ["Red", "Orange", "Yellow"], "Green goes from none, to half, to full."),
  ],
  BALANCE_SCALE: [
    number("x + 4 = 9. What is x?", "5", "Take 4 from both sides."),
    choose("2x + 3 = 11. What is the best first step?", ["Take 2 from both sides", "Add 3 to the left side", "Take 3 from both sides", "Share the right side by 2"], 2, "Then 2x = 8 is left, which can be shared."),
    isTrue("You may take 5 from the left side only, if you write it down.", false, "The scale tips. Do the same to both sides."),
    number("3x = 12. What is x?", "4", "Share both sides by 3."),
    order("Put the steps in order to solve 2x + 1 = 7.", ["2x + 1 = 7", "2x = 6", "x = 3"], "Take 1 from both sides, then share by 2."),
  ],
  COUNT_CUBES: [
    number("A box is 3 cubes long, 2 wide and 2 high. How many cubes fill it?", "12", "3 × 2 × 2 = 12."),
    isTrue("A column that is 4 cubes high hides cubes under its top cube.", true, "There are 3 cubes under the top one."),
    choose("Seen from above, a stack shows 5 squares. What do you know?", ["There are exactly 5 cubes", "There are fewer than 5 cubes", "It is 5 cubes high", "There are at least 5 cubes"], 3, "Every square is a column with one cube or more."),
    number("A big cube is 3 small cubes along each edge. How many small cubes is that?", "27", "3 × 3 × 3 = 27."),
    order("Put the boxes in order, smallest volume first.", ["2 × 2 × 2", "3 × 3 × 1", "5 × 2 × 1", "3 × 2 × 2"], "They hold 8, 9, 10 and 12 cubes."),
  ],
  CUBE_PATH: [
    choose("What does “Repeat 3 times: forward, turn right” do?", ["Goes forward 3 times and turns 3 times", "Goes forward 3 times and turns once", "Goes forward once and turns 3 times", "Goes forward and turns once"], 0, "Everything inside the repeat is done every time."),
    number("How many right turns bring you back to the way you first looked?", "4", "Four quarter turns make a full turn."),
    isTrue("The order of the cards does not matter if the cards are the same.", false, "Forward then turn ends in another place than turn then forward."),
    choose("The rover stops at card 4. What should you do first?", ["Start all over", "Look at what card 4 asks for", "Add more cards", "Take out card 1"], 1, "Finding the first wrong step is the heart of fixing code."),
    order("Put the work of a programmer in order.", ["Plan the steps", "Write the steps", "Run them", "Fix what went wrong"], "Then run again, until it works."),
  ],
};
