/** Someone who asked their device for less motion: scenes are drawn once and never move. */
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What moves in a scene. {@code point} follows a mouse (null when it leaves), {@code poke} is a click or a tap. */
export interface Mover {
  point(x: number | null, y: number): void;
  poke(x: number, y: number): void;
  end(): void;
}

/** A CSS colour, school colours and color-mix() included, as a canvas can read it. */
export function paint(inside: HTMLElement, css: string): string {
  const probe = document.createElement("i");
  probe.style.color = css;
  inside.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}
