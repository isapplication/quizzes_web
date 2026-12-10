/**
 * Gap 62, a quiz from any page. The browser extension opens AI Studio at /teacher/studio?page=1#text=...&title=...; the text is in
 * the part after "#", which a browser never sends to a server. This reads it back, keeping only what AI Studio accepts.
 */
export interface PageHandoff {
  text: string;
  topic: string;
}

export function parsePageHandoff(hash: string): PageHandoff | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const text = (params.get("text") ?? "").trim().slice(0, 20000);
  if (text.length < 100) return null;
  const title = (params.get("title") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const topic = (title ? "Make a quiz from the page \"" + title + "\"." : "Make a quiz from this page.").slice(0, 300);
  return { text, topic };
}
