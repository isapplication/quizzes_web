import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const HOOK = /^use[A-Z]/;
const COMPONENT_OR_HOOK = /^([A-Z]|use[A-Z])/;
/** React calls what these are given as a component. */
const COMPONENT_WRAPPERS = ["memo", "forwardRef"];

function calledName(call: ts.CallExpression): string {
  const { expression } = call;
  return ts.isIdentifier(expression) ? expression.text : ts.isPropertyAccessExpression(expression) ? expression.name.text : "";
}

function isComponentOrHook(fn: ts.SignatureDeclaration): boolean {
  if (fn.name && ts.isIdentifier(fn.name)) return COMPONENT_OR_HOOK.test(fn.name.text);
  const { parent } = fn;
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return COMPONENT_OR_HOOK.test(parent.name.text);
  return ts.isCallExpression(parent) && COMPONENT_WRAPPERS.includes(calledName(parent));
}

/** Hooks called in a callback run a different number of times from one render to the next, and React then stops the page. */
function hooksInCallbacks(path: string, source: string): string[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node, enclosing: ts.SignatureDeclaration | null) => {
    if (ts.isCallExpression(node) && HOOK.test(calledName(node)) && enclosing && !isComponentOrHook(enclosing)) {
      found.push(path + ":" + (file.getLineAndCharacterOfPosition(node.getStart()).line + 1) + " " + calledName(node));
    }
    ts.forEachChild(node, (child) => visit(child, ts.isFunctionLike(node) ? node : enclosing));
  };
  visit(file, null);
  return found;
}

describe("hooks", () => {
  it("are never called inside a callback", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((path) => /\.tsx?$/.test(path) && !path.startsWith("test"));
    expect(files.length).toBeGreaterThan(100);
    expect(files.flatMap((path) => hooksInCallbacks(path, readFileSync(join("src", path), "utf8")))).toEqual([]);
  });

  it("are found when a page calls one in a search", () => {
    const page = 'function Page() { const tab = TABS.find((t) => t.id === useSearchParams().get("tab")); return tab; }';
    expect(hooksInCallbacks("page.tsx", page)).toEqual(["page.tsx:1 useSearchParams"]);
  });
});
