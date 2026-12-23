"use client";

import { useEffect, useRef } from "react";
import { useSiteTheme } from "@/theme/ThemeProvider";
import { pixelate } from "@/theme/scene/pixels";

/** The character beside it, redrawn in pixels, in the Arcade theme only. */
export function PixelSprite() {
  const arcade = useSiteTheme().id === "arcade";
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const box = canvas.current, svg = box?.parentElement?.querySelector<SVGSVGElement>("svg.gl-char");
    if (!box || !svg) return;
    let gone = false;
    pixelate(svg, box).then((drawn) => { if (!gone) box.toggleAttribute("data-drawn", drawn); });
    return () => { gone = true; };
  }, [arcade]);
  return arcade ? <canvas ref={canvas} className="j-sprite" /> : null;
}
