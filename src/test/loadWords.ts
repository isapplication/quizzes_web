import { LOCALES } from "../lib/i18n";
import { loadWords } from "../lib/say";

// The app downloads a language when a reader picks it; tests speak all of them from the start, staff words too.
await Promise.all(LOCALES.map((l) => loadWords(l.code, true)));
