/**
 * Gaps 64 and 65, the interface in more languages and Arabic right to left. A small, dependency-free base: each language is a
 * set of messages with the same keys as English; the page's language and direction follow the reader's choice, kept in the
 * browser only. English is the fallback for anything missing, so a new language can grow one screen at a time. These texts were
 * written by Quiz's developers and should be read over by a native speaker of each language before a school relies on them.
 */
import { fr } from "./i18nFr";
import { pt } from "./i18nPt";
import { zh } from "./i18nZh";
import { studentAr, studentEn, studentEs, studentHi } from "./i18nStudent";

export type Locale = "en" | "fr" | "zh" | "pt" | "es" | "ar" | "hi";

/**
 * The languages that are written. Hindi ("hi") has words too but is left out for good (product owner, 2026-12-23).
 * Being here does not show a language to anyone: {@link SERVED} does.
 */
export const LOCALES: { code: Locale; name: string; dir: "ltr" | "rtl" }[] = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "fr", name: "Français", dir: "ltr" },
  { code: "zh", name: "中文", dir: "ltr" },
  { code: "pt", name: "Português", dir: "ltr" },
  { code: "es", name: "Español", dir: "ltr" },
  { code: "ar", name: "العربية", dir: "rtl" },
];

/** The languages a setting such as "en, fr, ar" turns on. English is always one of them; a code that is not written is left out. */
export function servedLocales(setting: string | undefined): typeof LOCALES {
  const wanted = (setting ?? "").toLowerCase().split(/[\s,]+/);
  return LOCALES.filter((l) => l.code === "en" || wanted.includes(l.code));
}

/**
 * The languages people get today: English only unless NEXT_PUBLIC_ISQUIZ_LANGUAGES names more when the site is built (product
 * owner, 2026-12-23: launch first, languages later). With one language no menu shows, a saved choice of another reads as none,
 * and the public site does not advertise languages.
 */
export const SERVED = servedLocales(process.env.NEXT_PUBLIC_ISQUIZ_LANGUAGES);

export const KEY = "qp:locale";

const en = {
  language: "Language",
  joinTitle: "Join a game",
  joinSubtitle: "Enter the PIN on your teacher's screen. No account needed.",
  gamePin: "Game PIN",
  enter: "Enter",
  looking: "Looking…",
  leave: "Leave",
  pinProblem: "A game PIN is 6 digits. Check the number on your teacher's screen.",
  join: "Join",
  joinGame: "Join the game",
  joining: "Joining…",
  nickname: "Your nickname",
  nicknameHint: "2 to 20 characters. Everyone in the game sees it.",
  suggestName: "Suggest a name",
  anotherPin: "Use another PIN",
  playingAs: "You're playing as {name}: your result is saved.",
  signInSchool: "Sign in through your school",
  keyboardNote: "Playing with a keyboard",
  ...studentEn,
};

export type Key = keyof typeof en;

const es: Record<Key, string> = {
  language: "Idioma",
  joinTitle: "Unirse a un juego",
  joinSubtitle: "Escribe el PIN que aparece en la pantalla de tu profesor. No necesitas cuenta.",
  gamePin: "PIN del juego",
  enter: "Entrar",
  looking: "Buscando…",
  leave: "Salir",
  pinProblem: "El PIN del juego tiene 6 dígitos. Mira el número en la pantalla de tu profesor.",
  join: "Unirse",
  joinGame: "Unirse al juego",
  joining: "Uniéndote…",
  nickname: "Tu apodo",
  nicknameHint: "De 2 a 20 caracteres. Todos en el juego lo verán.",
  suggestName: "Sugerir un nombre",
  anotherPin: "Usar otro PIN",
  playingAs: "Juegas como {name}: tu resultado se guarda.",
  signInSchool: "Inicia sesión con tu escuela",
  keyboardNote: "Jugar con el teclado",
  ...studentEs,
};

const ar: Record<Key, string> = {
  language: "اللغة",
  joinTitle: "الانضمام إلى لعبة",
  joinSubtitle: "اكتب الرمز الظاهر على شاشة معلمك. لا تحتاج إلى حساب.",
  gamePin: "رمز اللعبة",
  enter: "دخول",
  looking: "جارٍ البحث…",
  leave: "خروج",
  pinProblem: "رمز اللعبة مكوّن من 6 أرقام. تحقق من الرقم على شاشة معلمك.",
  join: "انضمام",
  joinGame: "انضم إلى اللعبة",
  joining: "جارٍ الانضمام…",
  nickname: "اسمك المستعار",
  nicknameHint: "من 2 إلى 20 حرفًا. سيراه جميع اللاعبين.",
  suggestName: "اقترح اسمًا",
  anotherPin: "استخدم رمزًا آخر",
  playingAs: "أنت تلعب باسم {name}: سيتم حفظ نتيجتك.",
  signInSchool: "سجّل الدخول عبر مدرستك",
  keyboardNote: "اللعب باستخدام لوحة المفاتيح",
  ...studentAr,
};

const hi: Record<Key, string> = {
  language: "भाषा",
  joinTitle: "खेल में शामिल हों",
  joinSubtitle: "अपने शिक्षक की स्क्रीन पर दिखा PIN लिखें। खाते की ज़रूरत नहीं है।",
  gamePin: "खेल का PIN",
  enter: "आगे बढ़ें",
  looking: "खोज रहे हैं…",
  leave: "बाहर निकलें",
  pinProblem: "खेल का PIN 6 अंकों का होता है। अपने शिक्षक की स्क्रीन पर नंबर देखें।",
  join: "शामिल हों",
  joinGame: "खेल में शामिल हों",
  joining: "शामिल हो रहे हैं…",
  nickname: "आपका उपनाम",
  nicknameHint: "2 से 20 अक्षर। खेल में सभी इसे देखेंगे।",
  suggestName: "नाम सुझाएँ",
  anotherPin: "दूसरा PIN इस्तेमाल करें",
  playingAs: "आप {name} के रूप में खेल रहे हैं: आपका परिणाम सहेजा जाएगा।",
  signInSchool: "अपने स्कूल से साइन इन करें",
  keyboardNote: "कीबोर्ड से खेलना",
  ...studentHi,
};

export const MESSAGES: Record<Locale, Record<Key, string>> = { en, fr, zh, pt, es, ar, hi };

/** The locale a stored value names ("es-MX" is Spanish); null when it is none we serve. */
export function parseLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const base = raw.toLowerCase().split(/[-_]/)[0];
  return SERVED.some((l) => l.code === base) ? (base as Locale) : null;
}

export function dirOf(locale: Locale): "ltr" | "rtl" {
  return LOCALES.find((l) => l.code === locale)?.dir ?? "ltr";
}

/** A message in this language, English where it has none; {name}-style placeholders are filled from {@code vars}. */
export function translate(locale: Locale, key: Key, vars: Record<string, string> = {}): string {
  const text = MESSAGES[locale]?.[key] || MESSAGES.en[key];
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? vars[name] : whole));
}

/** Keys a language lacks, so a gap in a translation is found by a test and not by a student. */
export function missingKeys(locale: Locale): Key[] {
  return (Object.keys(en) as Key[]).filter((k) => !MESSAGES[locale][k]);
}
