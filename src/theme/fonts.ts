import { Archivo_Black, Chakra_Petch, Fredoka, Gabarito, Patrick_Hand, Pixelify_Sans, Rubik } from "next/font/google";

/*
 * The heading faces of the themes (theme/looks.css --lk-head). Bundled with the app like every other font here, and not
 * preloaded: a browser fetches only the one its theme uses. Text keeps the app's own face, which is easier to read small.
 */
const gabarito = Gabarito({ subsets: ["latin", "latin-ext"], variable: "--font-gabarito", display: "swap", preload: false });
const rubik = Rubik({ subsets: ["latin", "latin-ext"], variable: "--font-rubik", display: "swap", preload: false });
const archivo = Archivo_Black({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-archivo", display: "swap", preload: false });
const pixel = Pixelify_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-pixel", display: "swap", preload: false });
const clay = Fredoka({ subsets: ["latin", "latin-ext"], variable: "--font-clay", display: "swap", preload: false });
const space = Chakra_Petch({ weight: ["600", "700"], subsets: ["latin", "latin-ext"], variable: "--font-space", display: "swap", preload: false });
const hand = Patrick_Hand({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-hand", display: "swap", preload: false });

export const THEME_FONTS = [gabarito, rubik, archivo, pixel, clay, space, hand].map((f) => f.variable).join(" ");
