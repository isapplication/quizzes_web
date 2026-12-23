import type { SeasonalTheme } from "./types";

/**
 * The eight themes besides Product (called Stage in the console). Each dresses every page in the school's own colours:
 * theme/looks.css holds the walls, cards, buttons and answers, components/theme/LookScene.tsx draws the scene.
 */
const look = (id: SeasonalTheme["id"], label: string, about: string): SeasonalTheme => ({ id, label, about, vars: {}, decoration: "none", scene: true });

export const LOOKS: SeasonalTheme[] = [
  look("paper", "Pop-up book", "Cut-paper scenes that fold up. Lovely for younger grades."),
  look("blocks", "Building blocks", "A field of 3D blocks that ripples when touched."),
  look("glass", "Glass", "Frosted glass over floating colour. Calm and professional."),
  look("bold", "Bold", "Thick black lines and bright shapes that jump away."),
  look("arcade", "Arcade", "Pixel characters on a neon road."),
  look("clay", "Clay", "Soft, squashy shapes. Friendly for young children."),
  look("space", "Space", "Stars, planets and astronaut characters."),
  look("sketch", "Sketch", "Drawn by hand. The mouse is a crayon."),
];
