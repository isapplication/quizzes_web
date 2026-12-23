import { paint } from "./calm";

const SIDE = 24;

/** Redraws a character as a 24 by 24 pixel sprite for the Arcade theme. Leaves the plain drawing where it cannot. */
export async function pixelate(svg: SVGSVGElement, canvas: HTMLCanvasElement): Promise<boolean> {
  const host = svg.parentElement;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!host || !pen) return false;
  // A picture has no page around it, so its colours are worked out here first.
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "96");
  copy.setAttribute("height", "96");
  const known = new Map<string, string>();
  for (const el of copy.querySelectorAll("*")) {
    for (const name of ["fill", "stroke", "stop-color"]) {
      const value = el.getAttribute(name);
      if (!value?.includes("var(")) continue;
      if (!known.has(value)) known.set(value, rgb(paint(host, value)));
      el.setAttribute(name, known.get(value)!);
    }
  }
  const picture = new Image();
  picture.src = "data:image/svg+xml," + encodeURIComponent(copy.outerHTML);
  try {
    await picture.decode();
  } catch {
    return false;
  }
  canvas.width = canvas.height = SIDE;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, SIDE, SIDE);
  const dots = pen.getImageData(0, 0, SIDE, SIDE);
  for (let i = 3; i < dots.data.length; i += 4) dots.data[i] = dots.data[i] > 120 ? 255 : 0;
  pen.putImageData(dots, 0, 0);
  return true;
}

/** oklab() and friends as plain rgb(), which every SVG picture understands. */
function rgb(colour: string): string {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return colour;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}
