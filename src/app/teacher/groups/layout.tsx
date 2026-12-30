import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Staff groups · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
