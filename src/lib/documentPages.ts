import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { EditorQuestion } from "./content";
import { PASSAGE, PICTURE } from "./media";
import { blank } from "./questionTypes";

/** The pinned version of the PDF reader (package.json); it is part of its address, so a new version is never mixed with an old one. */
export const PDF_READER_VERSION = "6.5.438";
const READER_FILES = "/pdf-reader/" + PDF_READER_VERSION + "/";

/** A document that can become a story: a PDF, read in the teacher's own browser and never sent to IS Quiz. */
export const DOCUMENT = {
  accept: ".pdf,application/pdf",
  maxBytes: 10 * 1024 * 1024,
  maxPages: 20,
  /** The longest side a page is drawn at, the most the server keeps. */
  longestSide: 1600,
} as const;

/** Fewer letters than this on a page (a page number, a stamp) and it is a picture of text: the teacher describes it. */
const FEWEST_LETTERS = 3;

type PdfReader = typeof import("pdfjs-dist");

let reader: Promise<PdfReader> | null = null;

/** The PDF reader, from our own site, downloaded the first time a document is chosen. */
export function pdfReader(): Promise<PdfReader> {
  reader ??= (import(/* webpackIgnore: true */ location.origin + READER_FILES + "pdf.min.mjs") as Promise<PdfReader>)
    .then((pdf) => {
      pdf.GlobalWorkerOptions.workerSrc = READER_FILES + "pdf.worker.min.mjs";
      return pdf;
    })
    .catch(() => {
      reader = null;
      throw new Error("IS Quiz could not load its PDF reader. Check your internet connection and try again.");
    });
  return reader;
}

/** What is wrong with a chosen file, in plain words, before it is opened; null when it can be. */
export function documentProblem(file: { name: string; size: number }): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return "Choose a PDF. Word, Google Docs and Pages can all save a document as a PDF.";
  }
  if (file.size === 0) return "That file is empty. Choose another PDF.";
  if (file.size > DOCUMENT.maxBytes) {
    return "That PDF is larger than 10 MB. Save a smaller copy, or split it into two files.";
  }
  return null;
}

/** Opens a PDF. A locked, damaged or too long one is refused with what to do about it. */
export async function openDocument(pdf: PdfReader, bytes: Uint8Array): Promise<PDFDocumentProxy> {
  let document: PDFDocumentProxy;
  try {
    document = await pdf.getDocument({
      data: bytes,
      cMapUrl: READER_FILES + "cmaps/",
      standardFontDataUrl: READER_FILES + "standard_fonts/",
      wasmUrl: READER_FILES + "wasm/",
      iccUrl: READER_FILES + "iccs/",
      disableWorkerRendering: true,
      enableXfa: false,
      verbosity: 0,
    }).promise;
  } catch (e) {
    if ((e as Error)?.name === "PasswordException") {
      throw new Error("That PDF is locked with a password. Open it, save a copy without the password, and choose that copy.");
    }
    throw new Error("IS Quiz could not read that PDF. It may be damaged. Open it on your computer, save it as a new PDF, and choose that one.");
  }
  if (document.numPages > DOCUMENT.maxPages) {
    await document.loadingTask.destroy();
    throw new Error("That PDF has more than 20 pages. Split it into shorter files, and make a story from each.");
  }
  return document;
}

/** A piece of a page's text. {@code height}: how tall its letters are; left out when not known. */
export interface TextPiece { str: string; hasEOL: boolean; height?: number }

/** Letters this much taller or shorter than the line before start something new: a heading, a caption. */
const NEW_SIZE = 1.15;

function linesOf(pieces: TextPiece[]): { text: string; height: number }[] {
  const lines = [{ text: "", height: 0 }];
  for (const { str, hasEOL, height = 0 } of pieces) {
    const line = lines[lines.length - 1];
    line.text += str;
    if (str.trim()) line.height = Math.max(line.height, height);
    if (hasEOL) lines.push({ text: "", height: 0 });
  }
  // Characters that are not text: some PDFs carry them, and they cannot be saved.
  return lines.map((line) => ({ ...line, text: line.text.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim() }))
    .filter((line) => line.text);
}

