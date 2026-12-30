import { readFileSync } from "node:fs";
import path from "node:path";
import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { generateStaticParams } from "@/app/pdf-reader/[...file]/route";
import {
  documentProblem, type DocumentPage, isEmptyPage, needsDescription, openDocument, pagesWithoutWords, PDF_READER_VERSION, readWords, storyPagesOf,
  withoutPagesSentBefore, wordsKept, wordsOf,
} from "@/lib/documentPages";
import { blank } from "@/lib/questionTypes";

/** A small PDF made by hand: one page for each text, and an extra line in its last part when given. */
function pdfWith(texts: string[], trailer = ""): Uint8Array {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${texts.map((_, i) => 4 + i * 2 + " 0 R").join(" ")}] /Count ${texts.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ...texts.flatMap((text, i) => {
      const drawn = text ? `BT /F1 24 Tf 72 700 Td (${text}) Tj ET` : "";
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
        `<< /Length ${drawn.length} >>\nstream\n${drawn}\nendstream`,
      ];
    }),
  ];
  let body = "%PDF-1.4\n";
  const places = objects.map((o, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const table = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((at) => String(at).padStart(10, "0") + " 00000 n \n").join("")}`
    + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailer} >>\nstartxref\n${table}\n%%EOF`;
  return new TextEncoder().encode(body);
}

const page = (number: number, words: string, description = ""): DocumentPage =>
  ({ number, words, description, mediaId: "m" + number, url: "/u" + number, width: 1236, height: 1600 });

describe("a document becoming the pages of a story", () => {
  it("opens a PDF and reads the words of each page", async () => {
    const opened = await openDocument(pdf, pdfWith(["The water cycle", ""]));
    expect(opened.numPages).toBe(2);
    expect(await readWords(await opened.getPage(1))).toBe("The water cycle");
    expect(needsDescription(await readWords(await opened.getPage(2)))).toBe(true);
    await opened.loadingTask.destroy();
  });

  it("refuses a locked, a damaged and a long PDF, and says what to do", async () => {
    const locked = "/ID [<00112233445566778899AABBCCDDEEFF> <00112233445566778899AABBCCDDEEFF>] "
      + `/Encrypt << /Filter /Standard /V 1 /R 2 /Length 40 /P -4 /O <${"11".repeat(32)}> /U <${"22".repeat(32)}> >>`;
    await expect(openDocument(pdf, pdfWith(["Secret"], locked))).rejects.toThrow(/locked with a password.*save a copy without the password/);
    await expect(openDocument(pdf, new TextEncoder().encode("%PDF-1.4 torn"))).rejects.toThrow(/may be damaged/);
    await expect(openDocument(pdf, pdfWith(Array.from({ length: 21 }, (_, i) => "Page " + i)))).rejects.toThrow(/more than 20 pages/);
  });

  it("refuses the wrong kind, an empty and a large file before opening it", () => {
    expect(documentProblem({ name: "notes.docx", size: 10 })).toMatch(/Choose a PDF/);
    expect(documentProblem({ name: "notes.pdf", size: 0 })).toMatch(/empty/);
    expect(documentProblem({ name: "notes.pdf", size: 10 * 1024 * 1024 + 1 })).toMatch(/larger than 10 MB/);
    expect(documentProblem({ name: "Notes.PDF", size: 10 * 1024 * 1024 })).toBeNull();
  });

  it("joins the lines of a sentence and keeps its paragraphs", () => {
    expect(wordsOf([{ str: "Rain falls", hasEOL: true }, { str: "on  hills.\u0000", hasEOL: true }, { str: "", hasEOL: true }, { str: "It runs.", hasEOL: false }]))
      .toBe("Rain falls on hills.\nIt runs.");
  });

  it("keeps a heading apart from the sentence under it, so that it is not read as one", () => {
    expect(wordsOf([{ str: "A seed wakes up", hasEOL: true, height: 34 }, { str: "A bean seed", hasEOL: true, height: 20 }, { str: "drinks water.", hasEOL: false, height: 20 }]))
      .toBe("A seed wakes up\nA bean seed drinks water.");
    expect(wordsOf([{ str: "H", hasEOL: false, height: 20 }, { str: "2", hasEOL: false, height: 11 }, { str: "O is", hasEOL: true, height: 20 }, { str: "water", hasEOL: false, height: 20 }]))
      .toBe("H2O is water");
  });

  it("keeps the words that fit, ended at a whole word", () => {
    const kept = wordsKept("word ".repeat(700).trim());
    expect(kept.length).toBeLessThanOrEqual(3000);
    expect(kept.endsWith("word")).toBe(true);
  });

  it("asks for a description only of the pages without words", () => {
    expect(needsDescription("3")).toBe(true);
    expect(needsDescription("الماء")).toBe(false);
    expect(pagesWithoutWords([page(1, "Rain falls."), page(2, "2"), page(3, "", "A map of rivers")]).map((p) => p.number)).toEqual([2]);
  });

  it("makes a page of the picture, with its words to read aloud or the teacher's description", () => {
    const [words, scan] = storyPagesOf([page(1, "Rain falls."), page(2, "", " A map of rivers ")], (n) => "Page " + n, "Water ".repeat(30));
    expect(words).toMatchObject({ type: "SLIDE", image: { mediaId: "m1" }, payload: { title: "Page 1", passage: { text: "Rain falls." } } });
    expect(words.image!.alt.length).toBeLessThanOrEqual(120);
    expect(scan.image!.alt).toBe("A map of rivers");
    expect(scan.payload.passage).toBeUndefined();
    expect(isEmptyPage(words)).toBe(false);
    expect(isEmptyPage(blank("SLIDE"))).toBe(true);
  });

  it("numbers on from the pages the story has already", () => {
    const added = storyPagesOf([page(1, "Rain falls."), page(2, "It runs.")], (n) => "Page " + n, "Water", 3);
    expect(added.map((q) => q.payload.title)).toEqual(["Page 4", "Page 5"]);
  });

  it("finds the pages a lost answer had saved, so a second try adds them once", () => {
    const pages = [page(1, "Rain falls."), page(2, "It runs.")];
    const first = { ...blank("SLIDE"), text: "Before" };
    const sent = storyPagesOf(pages, (n) => "Page " + n, "Water", 1);
    expect(withoutPagesSentBefore([first, ...sent], pages)).toEqual([first]);
    expect(withoutPagesSentBefore([first, sent[0]], pages)).toEqual([first, sent[0]]);
    expect(withoutPagesSentBefore([first], pages)).toEqual([first]);
  });
});

describe("the PDF reader's own files", () => {
  it("are the pinned version, never the interpreter for a document's scripts", () => {
    const pinned = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(pinned.dependencies["pdfjs-dist"]).toBe(PDF_READER_VERSION);
    const files = generateStaticParams().map((p) => p.file.join("/"));
    expect(files).toContain(PDF_READER_VERSION + "/pdf.worker.min.mjs");
    expect(files.filter((f) => /quickjs|sandbox/.test(f))).toEqual([]);
  });
});
