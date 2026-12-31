import { BufferAttribute, BufferGeometry, Color, type ColorRepresentation, DynamicDrawUsage, Points, ShaderMaterial, Vector3 } from "three";
import { DAYLIGHT, type Uniform } from "./common";

/* Soft particles: water spray, dust and gun smoke. */

interface Drop {
  at: Vector3;
  speed: Vector3;
  secondsLeft: number;
  lasts: number;
  size: number;
  grows: number;
  falls: number;
  thick: number;
}

export interface Burst {
  colour: ColorRepresentation;
  /** Metres a second, upwards and to the sides. */
  up: number;
  wide: number;
  size: number;
  seconds: number;
  /** How fast it falls. 0 or below for smoke. */
  falls?: number;
  /** Metres a second that each drop gets larger. */
  grows?: number;
  /** How solid it looks, 0 to 1. */
  thick?: number;
}

/** One pool of soft round drops that every splash shares. {@code pixels} turns metres into dots on the screen. */
export class Spray {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly drops: Drop[];
  private readonly places: BufferAttribute;
  /** Size and thickness of each drop. */
  private readonly looks: BufferAttribute;
  private readonly colours: BufferAttribute;
  private next = 0;

  constructor(count: number, pixels: Uniform<number>) {
    this.drops = Array.from({ length: count }, () => ({ at: new Vector3(), speed: new Vector3(), secondsLeft: 0, lasts: 1, size: 0, grows: 0, falls: 0, thick: 0 }));
    const changing = (size: number) => new BufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
    this.places = changing(3);
    this.looks = changing(2);
    this.colours = changing(3);
    const shape = new BufferGeometry();
    shape.setAttribute("position", this.places);
    shape.setAttribute("aLook", this.looks);
    shape.setAttribute("aColour", this.colours);

    this.points = new Points(shape, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPixels: pixels, uDaylight: DAYLIGHT },
      vertexShader: /* glsl */`
        uniform float uPixels;
        attribute vec2 aLook;
        attribute vec3 aColour;
        varying float vThick;
        varying vec3 vColour;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = min(220.0, aLook.x * uPixels / -seen.z);
          vThick = aLook.y;
          vColour = aColour;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uDaylight;
        varying float vThick;
        varying vec3 vColour;
        void main() {
          float away = length(gl_PointCoord - .5) * 2.0;
          gl_FragColor = vec4(vColour * uDaylight * (1.12 - gl_PointCoord.y * .35), vThick * pow(max(0.0, 1.0 - away), 1.3));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  burst(at: Vector3, count: number, { colour, up, wide, size, seconds, falls = 12, grows = 0, thick = 0.8 }: Burst): void {
    const light = new Color(colour);
    for (let i = 0; i < count; i++) {
      const index = this.next++ % this.drops.length;
      const drop = this.drops[index];
      const turn = Math.random() * Math.PI * 2;
      const out = Math.sqrt(Math.random()) * wide;
      const lasts = seconds * (0.55 + Math.random() * 0.45);
      drop.at.set(at.x + Math.cos(turn) * out * 0.08, at.y, at.z + Math.sin(turn) * out * 0.08);
      drop.speed.set(Math.cos(turn) * out, up * (0.35 + Math.random() * 0.75), Math.sin(turn) * out);
      Object.assign(drop, { secondsLeft: lasts, lasts, size: size * (0.5 + Math.random() * 0.9), grows, falls, thick });
      this.colours.setXYZ(index, light.r, light.g, light.b);
    }
    this.colours.needsUpdate = true;
  }

  move(seconds: number): void {
    this.drops.forEach((drop, i) => {
      if (drop.secondsLeft <= 0) {
        this.looks.setXY(i, 0, 0);
        return;
      }
      drop.secondsLeft -= seconds;
      drop.speed.y -= drop.falls * seconds;
      if (drop.grows) drop.speed.multiplyScalar(Math.exp(-seconds * 2.2));
      drop.at.addScaledVector(drop.speed, seconds);
      drop.size += drop.grows * seconds;
      this.places.setXYZ(i, drop.at.x, drop.at.y, drop.at.z);
      this.looks.setXY(i, drop.size, drop.thick * Math.min(1, Math.max(0, drop.secondsLeft / drop.lasts) * 1.8));
    });
    this.places.needsUpdate = true;
    this.looks.needsUpdate = true;
  }
}
