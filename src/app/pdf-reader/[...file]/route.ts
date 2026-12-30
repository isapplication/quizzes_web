import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PDF_READER_VERSION } from "@/lib/documentPages";

/**
 * The PDF reader's own files, copied from the pinned package when the site is built and served from our own site: the
 * reader, its worker, and the fonts, letter tables and picture decoders a document may need. Only the screen that turns a
 * document into pages asks for them, so no other page's download grows. Any other name is not found.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

const PACKAGE = path.join(process.cwd(), "node_modules", "pdfjs-dist");
const READER = ["pdf.min.mjs", "pdf.worker.min.mjs"];
const FOLDERS = ["cmaps", "standard_fonts", "wasm", "iccs"];
/** The interpreter for scripts inside a PDF: never served, because no document's script is ever run. */
const NEVER_SERVED = /quickjs/i;

const TYPES: Record<string, string> = { ".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm", ".ttf": "font/ttf" };

export function generateStaticParams() {
  return [
    ...READER.map((name) => ({ file: [PDF_READER_VERSION, name] })),
    ...FOLDERS.flatMap((folder) => readdirSync(path.join(PACKAGE, folder))
      .filter((name) => !NEVER_SERVED.test(name))
      .map((name) => ({ file: [PDF_READER_VERSION, folder, name] }))),
  ];
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string[] }> }) {
  const [version, ...name] = (await params).file;
  const served = version === PDF_READER_VERSION
    && generateStaticParams().some(({ file }) => file.slice(1).join("/") === name.join("/"));
  if (!served) return new Response("Not found", { status: 404 });
  const where = name.length === 1 ? path.join(PACKAGE, "legacy", "build", name[0]) : path.join(PACKAGE, ...name);
  return new Response(new Uint8Array(readFileSync(where)), {
    headers: {
      "Content-Type": TYPES[path.extname(where)] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      // The worker reads a file somebody sent the teacher: it may run its own code and picture decoders, and nothing else.
      "Content-Security-Policy": "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
    },
  });
}
