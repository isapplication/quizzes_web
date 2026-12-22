import { ARCADE_GAMES } from "./arcade";
import { STEP_THEMES } from "./build";

/** One thing the product does not do yet, as the public site says it. */
export interface RoadmapItem { title: string; text: string }

/** The first five (skyline, vault, climb, market, tower) have screens of their own; the rest are STEP_THEMES. */
const BUILD_THEME_COUNT = 5 + Object.keys(STEP_THEMES).length;

/**
 * The games still to come: more of what already works, rather than new machinery. The games page's "Coming soon" and the
 * roadmap page both draw this list, so one cannot promise what the other knows is built. Everything here must be
 * genuinely unbuilt: check src/lib for a module that already does it before adding an item.
 */
export const GAME_ROADMAP: RoadmapItem[] = [
  {
    title: "Holiday and end-of-term events",
    text: "Challenges timed to the school calendar, with their own rewards. The monthly challenge and its picture themes are built; tying them to dates is not.",
  },
  {
    title: "More arcade games",
    text: `Tower defence, a runner, a puzzle. ${ARCADE_GAMES.length} themes run on the Arcade engine today: Oasis, Pearl dive and Caravan.`,
  },
  {
    title: "More to build together",
    text: `New goals for Build Together, beyond the ${BUILD_THEME_COUNT} a class can already choose, from a skyline to a coral reef.`,
  },
];
