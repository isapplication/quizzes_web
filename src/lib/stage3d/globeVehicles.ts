import { AdditiveBlending, BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape } from "three";

/*
 * The ship, the plane and the train of Globe Trek. Each is about 1 long, looks along x and has its foot at height 0; the
 * globe makes it the size it needs. They are shaped like real ones, in few triangles: on a class screen each is a hand wide.
 */

/** One slice across a body: where it is, half its width, its top and its foot, and how square it is (0: round, 1: a box). */
type Slice = [x: number, half: number, top: number, foot: number, square?: number];
const AROUND = 20;

/** A smooth body through its slices, from the back to the front, closed at both ends. */
function body(slices: Slice[]): BufferGeometry {
  const points: number[] = [];
  for (const [x, half, top, foot, square = 0] of slices) {
    const power = 1 - square * 0.75;
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2;
      const out = (v: number) => Math.sign(v) * Math.abs(v) ** power;
      points.push(x, (top + foot) / 2 + (out(Math.sin(a)) * (top - foot)) / 2, out(Math.cos(a)) * half);
    }
  }
  const faces: number[] = [];
  const row = AROUND + 1;
  for (let s = 0; s < slices.length - 1; s++) {
    for (let i = 0; i < AROUND; i++) {
      const at = s * row + i;
      faces.push(at, at + 1, at + row, at + 1, at + row + 1, at + row);
    }
  }
  for (const end of [0, slices.length - 1]) {
    for (let i = 1; i < AROUND - 1; i++) faces.push(end * row, end * row + (end ? i : i + 1), end * row + (end ? i + 1 : i));
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(points, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

/** A flat thing such as a wing: its outline from above (x and z), and how thick it is. */
function plate(outline: [number, number][], thick: number): BufferGeometry {
  const shape = new Shape();
  outline.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, z) : shape.lineTo(x, z)));
  return new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2);
}

const paint = (color: number, roughness = 0.45) => new MeshStandardMaterial({ color, roughness, metalness: 0.05, side: DoubleSide });

function ship(): Group {
  const [white, hull, red, glass, deck] = [paint(0xf4f6f8), paint(0x16335c, 0.35), paint(0xb3352a), paint(0x1c2b3a, 0.15), paint(0xb98d5e, 0.8)];
  const made = new Group();
  made.add(
    new Mesh(body([[-0.5, 0.07, 0.1, 0.02, 0.5], [-0.46, 0.085, 0.1, 0, 0.5], [0.2, 0.085, 0.1, 0, 0.5], [0.38, 0.055, 0.112, 0, 0.3], [0.49, 0.008, 0.13, 0.03, 0]]), hull),
    new Mesh(body([[-0.49, 0.075, 0.106, 0.098, 0.6], [0.2, 0.08, 0.106, 0.098, 0.6], [0.44, 0.02, 0.122, 0.114, 0.2]]), deck),
  );
  // Three decks, each shorter than the one under it, with a dark line of windows along both sides.
  for (const [i, [back, front, half]] of ([[-0.43, 0.24, 0.07], [-0.39, 0.19, 0.062], [-0.33, 0.13, 0.053]] as const).entries()) {
    const foot = 0.1 + i * 0.036;
    made.add(new Mesh(body([[back, half, foot + 0.036, foot, 0.85], [front - 0.03, half, foot + 0.036, foot, 0.85], [front, half * 0.7, foot + 0.03, foot, 0.7]]), white));
    const windows = new Mesh(new BoxGeometry(front - back - 0.06, 0.012, half * 2 + 0.003), glass);
    windows.position.set((back + front) / 2 - 0.01, foot + 0.02, 0);
    made.add(windows);
  }
  const bridge = new Mesh(body([[0.03, 0.05, 0.236, 0.206, 0.8], [0.1, 0.046, 0.23, 0.206, 0.7]]), white);
  const funnel = new Mesh(body([[-0.25, 0.018, 0.3, 0.2, 0.2], [-0.21, 0.028, 0.305, 0.2, 0.2], [-0.15, 0.022, 0.295, 0.2, 0.2]]), red);
  made.add(bridge, funnel);
  return made;
}

