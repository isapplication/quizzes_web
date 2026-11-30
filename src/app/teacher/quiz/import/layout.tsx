import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Import slides · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
