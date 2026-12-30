import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Words to practise · IS Quiz" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
