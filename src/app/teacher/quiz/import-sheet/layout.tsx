import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Import questions · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
