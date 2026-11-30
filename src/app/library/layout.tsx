import type { Metadata } from "next";

// Pages under /library keep the site-wide " · IS Quiz" suffix.
export const metadata: Metadata = { title: { absolute: "Library · IS Quiz", template: "%s · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
