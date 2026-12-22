/**
 * The prize pack items: the 20 the product owner approved, in 3 colours each (quiz-docs/docs/pack-items-preview.html). The
 * drawings, colours and glasses placement below are the preview's own, copied and not redrawn. Which student owns what, and
 * every draw, is the Quiz API's: its `PrizeCatalogue` must hold the same codes, rarities and colours (both are tested
 * against prize-catalogue.json). An item's code and the order of its colours are stored with its owners, so never change them.
 *
 * Unlike the characters, these have their own fixed colours. The three of an item differ in lightness and in pattern too
 * (plain, dots, stripes), so they can be told apart without colour.
 */
import type { Key } from "./i18n";
import type { Prize, Rarity } from "./prizes";

/** {@code fill}: the colour with its pattern; {@code plain}: the colour alone. */
type Draw = (fill: string, plain: string) => string;
interface Item { code: string; rarity: Rarity; slot: string; set: number; behind?: boolean; art: Draw }

/** Each set of three: light, middle, dark. {@code m}: the colour of its dots or stripes. */
const SETS: { code: string; h: string; m: string }[][] = [
  [{ code: "LEMON_YELLOW", h: "#ffd84d", m: "#1f1a17" }, { code: "OCEAN_BLUE", h: "#2f8fe0", m: "#ffffff" }, { code: "PLUM_PURPLE", h: "#5b2f8a", m: "#ffffff" }],
  [{ code: "MINT_GREEN", h: "#9be3c0", m: "#1f1a17" }, { code: "CORAL_RED", h: "#f0663f", m: "#ffffff" }, { code: "NAVY_BLUE", h: "#1f3a6b", m: "#ffffff" }],
  [{ code: "SKY_BLUE", h: "#a8dcf7", m: "#1f1a17" }, { code: "SUNSET_ORANGE", h: "#f39a1e", m: "#1f1a17" }, { code: "FOREST_GREEN", h: "#1f6b45", m: "#ffffff" }],
  [{ code: "LILAC", h: "#cbbcf4", m: "#1f1a17" }, { code: "TEAL", h: "#1a9a9a", m: "#ffffff" }, { code: "COCOA_BROWN", h: "#6a4630", m: "#ffffff" }],
  // The Sun pin's own
  [{ code: "LEMON_YELLOW", h: "#ffd84d", m: "#1f1a17" }, { code: "SUNSET_ORANGE", h: "#f39a1e", m: "#1f1a17" }, { code: "BRICK_RED", h: "#a8321f", m: "#ffffff" }],
];
const PATTERNS = ["plain", "dots", "stripes"] as const;

const O = `stroke="#1f1a17" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const OW = (w: number) => `stroke="#1f1a17" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const OT = `stroke="#1f1a17" stroke-width="1.4" stroke-linecap="round"`;
const star = (cx: number, cy: number, R: number, r: number, n = 5, rot = -90) => {let d="";for(let i=0;i<n*2;i++){const a=(rot+i*180/n)*Math.PI/180,rr=i%2?r:R;d+=(i?"L":"M")+(cx+rr*Math.cos(a)).toFixed(2)+" "+(cy+rr*Math.sin(a)).toFixed(2)+" ";}return d+"Z";};

