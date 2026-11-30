import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Edit quiz · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
