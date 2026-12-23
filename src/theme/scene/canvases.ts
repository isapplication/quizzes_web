import { calm, type Mover, paint } from "./calm";

/** How long stars drift on their own: people reading the page must never have to look past endless movement. */
const DRIFT_MS = 4500;

/** Stars behind the planets. They drift for a few seconds, and again while a mouse is over them; a tap makes them rush by. */
export class Stars implements Mover {
  private readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d");
  private readonly watch: ResizeObserver;
  private stars: { x: number; y: number; z: number }[] = [];
  private w = 0;
  private h = 0;
  private rush = 0;
  private until = 0;
  private last = 0;
  private frame = 0;

  constructor(private readonly scene: HTMLElement) {
    scene.prepend(this.canvas);
    this.watch = new ResizeObserver(() => this.size());
    this.watch.observe(scene);
  }

  private size() {
    this.w = this.canvas.width = this.scene.clientWidth;
    this.h = this.canvas.height = this.scene.clientHeight;
    this.stars = Array.from({ length: Math.min(170, (this.w * this.h) / 4500) }, (_, i) => ({
      x: Math.random() * this.w, y: Math.random() * this.h, z: 1 + (i % 3),
    }));
    this.draw(0);
    this.go();
  }

  point(x: number | null) {
    if (x !== null) this.go();
  }

  poke() {
    this.rush = 60;
    this.go();
  }

  end() {
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    this.canvas.remove();
  }

  private go() {
    if (calm()) return;
    this.until = performance.now() + DRIFT_MS;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.step(t));
  }

  private step(now: number) {
    this.frame = 0;
    if (document.hidden || now > this.until) return;
    this.draw(Math.min(2.5, (now - this.last) / 16.7));
    this.last = now;
    this.frame = requestAnimationFrame((t) => this.step(t));
  }

  private draw(dt: number) {
    const pen = this.pen;
    if (!pen) return;
    const speed = this.rush > 0 ? 1 + this.rush * 0.35 : 1;
    this.rush -= dt;
    pen.clearRect(0, 0, this.w, this.h);
    pen.fillStyle = "white";
    for (const s of this.stars) {
      s.y += 0.12 * s.z * dt * speed;
      if (s.y > this.h) {
        s.y = 0;
        s.x = Math.random() * this.w;
      }
      const size = s.z * 0.75;
      pen.globalAlpha = 0.3 + s.z * 0.22;
      pen.fillRect(s.x, s.y, size, Math.max(size, speed * s.z * 0.9));
    }
    pen.globalAlpha = 1;
  }
}

/** A crayon line that follows the mouse and fades. It draws only while there is a line. */
export class Crayon implements Mover {
  private readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d");
  private readonly watch: ResizeObserver;
  private line: { x: number; y: number; t: number }[] = [];
  private colour = "";
  private frame = 0;

  constructor(scene: HTMLElement) {
    scene.append(this.canvas);
    this.watch = new ResizeObserver(() => {
      this.canvas.width = scene.clientWidth;
      this.canvas.height = scene.clientHeight;
      this.colour = paint(scene, "var(--a4)");
    });
    this.watch.observe(scene);
  }

  point(x: number | null, y: number) {
    if (x === null || calm()) return;
    this.line.push({ x, y, t: performance.now() });
    this.frame ||= requestAnimationFrame(() => this.step());
  }

  poke() {}

  end() {
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    this.canvas.remove();
  }

  private step() {
    this.frame = 0;
    const pen = this.pen, now = performance.now();
    if (!pen) return;
    this.line = this.line.filter((p) => now - p.t < 900);
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    pen.strokeStyle = this.colour;
    pen.lineCap = "round";
    pen.lineWidth = 7;
    for (let i = 1; i < this.line.length; i++) {
      const a = this.line[i - 1], b = this.line[i];
      pen.globalAlpha = 0.75 * (1 - (now - b.t) / 900);
      pen.beginPath();
      pen.moveTo(a.x, a.y);
      pen.lineTo(b.x, b.y);
      pen.stroke();
    }
    if (this.line.length) this.frame = requestAnimationFrame(() => this.step());
  }
}

/** Shapes that jump away from the mouse, and spin when touched. The style sheet moves them; this only says where to. */
export class Push implements Mover {
  constructor(private readonly scene: HTMLElement) {}

  private shapes() {
    return Array.from(this.scene.querySelectorAll<HTMLElement>(".lk-shape"));
  }

  point(x: number | null, y: number) {
    if (calm()) return;
    for (const s of this.shapes()) {
      const dx = s.offsetLeft + s.offsetWidth / 2 - (x ?? 0), dy = s.offsetTop + s.offsetHeight / 2 - y;
      const far = Math.hypot(dx, dy) || 1, push = x === null ? 0 : Math.max(0, 1 - far / 190) * 80;
      s.style.translate = `${(dx / far) * push}px ${(dy / far) * push}px`;
    }
  }

  poke() {
    if (!calm()) this.shapes().forEach((s) => { s.style.rotate = `${Math.random() * 180 - 90}deg`; });
  }

  end() {}
}
