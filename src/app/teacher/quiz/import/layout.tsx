import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Import slides · Quizplayo" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
