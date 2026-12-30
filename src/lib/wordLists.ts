import { english, type Say } from "./say";

/** Language learning: a teacher's word lists, as the Quiz API sends them (WordLists). */
export interface WordLanguage {
  code: string;
  rightToLeft: boolean;
  /** Letters most keyboards hide, offered as buttons under a spelling box. */
  extraLetters: string[];
}

export interface WordListSummary {
  wordListId: string;
  title: string;
  language: string;
  meaningLanguage: string;
  ownerName: string;
  canEdit: boolean;
  words: number;
  withoutRecording: number;
  classes: string[];
}

export interface WordListOverview {
  lists: WordListSummary[];
  languages: WordLanguage[];
  meaningLanguages: string[];
}

export interface ListWord {
  wordId: string;
  word: string;
  meaning: string;
  alsoAccept: string[];
  audioId: string | null;
  /** Null when there is no recording, or its file was removed. */
  audioUrl: string | null;
  pictureId: string | null;
  pictureUrl: string | null;
}

export interface ListClass {
  classGroupId: string;
  code: string;
  name: string;
  given: boolean;
  tooYoung: boolean;
}

export interface WordListDetail {
  wordListId: string;
  title: string;
  language: WordLanguage;
  meaningLanguage: string;
  ownerName: string;
  canEdit: boolean;
  words: ListWord[];
  classes: ListClass[];
}

/** What a class knows of a list; the three counts of a word add up to the class. */
export interface ClassProgress {
  classCode: string;
  className: string;
  words: { wordId: string; word: string; meaning: string; known: number; learning: number; notMet: number; missed: number }[];
  students: { userId: string; name: string; known: number; learning: number; lastPractised: string | null }[];
}

/** The limits the server holds (WordLists.java). */
export const MAX_WORDS = 200;
export const MAX_WORD = 60;
export const MAX_MEANING = 120;
export const MAX_TITLE = 120;
export const MAX_ALSO_ACCEPT = 5;
export const MAX_RECORDING_SECONDS = 10;

export const WORD_LISTS = "/api/v1/word-lists";

/** One row of the editor. {@code wordId} is null until it is saved; {@code key} tells rows apart before that. */
export interface WordRow {
  key: string;
  wordId: string | null;
  word: string;
  meaning: string;
  /** Other accepted spellings as the teacher types them, with commas between. */
  alsoAccept: string;
  audioId: string | null;
  audioUrl: string | null;
  pictureId: string | null;
  pictureUrl: string | null;
}

let rowsMade = 0;

export function newRow(word = "", meaning = ""): WordRow {
  return { key: "new-" + ++rowsMade, wordId: null, word, meaning, alsoAccept: "", audioId: null, audioUrl: null, pictureId: null, pictureUrl: null };
}

export function rowOf(word: ListWord): WordRow {
  return { ...word, key: word.wordId, alsoAccept: word.alsoAccept.join(", ") };
}

/** What is sent to save the list. Empty rows are left out; {@code removedWordIds} are the only words taken away. */
export function draftOf(title: string, language: string, meaningLanguage: string, rows: WordRow[], removedWordIds: string[], keepFlagged = false) {
  return {
    title, language, meaningLanguage, removedWordIds, keepFlagged,
    words: rows.filter((row) => !isEmpty(row)).map((row) => ({
      wordId: row.wordId, word: row.word, meaning: row.meaning, audioId: row.audioId, pictureId: row.pictureId,
      alsoAccept: spellingsIn(row.alsoAccept),
    })),
  };
}

const spellingsIn = (typed: string) => typed.split(/[,،]/).map((spelling) => spelling.trim()).filter(Boolean);

const isEmpty = (row: WordRow) => row.wordId === null && !row.word.trim() && !row.meaning.trim();

