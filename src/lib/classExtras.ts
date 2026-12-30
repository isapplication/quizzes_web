/**
 * What a class earns in IStopia: a finished building gives every student of the class one thing to wear. The Quiz API gives
 * them and decides who has which; this file only holds the words. The drawings are in classExtraArt.ts.
 */
import { PLOTS, townStyle } from "./classTown";
import { english, type Phrase, type Say } from "./say";

/** One extra on a student's own list. {@code earnedAt}: when they got it, or null while their class can still earn it. */
export interface ClassExtra { key: string; name: string; area: string; earnedAt: string | null }

/** The extra each subject's building gives. The keys and names must match the API's list (`AvatarItems.CLASS_EXTRAS`). */
const EXTRA_OF_AREA: Record<(typeof PLOTS)[number]["area"], { key: string; name: Phrase }> = {
  Science: { key: "STAR_SCARF", name: "Star-map scarf" },
  Math: { key: "POCKET_WATCH", name: "Pocket watch" },
  ELA: { key: "QUILL", name: "Quill" },
  "Computer Science & AI": { key: "LITTLE_ANTENNA", name: "Little antenna" },
  Arts: { key: "CURTAIN_CAPE", name: "Curtain cape" },
  Other: { key: "TOWN_KEY", name: "Town key" },
  "Business & Finance": { key: "SHOP_APRON", name: "Shop apron" },
  "Social Studies": { key: "LANTERN", name: "Lantern" },
  "Health & PE": { key: "WHISTLE", name: "Whistle" },
  "World Languages": { key: "WOVEN_SASH", name: "Woven sash" },
  "Career & Technical": { key: "TOOL_BELT", name: "Tool belt" },
};
export const extraOf = (area: (typeof PLOTS)[number]["area"]) => EXTRA_OF_AREA[area];

/** A name inside a sentence: "the clock tower" in English; the other languages put names after a colon, so they keep theirs. */
const inSentence = (name: string, say: Say) => (say.tag === undefined ? name.toLowerCase() : name);

const buildingOf = (area: string, say: Say) => inSentence(say.known(PLOTS.find((p) => p.area === area)?.name ?? area), say);

/** Under an extra's name on My avatar: what earned it, or what will. */
export function extraLine(extra: ClassExtra, grade: number | null, say: Say = english): string {
  const building = buildingOf(extra.area, say);
  switch (townStyle(grade)) {
    case "little": return say(extra.earnedAt ? "Your class built the {building}!" : "Build the {building} together.", { building });
    case "middle": return say(extra.earnedAt ? "Your class built the {building}." : "Your class earns this by building the {building}.", { building });
    case "senior": return say(extra.earnedAt ? "Earned by your class in {subject}." : "Your class earns this in {subject}.", { subject: say.known(extra.area) });
  }
}

/** The one line that tells a student about extras they have not been told of. */
export function extraNews(fresh: ClassExtra[], grade: number | null, say: Say = english): string {
  if (fresh.length > 1) {
    const items = new Intl.ListFormat(say.tag ?? "en").format(fresh.map((e) => inSentence(say.known(e.name), say)));
    return say("Your class has new things to wear: {items}.", { items });
  }
  const [{ name, area }] = fresh;
  return say(townStyle(grade) === "little" ? "Your class built the {building}! You can all wear the {item}." : "Your class finished the {building}. You can all wear the {item}.",
    { building: buildingOf(area, say), item: inSentence(say.known(name), say) });
}

/** {@code status}: "waiting" for a student whose class has the building but who joined after its last count. */
export function extraOfBuilding(area: (typeof PLOTS)[number]["area"], status: "earned" | "waiting" | "locked", say: Say = english): string {
  const item = inSentence(say(EXTRA_OF_AREA[area].name), say);
  if (status === "earned") return say("Your class earned the {item}.", { item });
  if (status === "waiting") return say("You get the {item} after your class's next game or homework.", { item });
  return say("When it is built, everyone in the class gets the {item}.", { item });
}

const NEWS_DAYS = 30;

/** The extras to tell a student about: earned lately, and not told of before on this device. */
export function freshExtras(extras: ClassExtra[], told: string[], now: Date): ClassExtra[] {
  const from = now.getTime() - NEWS_DAYS * 24 * 60 * 60 * 1000;
  return extras.filter((e) => e.earnedAt !== null && new Date(e.earnedAt).getTime() >= from && !told.includes(e.key));
}
