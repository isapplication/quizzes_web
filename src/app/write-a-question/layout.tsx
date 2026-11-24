import type { Metadata } from "next";

export const metadata: Metadata = { title: "Write a question" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
