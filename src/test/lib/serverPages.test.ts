import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { expect, it } from "vitest";

const client = (code: string) => /^\s*"use client"/.test(code);
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) =>
  statSync(dir + "/" + f).isDirectory() ? files(dir + "/" + f) : f.endsWith(".tsx") ? [dir + "/" + f] : []);
const resolve = (path: string) => ["src/" + path + ".tsx", "src/" + path + ".ts"].find(existsSync);

/** A page drawn on the server crashes when it opens if a component it uses calls useSay() without "use client". */
it("no server page uses a component that needs the browser and does not say so", () => {
  const broken: string[] = [];
  const visit = (file: string, from: string, seen: Set<string>) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    if (client(code)) return;
    if (/\buseSay\(\)/.test(code)) broken.push(from + " → " + file);
    for (const [, path] of code.matchAll(/^import (?!type).*from "@\/((?:components|app)\/[^"]+)"/gm)) {
      const next = resolve(path);
      if (next) visit(next, from, seen);
    }
  };
  for (const page of files("src/app")) visit(page, page, new Set());
  expect(broken).toEqual([]);
});