/** M: the pattern fill, K: the plain colour, as in the preview. */
export const PRIZE_ITEMS: Item[] = [
  { code: "BEANIE", rarity: "COMMON", slot: "Head", set: 0, art: (M,K)=>`<path d="M16 22 Q14 8 32 8 Q50 8 48 22 Z" fill="${M}" ${O}/><rect x="13" y="18" width="38" height="8" rx="4" fill="${K}" ${O}/><path d="M20 19v6M26 19v6M32 19v6M38 19v6M44 19v6" ${OT} opacity=".45"/><circle cx="32" cy="6.5" r="4.2" fill="#fff" ${O}/>` },
  { code: "SPORTS_CAP", rarity: "COMMON", slot: "Head", set: 1, art: (M,K)=>`<path d="M16 22 Q14 6 32 6 Q50 6 48 22 Z" fill="${M}" ${O}/><path d="M42 19 Q60 16 62 24 Q50 27 42 23 Z" fill="${K}" ${O}/><circle cx="32" cy="6.6" r="2.4" fill="${K}" ${O}/>` },
  { code: "HEADBAND", rarity: "COMMON", slot: "Head", set: 2, art: (M,K)=>`<path d="M12 28 Q32 8 52 28" fill="none" stroke="#1f1a17" stroke-width="9" stroke-linecap="round"/><path d="M12 28 Q32 8 52 28" fill="none" stroke="${M}" stroke-width="5.4" stroke-linecap="round"/>` },
  { code: "PARTY_HAT", rarity: "COMMON", slot: "Head", set: 3, art: (M,K)=>`<path d="M19 23 L32 5 L45 23 Z" fill="${M}" ${O}/><path d="M18 23 H46" ${OW(3)}/><circle cx="32" cy="4.6" r="3.6" fill="#fff" ${O}/>` },
  { code: "ROUND_GLASSES", rarity: "COMMON", slot: "Face", set: 0, art: (M,K)=>`<circle cx="23" cy="34" r="8" fill="#fff" fill-opacity=".35"/><circle cx="41" cy="34" r="8" fill="#fff" fill-opacity=".35"/><circle cx="23" cy="34" r="8" fill="none" stroke="#1f1a17" stroke-width="6.4"/><circle cx="41" cy="34" r="8" fill="none" stroke="#1f1a17" stroke-width="6.4"/><circle cx="23" cy="34" r="8" fill="none" stroke="${M}" stroke-width="3.6"/><circle cx="41" cy="34" r="8" fill="none" stroke="${M}" stroke-width="3.6"/><path d="M31 33 Q32 31 33 33" fill="none" ${O}/><path d="M14 33 L9 31 M50 33 L55 31" fill="none" ${O}/>` },
  { code: "MEDAL", rarity: "COMMON", slot: "Corner", set: 1, art: (M,K)=>`<path d="M41 33 L50 51 L59 33 Z" fill="${K}" ${O}/><circle cx="50" cy="54" r="9" fill="${M}" ${O}/><circle cx="50" cy="54" r="4.2" fill="#fff" ${OW(1.6)}/>` },
  { code: "FLOWER", rarity: "COMMON", slot: "Head", set: 2, art: (M,K)=>{let s="";for(let i=0;i<5;i++){const a=(-90+i*72)*Math.PI/180;s+=`<circle cx="${(47+6.2*Math.cos(a)).toFixed(1)}" cy="${(13+6.2*Math.sin(a)).toFixed(1)}" r="5.2" fill="${M}" ${O}/>`;}return s+`<circle cx="47" cy="13" r="3.6" fill="#f7b924" ${O}/>`;} },
  { code: "BOOK", rarity: "COMMON", slot: "Held", set: 3, art: (M,K)=>`<rect x="3" y="40" width="23" height="22" rx="2.4" fill="${M}" ${O}/><rect x="3" y="40" width="6" height="22" rx="2" fill="${K}" ${O}/><path d="M9 58 H26 V62 H9Z" fill="#fff" ${OW(1.4)}/><path d="M13 47 H22 M13 51 H20" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>` },
  { code: "STAR_GLASSES", rarity: "UNCOMMON", slot: "Face", set: 0, art: (M,K)=>`<path d="${star(21.5,34,11.5,6)}" fill="#fff" fill-opacity=".55" stroke="#1f1a17" stroke-width="7" stroke-linejoin="round"/><path d="${star(42.5,34,11.5,6)}" fill="#fff" fill-opacity=".55" stroke="#1f1a17" stroke-width="7" stroke-linejoin="round"/><path d="M31 34 H33" stroke="#1f1a17" stroke-width="3" stroke-linecap="round"/><path d="${star(21.5,34,11.5,6)}" fill="none" stroke="${M}" stroke-width="3.4" stroke-linejoin="round"/><path d="${star(42.5,34,11.5,6)}" fill="none" stroke="${M}" stroke-width="3.4" stroke-linejoin="round"/>` },
  { code: "RIBBON_ROSETTE", rarity: "UNCOMMON", slot: "Corner", set: 1, art: (M,K)=>{let s=`<path d="M46 52 L42 63 L48 60.5 Z" fill="${K}" ${O}/><path d="M54 52 L58 63 L52 60.5 Z" fill="${K}" ${O}/>`;for(let i=0;i<9;i++){const a=i*40*Math.PI/180;s+=`<circle cx="${(50+7.2*Math.cos(a)).toFixed(1)}" cy="${(48+7.2*Math.sin(a)).toFixed(1)}" r="3.4" fill="${K}" ${O}/>`;}return s+`<circle cx="50" cy="48" r="7.2" fill="${M}" ${O}/><circle cx="50" cy="48" r="2.6" fill="#fff" ${OW(1.4)}/>`;} },
  { code: "BALLOONS", rarity: "UNCOMMON", slot: "Back", set: 2, art: (M,K)=>`<path d="M47 22 L52 46 M58 26 L52 46" fill="none" ${OT}/><ellipse cx="46" cy="13" rx="7" ry="9" fill="${M}" ${O}/><path d="M44 22.6 L46 25 L48.4 22.6" fill="${K}" ${OW(1.4)}/><ellipse cx="58" cy="18" rx="6" ry="8" fill="${K}" ${O}/><path d="M56.2 26 L58 28.2 L60 26" fill="${K}" ${OW(1.4)}/><path d="M50 14 q-1 -3 2 -5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>` },
  { code: "PENCIL", rarity: "UNCOMMON", slot: "Held", set: 3, art: (M,K)=>`<g transform="translate(8 62) rotate(-75)"><path d="M0 -4.5 H4 V4.5 H0Z" fill="#f4a3b0" ${O}/><path d="M4 -4.5 H7 V4.5 H4Z" fill="#c9ced6" ${O}/><path d="M7 -4.5 H26 V4.5 H7Z" fill="${M}" ${O}/><path d="M26 -4.5 L34 0 L26 4.5 Z" fill="#f2d1a3" ${O}/><path d="M31.4 -1.4 L34 0 L31.4 1.4Z" fill="#1f1a17"/></g>` },
  { code: "PAINTBRUSH", rarity: "UNCOMMON", slot: "Held", set: 0, art: (M,K)=>`<g transform="translate(57 62) rotate(-105)"><path d="M0 -2.8 H16 V2.8 H0Z" fill="${M}" ${O}/><path d="M16 -4.2 H22 V4.2 H16Z" fill="#c9ced6" ${O}/><path d="M22 -4.2 Q34 -7.5 36 0 Q34 7.5 22 4.2 Z" fill="${K}" ${O}/></g>` },
  { code: "HEADPHONES", rarity: "UNCOMMON", slot: "Head", set: 1, art: (M,K)=>`<path d="M12 36 Q11 7 32 7 Q53 7 52 36" fill="none" stroke="#1f1a17" stroke-width="6" stroke-linecap="round"/><path d="M12 36 Q11 7 32 7 Q53 7 52 36" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><rect x="5" y="28" width="11" height="17" rx="4.5" fill="${M}" ${O}/><rect x="48" y="28" width="11" height="17" rx="4.5" fill="${M}" ${O}/>` },
  { code: "SUN_PIN", rarity: "UNCOMMON", slot: "Corner", set: 4, art: (M,K)=>{let s="";for(let i=0;i<8;i++){const a=i*45*Math.PI/180;s+=`<path d="M${(50+8.8*Math.cos(a)).toFixed(1)} ${(50+8.8*Math.sin(a)).toFixed(1)} L${(50+12.2*Math.cos(a)).toFixed(1)} ${(50+12.2*Math.sin(a)).toFixed(1)}" fill="none" stroke="#1f1a17" stroke-width="4.6" stroke-linecap="round"/>`;}s+=s.replace(/#1f1a17/g,K).replace(/4\.6/g,"1.9");return s+`<circle cx="50" cy="50" r="7" fill="${M}" ${O}/>`;} },
  { code: "PAPER_PLANE", rarity: "UNCOMMON", slot: "Companion", set: 3, art: (M,K)=>`<path d="M34 43 L63 33 L55 62 L48 51 Z" fill="${M}" ${O}/><path d="M48 51 L63 33 L47.5 61 Z" fill="#fff" ${O}/>` },
  { code: "LITTLE_WINGS", rarity: "RARE", slot: "Back", set: 0, behind: true, art: (M,K)=>{let w="";[-62,-40,-18].forEach(a=>{w+=`<g transform="translate(17 50) rotate(${a})"><ellipse cx="0" cy="-12" rx="4.8" ry="12.5" fill="${M}" ${O}/></g>`;});return w+`<g transform="translate(64 0) scale(-1 1)">${w}</g>`;} },
  { code: "LITTLE_ROBOT", rarity: "RARE", slot: "Companion", set: 1, art: (M,K)=>`<g transform="translate(3 3)"><path d="M47 40 V34" fill="none" stroke="#1f1a17" stroke-width="2.4" stroke-linecap="round"/><circle cx="47" cy="32" r="3.6" fill="#f7b924" ${O}/><rect x="31" y="47" width="5" height="8" rx="1.5" fill="${K}" ${O}/><rect x="58" y="47" width="5" height="8" rx="1.5" fill="${K}" ${O}/><rect x="35" y="39" width="24" height="21" rx="5" fill="${M}" ${O}/><circle cx="42.4" cy="49" r="4.8" fill="#fff" ${OW(1.6)}/><circle cx="51.6" cy="49" r="4.8" fill="#fff" ${OW(1.6)}/><circle cx="43" cy="49.4" r="2.2" fill="#1f1a17"/><circle cx="52.2" cy="49.4" r="2.2" fill="#1f1a17"/></g>` },
  { code: "TELESCOPE", rarity: "RARE", slot: "Held", set: 2, art: (M,K)=>`<path d="M51 48 L43 62 M51 48 L51 62 M51 48 L59 62" fill="none" ${O}/><g transform="translate(51 45) rotate(-42)"><path d="M-14 -2.6 H-8 V2.6 H-14Z" fill="#c9ced6" ${O}/><path d="M-8 -4.4 H2 V4.4 H-8Z" fill="${K}" ${O}/><path d="M2 -6.6 H13 V6.6 H2Z" fill="${M}" ${O}/><path d="M13 -7.6 H16 V7.6 H13Z" fill="#bfe6f7" ${O}/></g>` },
  { code: "SMALL_CLOUD", rarity: "RARE", slot: "Companion", set: 3, art: (M,K)=>`<path d="M38 24 Q31 24 33 17 Q35 11 41 13 Q43 5 51 7 Q58 6 58 13 Q64 14 62 20 Q61 24 56 24 Z" fill="${M}" ${O}/><path d="M47 19.5 q2.4 2 4.8 0" fill="none" ${OT}/>` },
];

/** Eye height and half the distance between the eyes, by character. Whale, Turtle and Hedgehog are drawn from the side with one eye. */
const EYES: Record<string, [number, number]> = {Cat:[33,8.5],Dog:[31,8.5],Fox:[33,8.5],Bear:[31,9],Panda:[33,10],Rabbit:[37,8.5],Mouse:[34,8],Owl:[31,11],Penguin:[27,8],Frog:[20,13],Pig:[30,9],Lion:[32,8],Tiger:[32,8.5],Monkey:[31,7],Koala:[33,9],Elephant:[28,8.5],Octopus:[30,8.5],Chick:[32,9],Sloth:[34,12],Wolf:[32,8.5],Deer:[32,8]};

const GHOST = `<circle cx="32" cy="36" r="21" fill="#e9edf3" stroke="#cdd5e0" stroke-width="2"/><circle cx="23.5" cy="34" r="2" fill="#b9c3d3"/><circle cx="40.5" cy="34" r="2" fill="#b9c3d3"/>`;

function find(key: string | null | undefined): { item: Item; colour: number } | null {
  const [code, colour, rest] = (key ?? "").split(":");
  const item = PRIZE_ITEMS.find((i) => i.code === code);
  return item && rest === undefined && /^[123]$/.test(colour ?? "") ? { item, colour: Number(colour) } : null;
}

/** The colours of an item, by code, colour 1 first. */
export function colourCodes(item: Item): string[] {
  return SETS[item.set].map((c) => c.code);
}

/** Whether this is a pair of glasses that this character, drawn from the side, cannot wear. */
export function cannotWear(key: string | null | undefined, characterName: string): boolean {
  return find(key)?.item.slot === "Face" && !EYES[characterName];
}

export interface PrizeLayers { defs: string; behind: string; front: string }

/**
 * The SVG of an item for a 64 by 64 box: its pattern, what goes behind the character and what goes in front. It is built only
 * from the constants in this file. {@code uid}: different for every picture on the page, as an SVG pattern is found by its id
 * across the whole page. {@code characterName}: puts glasses on this character's eyes, or leaves them off when they cannot
 * fit; null draws the item on its own. Null for no item or an unknown key.
 */
export function prizeLayers(key: string | null | undefined, uid: string, characterName: string | null): PrizeLayers | null {
  const found = find(key);
  if (!found || (characterName !== null && cannotWear(key, characterName))) return null;
  const { item, colour } = found;
  const { h, m } = SETS[item.set][colour - 1];
  const kind = PATTERNS[colour - 1];
  const id = "pt" + uid.replace(/\W/g, "_");
  let inner = `<rect width="8" height="8" fill="${h}"/>`;
  if (kind === "dots") inner += `<circle cx="2" cy="2" r="1.5" fill="${m}" opacity=".85"/><circle cx="6" cy="6" r="1.5" fill="${m}" opacity=".85"/>`;
  if (kind === "stripes") inner += `<rect width="8" height="2.8" fill="${m}" opacity=".85"/>`;
  const turned = kind === "stripes" ? ` patternTransform="rotate(45)"` : "";
  let art = item.art(`url(#${id})`, h);
  if (item.slot === "Face" && characterName !== null) {
    const [y, dx] = EYES[characterName];
    const scale = Math.min(1.5, Math.max(0.8, dx / 9));
    art = `<g transform="translate(32 ${y}) scale(${scale.toFixed(3)}) translate(-32 -34)">${art}</g>`;
  }
  return {
    defs: `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"${turned}>${inner}</pattern>`,
    behind: item.behind ? art : "", front: item.behind ? "" : art,
  };
}

/** The grey head an item is shown on when it is shown by itself, as in the preview. */
export const PLAIN_HEAD = GHOST;

type T = (key: Key, vars?: Record<string, string>) => string;

/** "Telescope, Ocean blue": the colour is written as well as shown. */
export function prizeName(p: Pick<Prize, "code" | "colour">, t: T): string {
  const item = PRIZE_ITEMS.find((i) => i.code === p.code);
  if (!item) return p.code;
  return t("prizeItem", { name: t(("prize_" + item.code) as Key), colour: t(("colour_" + SETS[item.set][p.colour - 1].code) as Key) });
}

/** The name of a worn item from its key ("TELESCOPE:2"); null for any other key. */
export function prizeNameOfKey(key: string | null | undefined, t: T): string | null {
  const found = find(key);
  return found && prizeName({ code: found.item.code, colour: found.colour }, t);
}
