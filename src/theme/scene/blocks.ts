import { calm, type Mover, paint } from "./calm";

interface Block { x: number; y: number; tone: number; rest: number; h: number; v: number; row: number }

const TONES = ["color-mix(in oklab, var(--j-act), var(--j-light) 14%)", "color-mix(in oklab, var(--j-act), var(--j-light) 24%)",
  "color-mix(in oklab, var(--j-act), var(--j-light) 6%)", "var(--a3)", "var(--a4)", "var(--tc)", "var(--j-light)"];

/**
 * A field of 3D blocks that rises under the mouse and ripples when touched. It draws only while something moves: once the
 * blocks have settled nothing runs.
 */
export class Blocks implements Mover {
  private readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d");
  private readonly watch: ResizeObserver;
  private blocks: Block[] = [];
  private tones: string[][] = [];
  private ripples: { x: number; y: number; t: number }[] = [];
  private at: { x: number; y: number } | null = null;
  private w = 0;
  private h = 0;
  private unit = 24;
  private last = 0;
  private frame = 0;

  /** {@code top}: how far down the scene the field starts, 0 to 1. */
  constructor(private readonly scene: HTMLElement, private readonly top: number) {
    scene.append(this.canvas);
    this.watch = new ResizeObserver(() => this.size());
    this.watch.observe(scene);
  }

  private size() {
    const w = this.scene.clientWidth, h = this.scene.clientHeight;
    if (!w || !h || !this.pen) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const first = !this.blocks.length;
    this.w = w;
    this.h = h;
    this.canvas.width = w * scale;
    this.canvas.height = h * scale;
    this.pen.setTransform(scale, 0, 0, scale, 0, 0);
    const mix = (c: string, to: string, n: number) => paint(this.scene, `color-mix(in oklab, ${c}, var(${to}) ${n}%)`);
    this.tones = TONES.map((c) => [mix(c, "--j-light", 16), mix(c, "--j-dark", 16), mix(c, "--j-dark", 38)]);
    const u = this.unit = Math.max(15, Math.min(34, w / 34));
    const n = Math.ceil((w + h * 2) / u) + 4, top = h * this.top;
    this.blocks = [];
    for (let k = -n; k < n; k++) {
      for (let j = -n; j < n; j++) {
        const x = w / 2 + (k - j) * u, y = h + (k + j) * u * 0.5;
        if (x < -u || x > w + u || y < top || y > h + u * 2.4) continue;
        // The same numbers every time, so a page never shuffles its blocks.
        const r = Math.abs(Math.sin(k * 127.1 + j * 311.7) * 43758.5) % 1;
        if (y < top + u && r < 0.5) continue;
        const tone = r > 0.955 ? 3 : r > 0.915 ? 4 : r > 0.875 ? 5 : r > 0.85 ? 6 : Math.floor(r * 300) % 3;
        this.blocks.push({ x, y, tone, rest: r * u * 0.45, h: !first || calm() ? r * u * 0.45 : -u * 2 - r * 40, v: 0, row: k + j });
      }
    }
    this.blocks.sort((a, b) => a.row - b.row || a.x - b.x);
    this.draw();
    this.go();
  }

  point(x: number | null, y: number) {
    this.at = x === null || calm() ? null : { x, y };
    this.go();
  }

  poke(x: number, y: number) {
    if (calm()) return;
    this.ripples.push({ x, y: Math.max(y, this.h * 0.7), t: 0 });
    this.go();
  }

  end() {
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    this.canvas.remove();
  }

  private go() {
    if (this.frame || !this.blocks.length) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.step(t));
  }

  private step(now: number) {
    this.frame = 0;
    if (document.hidden) return;
    const dt = Math.min(2.2, (now - this.last) / 16.7 || 1), u = this.unit;
    this.last = now;
    this.ripples = this.ripples.filter((r) => (r.t += dt) < 110);
    let busy = 0;
    for (const b of this.blocks) {
      let goal = b.rest;
      if (this.at) {
        const d = ((b.x - this.at.x) ** 2 + ((b.y - this.at.y) * 1.7) ** 2) / (u * u * 9);
        if (d < 5) goal += u * 1.15 * Math.exp(-d);
      }
      for (const r of this.ripples) {
        const q = (Math.hypot(b.x - r.x, (b.y - r.y) * 1.8) - r.t * 9) / (u * 1.7);
        if (q * q < 6) goal += u * 1.5 * Math.exp(-q * q) * (1 - r.t / 110);
      }
      b.v = (b.v + (goal - b.h) * 0.09 * dt) * Math.pow(0.8, dt);
      b.h += b.v * dt;
      busy = Math.max(busy, Math.abs(b.v), Math.abs(goal - b.h) * 0.3);
    }
    this.draw();
    if (busy > 0.03 || this.ripples.length) this.frame = requestAnimationFrame((t) => this.step(t));
  }

  private draw() {
    const pen = this.pen!, u = this.unit, half = u * 0.5;
    const face = (colour: string, points: number[][]) => {
      pen.fillStyle = colour;
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      pen.fill();
    };
    pen.clearRect(0, 0, this.w, this.h);
    for (const { x, y: ground, h, tone } of this.blocks) {
      const y = ground - h, deep = h + u * 2.6, [top, left, right] = this.tones[tone];
      face(left, [[x - u, y], [x, y + half], [x, y + half + deep], [x - u, y + deep]]);
      face(right, [[x + u, y], [x, y + half], [x, y + half + deep], [x + u, y + deep]]);
      face(top, [[x, y - half], [x + u, y], [x, y + half], [x - u, y]]);
    }
  }
}
