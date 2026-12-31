import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";

/* Words and numbers in the picture: painted on wood or paper. A text such as "3/4" is drawn as a real fraction, one number over the other. */

export interface LabelOptions {
  /** Metres. */
  wide?: number;
  tall?: number;
  /** The colour behind the words, or null for words alone. */
  paper?: string | null;
  ink?: string;
  hasGrain?: boolean;
  /** How much of the height the letters take. */
  share?: number;
  /** Width of the picture; a wide sign needs more than 256 to stay sharp. */
  pixels?: number;
  /** Text of any length: it takes two lines where that makes the letters larger, and a "/" in it is no fraction. */
  isSentence?: boolean;
}

const INK = "#12324a";
/** Longer words are made smaller until they take this much of the width. */
const WIDEST = 0.9;
/** The height of the letters when there are two lines, as a share of the sign's. */
const TWO_LINES_SHARE = 0.42;

/** Breaks a text where the longer of its two lines is shortest. A single word stays whole. */
export function inTwoLines(text: string, widthOf: (line: string) => number): string[] {
  const words = text.split(" ");
  let shortest = { lines: [text], width: Infinity };
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map(widthOf));
    if (width < shortest.width) shortest = { lines, width };
  }
  return shortest.lines;
}

export function penOf(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function paintGrain(pen: CanvasRenderingContext2D, width: number, height: number): void {
  for (let line = 0; line < 160; line++) {
    pen.fillStyle = `rgba(${line % 3 ? "92,72,46" : "255,252,240"},${Math.random() * 0.1})`;
    pen.fillRect(Math.random() * width - 60, Math.random() * height, (0.25 + Math.random() * 0.6) * width, 1 + Math.random() * 2);
  }
}

export function pictureOf({ canvas }: CanvasRenderingContext2D): CanvasTexture {
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

export function label(text: string, { wide = 1, tall = 0.6, paper = "#efe6d0", ink = INK, hasGrain = true, share = 0.74, pixels = 256, isSentence = false }: LabelOptions = {}): Mesh {
  const width = pixels;
  const height = Math.round((width * tall) / wide);
  const pen = penOf(width, height);
  if (paper) {
    pen.fillStyle = paper;
    pen.fillRect(0, 0, width, height);
    if (hasGrain) paintGrain(pen, width, height);
  }

  const setSize = (px: number) => { pen.font = `bold ${px}px 'Baloo 2', Nunito, 'Trebuchet MS', sans-serif`; };
  const widthOf = (words: string) => pen.measureText(words).width;
  /** The size at which every line fits, at most {@code size}. */
  const sizeFor = (lines: string[], size: number) => {
    setSize(size);
    return size * Math.min(1, (width * WIDEST) / Math.max(...lines.map(widthOf)));
  };
  const write = (words: string, y: number, size: number) => {
    setSize(sizeFor([words], size));
    pen.fillText(words, width / 2, y);
  };
  const writeSentence = () => {
    const two = inTwoLines(text, widthOf);
    const oneLineSize = sizeFor([text], height * share);
    const twoLinesSize = sizeFor(two, height * TWO_LINES_SHARE);
    if (two.length === 1 || oneLineSize >= twoLinesSize) return write(text, height * 0.53, oneLineSize);
    two.forEach((line, i) => write(line, height * 0.53 + (i - 0.5) * twoLinesSize * 1.08, twoLinesSize));
  };
  pen.fillStyle = ink;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const [over, under] = text.split("/");
  if (isSentence) {
    writeSentence();
  } else if (under) {
    const size = height * 0.46;
    write(over, height * 0.27, size);
    write(under, height * 0.77, size);
    pen.fillRect(width * 0.5 - size * 0.42, height * 0.495, size * 0.84, Math.max(5, height * 0.035));
  } else {
    write(text, height * 0.53, height * share);
  }

  const picture = pictureOf(pen);
  const paint = new MeshStandardMaterial({
    map: picture, roughness: 0.85, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 0.28, transparent: !paper, side: DoubleSide,
  });
  const sign = new Mesh(new PlaneGeometry(wide, tall), paint);
  sign.receiveShadow = Boolean(paper);
  return sign;
}
