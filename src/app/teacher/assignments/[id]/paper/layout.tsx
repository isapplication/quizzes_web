import type { Metadata } from "next";

export const metadata: Metadata = { title: "Paper answer sheets" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