/** A page's words as they are read aloud. A line runs on into the next, unless it ends a sentence or the letters change size. */
export function wordsOf(pieces: TextPiece[]): string {
  return linesOf(pieces).reduce((words, line, i, lines) => {
    if (i === 0) return line.text;
    const before = lines[i - 1].height;
    const newSize = before > 0 && line.height > 0 && Math.max(before, line.height) / Math.min(before, line.height) > NEW_SIZE;
    return words + (newSize || /[.!?:؟。！？]$/.test(words) ? "\n" : " ") + line.text;
  }, "");
}

/** A page with no words to read: a scan or a drawing. */
export function needsDescription(words: string): boolean {
  return (words.match(/\p{L}/gu) ?? []).length < FEWEST_LETTERS;
}

/** The words that fit a page of a story, ended at a whole word. */
export function wordsKept(words: string): string {
  if (words.length <= PASSAGE.maxText) return words;
  const cut = words.slice(0, PASSAGE.maxText);
  const lastSpace = cut.search(/\s\S*$/);
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

export async function readWords(page: PDFPageProxy): Promise<string> {
  const { items } = await page.getTextContent();
  return wordsOf(items.flatMap((item) => ("str" in item ? [{ str: item.str, hasEOL: item.hasEOL, height: item.height }] : [])));
}

/** Draws a page as a picture, on white as on paper. */
export async function drawPage(page: PDFPageProxy, name: string): Promise<File> {
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: DOCUMENT.longestSide / Math.max(size.width, size.height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  try {
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;
    const picture = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    if (!picture) throw new Error("The page could not be drawn.");
    return new File([picture], name, { type: "image/jpeg" });
  } finally {
    // The browser gives a canvas's memory back at once only when it is made empty.
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
}

/** One page of the document, drawn and stored. */
export interface DocumentPage {
  number: number;
  words: string;
  mediaId: string;
  url: string;
  width: number;
  height: number;
  /** The teacher's own words for a page that has none. */
  description: string;
}

/** Pages ready to be a story: every page without words of its own has been described. */
export function pagesWithoutWords(pages: DocumentPage[]): DocumentPage[] {
  return pages.filter((p) => needsDescription(p.words) && !p.description.trim());
}

/**
 * The story's pages: the picture, and the page's words for reading aloud and for screen readers. {@code pagesBefore}: how
 * many pages the story has already, so the numbers go on from there.
 */
export function storyPagesOf(pages: DocumentPage[], pageName: (n: number) => string, documentTitle: string, pagesBefore = 0): EditorQuestion[] {
  return pages.map((p) => {
    const name = pageName(pagesBefore + p.number);
    const alt = needsDescription(p.words) ? p.description.trim() : (name + ", " + documentTitle.trim()).slice(0, PICTURE.maxAlt).trim();
    const page = blank("SLIDE");
    return {
      ...page,
      image: { mediaId: p.mediaId, alt, url: p.url, width: p.width, height: p.height },
      payload: {
        ...page.payload,
        title: name,
        ...(needsDescription(p.words) ? {} : { passage: { title: "", text: wordsKept(p.words) } }),
      },
    };
  });
}

/**
 * The story without {@code pages} at its end: they are there when they were saved but the answer never arrived, and are then
 * added again. Only for a second try, because the same document may be added twice on purpose, and its pictures are the same.
 */
export function withoutPagesSentBefore(story: EditorQuestion[], pages: DocumentPage[]): EditorQuestion[] {
  const beforeThem = story.length - pages.length;
  const werePagesSaved = beforeThem >= 0 && pages.every((p, i) => story[beforeThem + i].image?.mediaId === p.mediaId);
  return werePagesSaved ? story.slice(0, beforeThem) : story;
}

/** A page nobody has written on yet, such as the blank one a new story opens with. */
export function isEmptyPage(q: EditorQuestion): boolean {
  return q.type === "SLIDE" && !q.payload.title?.trim() && !q.text.trim() && !q.image && !q.payload.video && !q.payload.passage;
}
