import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { THEME_FONTS } from "@/theme/fonts";
import { platformTheme, SCHOOL_THEME_COOKIE } from "@/theme/schoolTheme";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { themeOf } from "@/theme/themes";
import "./globals.css";
import "@/theme/toys.css";
import "@/theme/solid.css";
import "@/theme/looks.css";
import "@/theme/loader.css";

// The app's one typeface, self-hosted by next/font (no layout shift, no request to Google at run time).
// The live game screens keep their own per-grade fonts (components/live/GameLook.tsx).
const sans = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: { default: "IS Quiz: quizzes and live games for schools", template: "%s · IS Quiz" },
  description: "IS Quiz: quizzes and live games for schools",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#027fff",
};

// Every page is rendered per request, so Next.js can put this response's CSP nonce (middleware.ts) on its scripts.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The theme is known before the page is drawn, so nobody sees one theme turn into another.
  const [jar, platform] = await Promise.all([cookies(), platformTheme()]);
  const school = jar.get(SCHOOL_THEME_COOKIE)?.value;
  const theme = themeOf(school ?? platform);
  return (
    <html lang="en" className={sans.variable + " " + THEME_FONTS} data-site-theme={theme.id} data-dressed={theme.scene ? "" : undefined}>
      <body>
        <ThemeProvider initial={platform} initialSchool={school}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
