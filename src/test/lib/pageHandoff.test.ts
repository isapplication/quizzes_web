import { describe, expect, it } from "vitest";
import { parsePageHandoff } from "../../lib/pageHandoff";

const text = "The water cycle moves water around. ".repeat(5);

describe("page handoff from the browser extension", () => {
  it("reads the text and names the page", () => {
    const h = parsePageHandoff("#" + new URLSearchParams({ text, title: "Water  cycle" }).toString());
    expect(h?.text.startsWith("The water cycle")).toBe(true);
    expect(h?.topic).toBe('Make a quiz from the page "Water cycle".');
  });
  it("ignores too little text or none", () => {
    expect(parsePageHandoff("#text=short")).toBeNull();
    expect(parsePageHandoff("")).toBeNull();
  });
  it("keeps to the studio's limits", () => {
    const h = parsePageHandoff("#" + new URLSearchParams({ text: "word ".repeat(10000), title: "t".repeat(500) }).toString());
    expect(h!.text.length).toBeLessThanOrEqual(20000);
    expect(h!.topic.length).toBeLessThanOrEqual(300);
  });
});