/** The first row that cannot be saved yet, with the reason; null when all can. */
export function rowProblem(rows: WordRow[], say: Say = english): { key: string; message: string } | null {
  for (const row of rows) {
    if (isEmpty(row)) continue;
    if (!row.word.trim()) return { key: row.key, message: say("Type the word for “{meaning}”.", { meaning: row.meaning.trim() }) };
    if (!row.meaning.trim()) return { key: row.key, message: say("Type what “{word}” means.", { word: row.word.trim() }) };
    if (draftOf("", "", "", [row], []).words[0].alsoAccept.length > MAX_ALSO_ACCEPT) {
      return { key: row.key, message: say("“{word}” can have up to {n} other accepted spellings.", { word: row.word.trim(), n: MAX_ALSO_ACCEPT }) };
    }
  }
  return null;
}

/** A pasted line that could not be used, and why. */
export interface UnreadLine {
  line: number;
  text: string;
  reason: string;
}

/**
 * Reads pasted words: one on each line, the word first and then its meaning, with a comma between them or as two columns
 * from a spreadsheet. A line that cannot be read is given back with the reason; the others are still used.
 */
export function readPasted(text: string, existing: WordRow[], say: Say = english): { rows: WordRow[]; unread: UnreadLine[] } {
  const rows: WordRow[] = [];
  const unread: UnreadLine[] = [];
  const sameWord = (word: string, meaning: string) => (word.trim() + "\t" + meaning.trim()).toLocaleLowerCase();
  const already = new Set(existing.map((row) => sameWord(row.word, row.meaning)));
  let room = MAX_WORDS - existing.filter((row) => !isEmpty(row)).length;
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    if (!raw.trim()) return;
    const [word, meaning] = splitLine(raw);
    const reason = !word || !meaning ? say("Put a comma between the word and its meaning.")
      : [...word].length > MAX_WORD ? say("The word is longer than {n} characters.", { n: MAX_WORD })
      : [...meaning].length > MAX_MEANING ? say("The meaning is longer than {n} characters.", { n: MAX_MEANING })
      : already.has(sameWord(word, meaning)) ? say("This word is already in the list.")
      : room <= 0 ? say("The list is full: it holds {n} words.", { n: MAX_WORDS }) : null;
    if (reason) {
      unread.push({ line: i + 1, text: raw.trim(), reason });
      return;
    }
    already.add(sameWord(word, meaning));
    room--;
    rows.push(newRow(word, meaning));
  });
  return { rows, unread };
}

/** Everything after the first comma is the meaning: "casa, house, home" is one word with two English ones. */
function splitLine(raw: string): [string, string] {
  if (raw.includes("\t")) {
    const cells = raw.split("\t").map((cell) => cell.trim()).filter(Boolean);
    return [cells[0] ?? "", cells[1] ?? ""];
  }
  const comma = raw.search(/[,،，]/);
  return comma < 0 ? [raw.trim(), ""] : [raw.slice(0, comma).trim(), raw.slice(comma + 1).trim()];
}

/** Two words with the same meaning, unless each accepts the other: a student spelling from the meaning may type either, so the teacher is told. */
export function sameMeaning(rows: WordRow[]): string | null {
  const spellingsByMeaning = new Map<string, { word: string; accepted: string[] }[]>();
  for (const row of rows) {
    const meaning = row.meaning.trim().toLocaleLowerCase();
    const word = row.word.trim().toLocaleLowerCase();
    if (!meaning || !word) continue;
    const accepted = [word, ...spellingsIn(row.alsoAccept).map((spelling) => spelling.toLocaleLowerCase())];
    const others = spellingsByMeaning.get(meaning) ?? [];
    if (others.some((other) => !other.accepted.includes(word) || !accepted.includes(other.word))) return row.meaning.trim();
    spellingsByMeaning.set(meaning, [...others, { word, accepted }]);
  }
  return null;
}

/** A language's name for the reader: "Spanish", "espagnol". */
export function languageName(code: string, say: Say = english): string {
  try {
    return new Intl.DisplayNames([say.tag ?? "en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "0:03 of 0:10" is too much for one word: the seconds that are left. */
export function secondsLeft(seconds: number): number {
  return Math.max(0, MAX_RECORDING_SECONDS - seconds);
}
