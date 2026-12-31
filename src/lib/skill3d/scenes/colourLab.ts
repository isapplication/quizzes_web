import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { made, type Spot, type Uniform } from "../common";
import { type ColourLabFeedback, type ColourLabLevel, type ColourLabWork, LIGHTS } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { plank, post } from "../woodwork";
import { worn } from "../worn";

/*
 * Colour lab: three stage lamps, red, green and blue, meet on the white screen of a small open-air theatre. The left pool of
 * light is the one to match, the right pool is the learner's.
 */

// ---------------------------------------------------------------- amounts of light

const BRIGHTEST = 10;

/** What a mix of amounts from 0 to 10 looks like: red, green and blue light from 0 to 1, added as a phone or a TV adds them. */
export const lightOf = (mix: readonly number[]): [red: number, green: number, blue: number] => [mix[0] / BRIGHTEST, mix[1] / BRIGHTEST, mix[2] / BRIGHTEST];
/** One lamp a step stronger; the strongest goes out. */
export const withStronger = (mix: readonly number[], lamp: number): number[] => mix.map((amount, i) => (i === lamp ? (amount + 1) % (BRIGHTEST + 1) : amount));

// ---------------------------------------------------------------- where everything is, in metres

const SCREEN = { wide: 7.7, high: 3.9, y: 3.15 };
/** The pools of light, one on each side of the middle. */
const POOL = { out: 1.86, y: 3.1, radius: 1.42 };
/** The three lights do not quite meet, so that the edge of the learner's pool shows what is in the mix. */
const APART = 0.3;
const LAMP_COLOURS = [0xff2010, 0x10d838, 0x2050ff];
const INK = 0x12324a;

// ---------------------------------------------------------------- the theatre

const ROOF = { wide: SCREEN.wide + 1.4, deep: 2.1, stripes: 16 };
/** The cloth lies on the roof this far, and hangs down in scallops after that. */
const LIES = 0.78;