function plane(): Group {
  const [white, blue, grey, glass] = [paint(0xf6f8fa, 0.3), paint(0x1f5fa8, 0.35), paint(0xaeb8c2, 0.35), paint(0x16222e, 0.1)];
  const made = new Group();
  made.add(new Mesh(body([[-0.5, 0.006, 0.125, 0.11], [-0.42, 0.022, 0.13, 0.08], [-0.25, 0.046, 0.135, 0.04], [0.3, 0.048, 0.135, 0.038], [0.42, 0.036, 0.122, 0.044], [0.48, 0.018, 0.1, 0.056], [0.5, 0.003, 0.082, 0.07]]), white));
  for (const side of [1, -1]) {
    const wing = new Mesh(plate([[0.14, 0.03 * side], [-0.14, 0.46 * side], [-0.2, 0.46 * side], [-0.1, 0.03 * side]], 0.012), grey);
    wing.position.y = 0.072;
    wing.rotation.x = -0.07 * side;
    const tail = new Mesh(plate([[-0.36, 0.01 * side], [-0.46, 0.16 * side], [-0.5, 0.16 * side], [-0.47, 0.01 * side]], 0.008), grey);
    tail.position.y = 0.118;
    const engine = new Mesh(body([[-0.06, 0.012, 0.07, 0.046], [0.0, 0.021, 0.078, 0.034], [0.07, 0.02, 0.077, 0.035]]), blue);
    engine.position.set(0.01, -0.016, 0.17 * side);
    const inlet = new Mesh(new CylinderGeometry(0.016, 0.016, 0.004, 14).rotateZ(Math.PI / 2), glass);
    inlet.position.set(0.081, 0.04, 0.17 * side);
    made.add(wing, tail, engine, inlet);
  }
  const fin = new Mesh(plate([[-0.34, 0], [-0.45, 0.15], [-0.5, 0.15], [-0.47, 0]], 0.01), blue);
  fin.rotation.x = -Math.PI / 2;
  fin.position.set(0, 0.12, 0.005);
  const windows = new Mesh(new BoxGeometry(0.5, 0.008, 0.0955), glass);
  windows.position.set(0.02, 0.1, 0);
  const cockpit = new Mesh(body([[0.4, 0.03, 0.125, 0.1], [0.445, 0.024, 0.115, 0.098], [0.465, 0.01, 0.108, 0.096]]), glass);
  made.add(fin, windows, cockpit);
  return made;
}

/** One car of the train, about a third as long as the whole. {@code engine}: the one in front, with a long nose. */
function car(engine: boolean): Group {
  const [white, red, glass, dark] = [paint(0xeef1f4, 0.3), paint(0xb4232a, 0.35), paint(0x15202b, 0.1), paint(0x2a2d31, 0.8)];
  const made = new Group();
  made.add(new Mesh(body(engine
    ? [[-0.17, 0.046, 0.13, 0.03, 0.75], [0.04, 0.046, 0.13, 0.03, 0.75], [0.12, 0.038, 0.1, 0.03, 0.5], [0.18, 0.014, 0.055, 0.032, 0.2]]
    : [[-0.165, 0.046, 0.13, 0.03, 0.75], [0.165, 0.046, 0.13, 0.03, 0.75]]), white));
  const long = engine ? 0.2 : 0.3;
  const middle = engine ? -0.06 : 0;
  const windows = new Mesh(new BoxGeometry(long, 0.022, 0.094), glass);
  windows.position.set(middle, 0.096, 0);
  const stripe = new Mesh(new BoxGeometry(long + 0.02, 0.014, 0.0945), red);
  stripe.position.set(middle, 0.058, 0);
  const wheels = new Mesh(new BoxGeometry(0.24, 0.03, 0.06), dark);
  wheels.position.set(-0.01, 0.016, 0);
  // What the class sees most, from high above: a dark roof between red edges.
  const edges = new Mesh(new BoxGeometry(long, 0.006, 0.084), red);
  edges.position.set(middle, 0.129, 0);
  const roof = new Mesh(new BoxGeometry(long - 0.02, 0.008, 0.046), dark);
  roof.position.set(middle, 0.131, 0);
  made.add(windows, stripe, wheels, edges, roof);
  if (engine) made.add(new Mesh(body([[0.045, 0.034, 0.126, 0.1, 0.5], [0.1, 0.03, 0.11, 0.09, 0.4], [0.115, 0.02, 0.1, 0.088, 0.3]]), glass));
  return made;
}

export const WAKE_STRENGTH = 0.4;

/** The white water behind a ship, lying flat on the sea. */
function wake(): Mesh<BufferGeometry, MeshBasicMaterial> {
  const shape = plate([[0.3, 0.05], [-1.5, 0.3], [-1.5, 0.17], [-0.48, 0.02], [-0.48, -0.02], [-1.5, -0.17], [-1.5, -0.3], [0.3, -0.05]], 0.001);
  const at = shape.getAttribute("position");
  const shade: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const strength = Math.max(0, (at.getX(i) + 1.5) / 1.8) ** 1.5;
    shade.push(strength, strength, strength);
  }
  shape.setAttribute("color", new Float32BufferAttribute(shade, 3));
  return new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: WAKE_STRENGTH, blending: AdditiveBlending, depthWrite: false }));
}

export interface Vehicle3D {
  /** What moves along the way, in order. Each follows the one before it at {@code gap}, in lengths of the vehicle. */
  cars: Group[];
  gap: number;
  /** How much larger than the others it is drawn. */
  scale?: number;
  /** The white water behind a ship, for as long as it moves. */
  wake?: Mesh<BufferGeometry, MeshBasicMaterial>;
}

export const VEHICLES: Record<"SHIP" | "PLANE" | "TRAIN", () => Vehicle3D> = {
  SHIP: () => {
    const [made, behind] = [ship(), wake()];
    made.add(behind);
    return { cars: [made], gap: 0, wake: behind };
  },
  PLANE: () => ({ cars: [plane()], gap: 0 }),
  // Seen from above a train is a narrow line, where a ship or a plane is broad: it is drawn larger to be known for one.
  TRAIN: () => ({ cars: [car(true), car(false), car(false)], gap: 0.36, scale: 1.9 }),
};
