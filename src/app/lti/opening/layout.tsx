import type { Metadata } from "next";

export const metadata: Metadata = { title: "Opening IS Quiz", referrer: "no-referrer", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
