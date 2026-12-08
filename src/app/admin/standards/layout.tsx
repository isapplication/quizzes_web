import type { Metadata } from "next";

export const metadata: Metadata = { title: "Standards" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
