import type { SkillGameName } from "@/lib/skillGames/round";
import type { SkillKit } from "../kit";
import { angleLaunch } from "./AngleLaunch";
import { atomBuilder } from "./AtomBuilder";
import { balanceScale } from "./BalanceScale";
import { colourLab } from "./ColourLab";
import { countCubes } from "./CountCubes";
import { cubePath } from "./CubePath";
import { fractionPour } from "./FractionPour";
import { lineHunter } from "./LineHunter";
import { logicLamp } from "./LogicLamp";
import { shapeCode } from "./ShapeCode";
import { timeOrder } from "./TimeOrder";
import { wordBuilder } from "./WordBuilder";

const KITS = {
  SHAPE_CODE: shapeCode, FRACTION_POUR: fractionPour, LINE_HUNTER: lineHunter, ATOM_BUILDER: atomBuilder, LOGIC_LAMP: logicLamp, TIME_ORDER: timeOrder,
  WORD_BUILDER: wordBuilder, COLOUR_LAB: colourLab, BALANCE_SCALE: balanceScale, ANGLE_LAUNCH: angleLaunch, COUNT_CUBES: countCubes, CUBE_PATH: cubePath,
} satisfies Record<SkillGameName, unknown>;

/** The kit of a game. The level and the server's answers belong to the same game, so their shapes fit the kit's own. */
export const kitOf = (name: SkillGameName) => KITS[name] as unknown as SkillKit<unknown, unknown, unknown>;