function stripedCloth(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 64;
  const pen = canvas.getContext("2d")!;
  const wide = canvas.width / ROOF.stripes;
  for (let i = 0; i < ROOF.stripes; i++) {
    pen.fillStyle = i % 2 ? "#efe6d2" : "#a62a18";
    pen.fillRect(i * wide, 0, wide, canvas.height);
  }
  for (let i = 0; i < 600; i++) {
    pen.fillStyle = `rgba(40,20,10,${Math.random() * 0.08})`;
    pen.fillRect(Math.random() * canvas.width, 0, 1 + Math.random() * 2, canvas.height);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

function makeAwning(): Mesh {
  const cloth = new PlaneGeometry(ROOF.wide, ROOF.deep, 90, 20);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const down = 0.5 - position.getY(i) / ROOF.deep;
    if (down < LIES) {
      const front = down / LIES;
      position.setXYZ(i, x, 6.1 - front * 0.42 - Math.sin(front * Math.PI) * 0.1, -0.95 + front * 1.95);
    } else {
      const fall = (down - LIES) / (1 - LIES);
      const scallop = Math.abs(Math.sin((x / ROOF.wide + 0.5) * Math.PI * ROOF.stripes));
      position.setXYZ(i, x, 5.68 - fall * (0.24 + 0.16 * scallop), 1 + Math.sin(x * 9) * 0.015 * fall);
    }
  }
  cloth.computeVertexNormals();
  return made(cloth, new MeshStandardMaterial({ map: stripedCloth(), roughness: 0.95, side: DoubleSide }));
}

/** A dark box on a wooden floor, so that the pools are bright at every time of day. */
function makeTheatre(): Group {
  const theatre = new Group();
  for (let i = 0; i < 4; i++) theatre.add(plank([8.8, 0.3, 0.62], [0, 0.55, -0.95 + i * 0.64], { seed: i }));
  const foot = new BoxGeometry(0.3, 0.7, 2.3);
  const footWood = worn("wood", 0x6d4a2c);
  for (const x of [-3.8, 0, 3.8]) theatre.add(made(foot, footWood, [x, 0.1, 0]));

  const dark = new MeshStandardMaterial({ color: 0x0d0b10, roughness: 1 });
  const half = SCREEN.wide / 2 + 0.28;
  theatre.add(
    made(new BoxGeometry(SCREEN.wide + 0.8, SCREEN.high + 0.9, 0.08), dark, [0, SCREEN.y, -0.62]),
    made(new BoxGeometry(SCREEN.wide + 0.8, 0.08, 1.5), dark, [0, 5.38, 0.05]),
    plank([SCREEN.wide + 1.5, 0.24, 0.26], [0, 5.56, 0.8], { seed: 2, colour: 0x9a6b40 }),
    makeAwning(),
  );
  const wall = new BoxGeometry(0.08, SCREEN.high + 0.8, 1.4);
  for (const side of [-1, 1]) {
    theatre.add(made(wall, dark, [side * half, SCREEN.y, 0.05]));
    for (const z of [0.78, -0.7]) theatre.add(post(5, [side * (half + 0.1), 0.65, z]));
  }
  return theatre;
}

// ---------------------------------------------------------------- the signs over the pools

const signBoard = ([wide, high]: [number, number], at: Spot, seed: number): Group => {
  const board = plank([wide + 0.14, high + 0.11, 0.07], at, { seed });
  const paper = label("", { wide, tall: high, pixels: 512 });
  paper.position.z = 0.041;
  board.add(paper);
  return board;
};

const paint = (colour: number): MeshStandardMaterial => new MeshStandardMaterial({ color: colour, roughness: 0.7, emissive: colour, emissiveIntensity: 0.35 });
/** Painted signs lie this far in front of their board. */
const PAINTED = 0.046;

/** A target: this is the light to match. The page's five languages rule out words in the picture. */
function makeTargetSign(): Group {
  const board = signBoard([1.8, 0.35], [-POOL.out, 5.02, 0.62], 1);
  const ink = paint(INK);
  for (const shape of [new CircleGeometry(0.036, 24), new RingGeometry(0.07, 0.098, 36), new RingGeometry(0.128, 0.156, 40)]) board.add(made(shape, ink, [0, 0, PAINTED]));
  return board;
}

/** Red + green + blue: this is what the lamps make. */
function makeMixSign(): Group {
  const board = signBoard([1.8, 0.35], [POOL.out, 5.02, 0.62], 3);
  const dot = new CircleGeometry(0.115, 30);
  LAMP_COLOURS.forEach((colour, i) => board.add(made(dot, paint(colour), [(i - 1) * 0.52, 0, PAINTED])));
  for (const x of [-0.26, 0.26]) {
    const plus = label("+", { wide: 0.24, tall: 0.24, paper: null, share: 1, pixels: 96 });
    plus.position.set(x, 0, PAINTED);
    board.add(plus);
  }
  return board;
}

/** The amounts in the light to match, in the order of the lamps, for eyes that can't tell the colours apart. */
function makeNumberSign(mix: readonly number[]): Group {
  const board = signBoard([3.1, 0.38], [-POOL.out, 1.42, 0.62], 3);
  const dot = new CircleGeometry(0.1, 30);
  mix.forEach((amount, i) => {
    const number = label(String(amount), { wide: 0.5, tall: 0.36, paper: null, share: 0.92, pixels: 160 });
    number.position.set((i - 1) + 0.16, 0, PAINTED);
    board.add(made(dot, paint(LAMP_COLOURS[i]), [(i - 1) - 0.2, 0, PAINTED]), number);
  });
  return board;
}

// ---------------------------------------------------------------- the screen

/**
 * The screen works out its own light, so that both pools are true at every time of day: what a phone shows for the same three
 * amounts, with only the weave and the folds of the cloth on top.
 */
function makeScreen(wanted: Uniform<Vector3>, mine: Uniform<Vector3>, time: Uniform<number>): Mesh {
  const offsets = LIGHTS.map((_, i) => {
    const turn = Math.PI / 2 + (i * Math.PI * 2) / 3;
    return new Vector2(Math.cos(turn), Math.sin(turn)).multiplyScalar(APART);
  });
  const middle = (side: number) => `vec2(${(side * POOL.out).toFixed(2)}, ${(POOL.y - SCREEN.y).toFixed(2)})`;
  const material = new ShaderMaterial({
    uniforms: { uWanted: wanted, uMine: mine, uOffsets: { value: offsets }, uTime: time },
    vertexShader: /* glsl */`
      varying vec2 vPlace;
      void main() {
        vPlace = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uWanted, uMine;
      uniform vec2 uOffsets[3];
      uniform float uTime;
      varying vec2 vPlace;
      float pool(vec2 middle) {
        return 1.0 - smoothstep(${(POOL.radius - 0.1).toFixed(2)}, ${(POOL.radius + 0.06).toFixed(2)}, distance(vPlace, middle));
      }
      void main() {
        vec2 left = ${middle(-1)}, right = ${middle(1)};
        vec3 light = uWanted * pool(left) + uMine * vec3(pool(right + uOffsets[0]), pool(right + uOffsets[1]), pool(right + uOffsets[2]));
        vec2 thread = vPlace * 95.0;
        float seen = 1.0 - smoothstep(.6, 1.6, max(fwidth(thread.x), fwidth(thread.y)));
        float weave = 1.0 - .07 * seen * (.5 + .5 * sin(thread.x) * sin(thread.y));
        float folds = .97 + .03 * sin(vPlace.x * 2.1 + sin(vPlace.y * .9 + uTime * .5) * .8);
        vec3 cloth = vec3(.085, .085, .10) * (1.0 - max(light.r, max(light.g, light.b)));
        gl_FragColor = vec4(pow((cloth + light) * weave * folds, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const screen = new Mesh(new PlaneGeometry(SCREEN.wide, SCREEN.high), material);
  screen.position.set(0, SCREEN.y, -0.52);
  return screen;
}

// ---------------------------------------------------------------- the lamps

interface Lamp {
  figure: Group;
  beam: Mesh;
  /** From 0 to 1. */
  shine(power: number): void;
}

/** The light in the air. It ends before the screen, so that it never tints the pool. */
function makeBeam(from: Vector3, to: Vector3, colour: number, power: Uniform<number>): Mesh {
  const long = from.distanceTo(to);
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { uColour: { value: new Color(colour) }, uPower: power },
    vertexShader: /* glsl */`
      varying float vAlong;
      varying vec3 vNormalSeen, vSeen;
      void main() {
        vAlong = position.z;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vSeen = seen.xyz;
        vNormalSeen = normalMatrix * normal;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColour;
      uniform float uPower;
      varying float vAlong;
      varying vec3 vNormalSeen, vSeen;
      void main() {
        float far = clamp(vAlong / 2.1, 0.0, 1.0), facing = abs(dot(normalize(vNormalSeen), normalize(vSeen)));
        gl_FragColor = vec4(uColour * uPower * pow(1.0 - far, 1.8) * facing * .55, 1.0);
      }`,
  });
  const beam = new Mesh(new CylinderGeometry(1.2, 0.24, long, 36, 1, true).translate(0, long / 2, 0).rotateX(Math.PI / 2), material);
  beam.position.copy(from);
  beam.lookAt(to);
  beam.layers.set(1); // seen, but not mirrored in the water
  return beam;
}

/** Three stage lamps on tripods, which share their shapes and their metal. */
function makeLamps(): Lamp[] {
  const iron = worn("iron", 0x222222);
  const shell = new MeshStandardMaterial({ color: 0x2c2f34, metalness: 0.6, roughness: 0.45, side: DoubleSide });
  const tube = new CylinderGeometry(0.27, 0.22, 0.56, 32, 1, true).rotateX(Math.PI / 2);
  const back = new SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2);
  const lensShape = new CircleGeometry(0.25, 32);
  const frontRing = new TorusGeometry(0.275, 0.025, 10, 36);
  const backRing = new TorusGeometry(0.232, 0.035, 10, 36);
  const rib = new TorusGeometry(0.255, 0.012, 8, 32);
  const fork = new TorusGeometry(0.34, 0.025, 10, 28, Math.PI).rotateZ(Math.PI);
  const stem = new CylinderGeometry(0.03, 0.03, 0.3, 10);
  const legShape = new CylinderGeometry(0.018, 0.022, 0.46, 8).translate(0, -0.23, 0);
  const goal = new Vector3(POOL.out, POOL.y, -0.5);

  return LAMP_COLOURS.map((colour, i) => {
    const at = new Vector3(POOL.out + (i - 1) * 1.02, 0.62, 2.55);
    const lens = new MeshStandardMaterial({ color: colour, roughness: 0.12, emissive: colour, emissiveIntensity: 0 });
    // The learner looks at the lamps from behind: a glowing ring there tells them apart.
    const mark = new MeshStandardMaterial({ color: colour, roughness: 0.4, emissive: colour, emissiveIntensity: 0.25 });
    const head = new Group();
    head.add(made(tube, shell), made(back, shell, [0, 0, -0.28]), made(lensShape, lens, [0, 0, 0.2]), made(frontRing, mark, [0, 0, 0.28]), made(backRing, mark, [0, 0, -0.27]));
    for (const z of [-0.1, 0.02, 0.12]) head.add(made(rib, iron, [0, 0, z]));
    head.lookAt(goal.clone().sub(at));

    const figure = new Group();
    figure.add(head, made(fork, iron), made(stem, iron, [0, -0.48, 0]));
    for (let leg = 0; leg < 3; leg++) {
      const foot = made(legShape, iron, [0, -0.4, 0]);
      foot.rotation.set(Math.cos(leg * 2.1) * 0.75, 0, Math.sin(leg * 2.1) * 0.75);
      figure.add(foot);
    }
    figure.position.copy(at);

    const beamPower = { value: 0 };
    return {
      figure,
      beam: makeBeam(at, goal, colour, beamPower),
      shine(power) {
        lens.emissiveIntensity = power * 3.2;
        beamPower.value = power;
      },
    };
  });
}

// ---------------------------------------------------------------- the scene

/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };

function view(tall: number): View {
  const half = 4.35 - tall * 0.1;
  return {
    corners: [-half, half].flatMap((x) => [new Vector3(x, 0.1, 3), new Vector3(x, 6.35, 0.6)]),
    middle: new Vector3(0, 3.1, 0),
    direction: new Vector3(-0.08 * (1 - tall), 0.1 + tall * 0.05, 1),
  };
}

export const openColourLab: OpenScene<ColourLabLevel, ColourLabWork, ColourLabFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(0, 3, 0), shadowReach: 11, birdRoom: { low: 9, high: 20 } });
  const { scene, sound } = stage;

  let work: ColourLabWork = tries.at(-1)?.work ?? { mix: LIGHTS.map(() => 0), numbers: false };
  let isSolved = wasSolved;
  let isPlaying = false;

  /** How strongly the lamps shine now; they follow the learner's amounts. */
  const powers = new Vector3(...lightOf(work.mix));
  const lamps = makeLamps();
  const numberSign = makeNumberSign(level.mix);
  numberSign.visible = Boolean(work.numbers);
  scene.add(
    makeTheatre(), makeTargetSign(), makeMixSign(), numberSign,
    makeScreen({ value: new Vector3(...lightOf(level.mix)) }, { value: powers }, stage.time),
    ...lamps.flatMap(({ figure, beam }) => [figure, beam]),
  );

  const goal = new Vector3();
  stage.onMove((seconds) => {
    powers.lerp(goal.set(...lightOf(work.mix)), calm ? 1 : 1 - Math.exp(-seconds * 11));
    powers.toArray().forEach((power, i) => lamps[i].shine(power));
  });

  function show(wanted: ColourLabWork) {
    numberSign.visible = wanted.numbers;
    if (isSolved) return;
    const changed = wanted.mix.find((amount, i) => amount !== work.mix[i]);
    if (changed !== undefined) sound.note(260 + changed * 40, { volume: 0.04, lasts: 0.12 });
    work = wanted;
  }

  function tapLamp(event: MouseEvent) {
    if (isSolved || isPlaying) return;
    const touched = stage.touched(event, lamps.map(({ figure }) => figure));
    if (touched) onChange({ ...work, mix: withStronger(work.mix, lamps.findIndex(({ figure }) => figure === touched.thing)) });
  }
  box.addEventListener("click", tapLamp);

  makeBeach(stage, {
    radius: 9,
    isClear: (x, z) => Math.abs(x) < 5 && z > -1.6,
    palms: [[-7.8, -3.2, 9.8, 2.7], [8, -3.6, 8.8, 0.3], [-6.2, -5.6, 7.6, 3.5]],
    lanterns: [{ x: -4.9, z: 1.5, scale: 1.9 }, { x: 5, z: 1.5, scale: 1.9 }],
    children: [{ look: "boy", x: -5.6, z: -0.2, scale: 2.35, facing: 0.5 }, { look: "girl", x: 5.8, z: -0.2, scale: 2.3, facing: -0.5 }],
    crab: { left: -4.2, right: 0.2, z: 3, scale: 1.2 },
    butterfly: { places: [[-4.9, 1.35, 1.5], [5, 1.35, 1.5], [-3.9, 5.9, 0.9], [3.9, 5.9, 0.9]], scale: 0.95 },
  });
  stage.start();

  return {
    show,
    async play({ solved }, checked) {
      show(checked);
      isSolved = solved;
      if (!solved) {
        sound.miss();
        isPlaying = true;
        await stage.wait(LOOK_MS.wrong);
        isPlaying = false;
        return;
      }
      stage.cheer(new Vector3(0, 6.2, 1.2), { up: 7, wide: 4.4, size: 0.17 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", tapLamp);
      stage.dispose();
    },
  };
};
