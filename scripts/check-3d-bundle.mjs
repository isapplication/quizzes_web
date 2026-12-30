/*
 * Run after `next build` (npm run build does it): three.js may only be in a file of its own, fetched when a 3D picture
 * opens. It must be in no page's first download, and it must stay small. Stops the build when either is not so.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const BUILD = ".next";
/** Compressed. It was 145 KB with version 0.188.0; a jump means that something else came along with it. */
const LARGEST_KB = 200;
/** Text of three.js's own that no minifier takes away. */
const THREE = "WebGLRenderer";

const compressedKb = (file) => gzipSync(readFileSync(path.join(BUILD, file))).length / 1024;
const { pages } = JSON.parse(readFileSync(path.join(BUILD, "app-build-manifest.json"), "utf8"));
const chunks = readdirSync(path.join(BUILD, "static/chunks"), { recursive: true }).map((f) => path.posix.join("static/chunks", String(f).split(path.sep).join("/"))).filter((f) => f.endsWith(".js"));
const withThree = chunks.filter((f) => readFileSync(path.join(BUILD, f), "utf8").includes(THREE));

const wrong = [];
if (withThree.length === 0) wrong.push("no file with three.js was found, so this check no longer sees what it is for. Look at THREE in scripts/check-3d-bundle.mjs.");
for (const [page, files] of Object.entries(pages)) {
  const early = files.filter((f) => withThree.includes(f));
  if (early.length > 0) wrong.push(page + " downloads three.js with the page (" + early.join(", ") + "). Fetch the 3D picture with import() only.");
}
const size = withThree.reduce((sum, f) => sum + compressedKb(f), 0);
if (size > LARGEST_KB) wrong.push("three.js and what comes with it is " + size.toFixed(1) + " KB compressed, more than " + LARGEST_KB + ".");

if (wrong.length > 0) {
  console.error("3D check failed:\n" + wrong.map((w) => "- " + w).join("\n"));
  process.exit(1);
}
console.log("3D check: three.js is " + size.toFixed(1) + " KB compressed, in no page's first download (" + Object.keys(pages).length + " pages looked at).");
