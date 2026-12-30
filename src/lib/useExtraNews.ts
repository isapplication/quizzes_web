"use client";

import { useEffect, useState } from "react";
import { type ClassExtra, freshExtras } from "./classExtras";

/**
 * The extras this page has not yet told the student about, each told once in each place and then remembered on this device.
 * They stay on the page until it is left. {@code extras}: undefined while loading.
 */
export function useExtraNews(place: "town" | "avatar", userId: string | null, extras: ClassExtra[] | undefined): ClassExtra[] {
  const [news, setNews] = useState<ClassExtra[]>([]);
  useEffect(() => {
    if (!extras) return;
    const storageKey = "isquiz.extras-told." + place + "." + userId;
    const told = readTold(storageKey);
    const fresh = freshExtras(extras, told, new Date());
    if (fresh.length === 0) return;
    setNews(fresh);
    // Private browsing may refuse to remember; the line is then shown again next time.
    try { localStorage.setItem(storageKey, JSON.stringify([...told, ...fresh.map((e) => e.key)])); } catch { /* shown again */ }
  }, [place, userId, extras]);
  return news;
}

function readTold(storageKey: string): string[] {
  try {
    const told: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(told) ? told : [];
  } catch {
    return [];
  }
}
