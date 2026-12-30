import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "A story from a document · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
