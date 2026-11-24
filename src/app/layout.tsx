import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

// The app's one typeface, self-hosted by next/font (no layout shift, no request to Google at run time).
// The live game screens keep their own per-grade fonts (components/live/GameLook.tsx).
const sans = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: { default: "Quizplayo: quizzes and live games for schools", template: "%s · Quizplayo" },
  description: "Quizplayo: quizzes and live games for schools",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#001b47",
};

// Every page is rendered per request, so Next.js can put this response's CSP nonce (middleware.ts) on its scripts.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers();
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
