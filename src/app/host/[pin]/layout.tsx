import type { Metadata } from "next";

// The link's secret is in the address after "#", but keep the page out of search and referrers all the same.
export const metadata: Metadata = { title: "Host a live game", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
