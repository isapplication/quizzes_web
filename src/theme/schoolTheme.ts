/** Holds the theme of the last school seen in this browser, when the platform team gave that school its own. */
export const SCHOOL_THEME_COOKIE = "quiz-school-theme";

/** What the platform shows today, for the first drawing of a page. Never holds a page up: no answer means no theme. */
export async function platformTheme(): Promise<string | undefined> {
  try {
    const api = process.env.ISQUIZ_API_URL ?? "http://localhost:8100";
    const r = await fetch(api + "/api/v1/site/theme", { next: { revalidate: 10 }, signal: AbortSignal.timeout(1500) });
    return r.ok ? ((await r.json()) as { theme?: string }).theme : undefined;
  } catch {
    return undefined;
  }
}
