"use client";

import { useEffect } from "react";
import { calm } from "@/theme/scene/calm";
import type { ThemeId } from "@/theme/themes";

/**
 * Tapping a character makes it hop and throw a few of the theme's own pieces (coins, bubbles, stars). A surprise and nothing
 * more: it does nothing a person needs, so it is not a button and says nothing to a screen reader.
 */
export function ToyBursts({ theme }: { theme: ThemeId }) {
  useEffect(() => {
    function onDown(e: PointerEvent) {
      const fig = (e.target as Element | null)?.closest?.(".j-fig");
      if (!(fig instanceof HTMLElement) || fig.closest("button, a, label, [inert]") || calm()) return;
      fig.querySelector(".j-toy, .page-object")?.animate(
        [{ translate: "0 0" }, { translate: "0 -22px", rotate: "-7deg", offset: 0.4 }, { translate: "0 0" }], { duration: 480, easing: "ease-out" });
      for (let i = 0; i < 7; i++) {
        const bit = document.createElement("i");
        bit.className = "lk-bit";
        bit.dataset.bit = theme;
        bit.style.setProperty("--c", `var(--a${3 + (i % 3)})`);
        fig.append(bit);
        const angle = -Math.PI * (0.12 + (0.76 * i) / 6), far = 62 + (i % 3) * 24, x = Math.cos(angle) * far, y = Math.sin(angle) * far;
        bit.animate([
          { transform: "translate(-50%, 0) scale(0.3)", opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), ${y}px)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(-50% + ${x * 1.25}px), ${y + 70}px) scale(0.8)`, opacity: 0 },
        ], { duration: 850, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" }).onfinish = () => bit.remove();
      }
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [theme]);
  return null;
}
