import type { Metadata } from "next";

// Signed-in only and never public: no search engine lists a student's profile (next.config.ts and middleware.ts add the headers).
export const metadata: Metadata = { title: "Student profile", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
