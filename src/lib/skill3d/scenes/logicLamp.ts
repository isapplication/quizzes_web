import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, PointLight, ShaderMaterial,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { freeTree, made, madeMany, type Spot, turned } from "../common";
import type { Gate, LogicLampFeedback, LogicLampLevel, LogicLampWork } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { lashing, plank, post } from "../woodwork";
import { worn } from "../worn";

/*
 * Logic lamp: levers, copper wires and gates on a wooden board decide when the lighthouse shines. The lamp follows the
 * learner's own gates, which is no secret. Whether it does what the level wants, only the server says.
 */

// ---------------------------------------------------------------- the logic

const GATES: Record<Gate, (a: boolean, b: boolean) => boolean> = {
  AND: (a, b) => a && b,
  OR: (a, b) => a || b,
  XOR: (a, b) => a !== b,
  NAND: (a, b) => !(a && b),
};

/** The lamp for one setting of the switches. It stays dark while a gate is missing. */
export function isLampLit(gates: LogicLampWork["gates"], switches: boolean[]): boolean {
  let isLit = switches[0];
  for (const [i, gate] of gates.entries()) {
    if (!gate) return false;
    isLit = GATES[gate](isLit, switches[i + 1]);
  }
  return isLit;
}

/** Every setting of the switches, counted up as the server does: 00, 01, 10, 11, with A first. */
export const settingsOf = (inputs: number): boolean[][] =>
  Array.from({ length: 2 ** inputs }, (_, count) => Array.from({ length: inputs }, (_, i) => Boolean((count >> (inputs - 1 - i)) & 1)));

/** The last setting that lights the lamp, to end a solved round in its light. */
export const litSetting = (gates: LogicLampWork["gates"], inputs: number): boolean[] =>
  settingsOf(inputs).findLast((switches) => isLampLit(gates, switches)) ?? Array<boolean>(inputs).fill(false);

// ---------------------------------------------------------------- the lighthouse

const TOWER = 6.5;
const LAMP_Y = TOWER + 0.72;
const thickAt = (y: number) => 1.18 - 0.42 * Math.pow(y / TOWER, 0.8);
const roundSpots = (count: number, radius: number, y: number): Spot[] =>
  Array.from({ length: count }, (_, i) => [Math.cos((i / count) * Math.PI * 2) * radius, y, Math.sin((i / count) * Math.PI * 2) * radius]);

function makeTower(iron: MeshStandardMaterial, bronze: MeshStandardMaterial): Group {
  const white = worn("paint", 0xf1ece0);
  const red = worn("paint", 0xc23a26);
  const tower = new Group();
  const bands = 5;
  for (let band = 0; band < bands; band++) {
    const heights = Array.from({ length: 7 }, (_, i) => (TOWER / bands) * (band + i / 6));
    tower.add(made(turned(heights.map((y) => [thickAt(y), y]), 56), band % 2 ? red : white));
  }
  tower.add(
    made(turned([[0, 0], [1.42, 0], [1.42, 0.25], [1.24, 0.34], [0, 0.34]], 56), new MeshStandardMaterial({ color: 0x9d9484, roughness: 0.95 })),
    made(turned([[0.7, 0], [1.12, 0.14], [1.16, 0.24], [0, 0.24]], 48), white, [0, TOWER - 0.06, 0]),
    madeMany(new CylinderGeometry(0.016, 0.016, 0.46, 6), iron, roundSpots(16, 1.08, TOWER + 0.4)),
    madeMany(new TorusGeometry(1.08, 0.018, 8, 56).rotateX(Math.PI / 2), iron, [[0, TOWER + 0.42, 0], [0, TOWER + 0.63, 0]]),
    madeMany(new BoxGeometry(0.035, 0.88, 0.035), iron, roundSpots(8, 0.57, LAMP_Y - 0.07)),
    made(turned([[0.72, 0], [0.66, 0.1], [0.4, 0.36], [0.12, 0.52], [0.09, 0.62], [0, 0.62]], 40), red, [0, LAMP_Y + 0.36, 0]),
    made(new SphereGeometry(0.1, 18, 12), bronze, [0, LAMP_Y + 1.05, 0]),
  );

  const door = new Group();
  door.add(
    plank([0.62, 1.15, 0.1], [0, 0.92, 0], { seed: 3, colour: 0x6d4a2c, along: "y" }),
    made(new TorusGeometry(0.31, 0.05, 8, 24, Math.PI), iron, [0, 1.5, 0.03]),
    made(new SphereGeometry(0.04, 12, 8), bronze, [0.2, 0.9, 0.08]),
  );
  door.position.z = 1.14;
  const windows = [2.8, 4.6].map((y): Spot => [0, y, thickAt(y) + 0.02]);
  tower.add(
    door,
    madeMany(new CircleGeometry(0.17, 28), new MeshStandardMaterial({ color: 0x1a2a36, roughness: 0.1, envMapIntensity: 1.5 }), windows),
    madeMany(new TorusGeometry(0.18, 0.035, 8, 28), iron, windows),
  );
  return tower;
}

/** Light in the air: strongest at the lamp, and only where the eye looks along it. */
const beamPaint = () => new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: AdditiveBlending,
  uniforms: { uPower: { value: 0 } },
  vertexShader: /* glsl */`
    varying float vAlong;
    varying vec3 vNormalSeen, vSeen;
    void main() {
      vAlong = uv.y;
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vSeen = seen.xyz;
      vNormalSeen = normalMatrix * normal;
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: /* glsl */`
    uniform float uPower;
    varying float vAlong;
    varying vec3 vNormalSeen, vSeen;
    void main() {
      float facing = abs(dot(normalize(vNormalSeen), normalize(vSeen)));
      gl_FragColor = vec4(vec3(1.0, .80, .45) * uPower * pow(vAlong, 1.7) * facing * facing * .55, 1.0);
    }`,
});

/** {@code shine(0 to 1)} sets how bright the lamp is. */
function makeLighthouse(iron: MeshStandardMaterial, bronze: MeshStandardMaterial) {
  const pane = new MeshStandardMaterial({ color: 0xffefc8, roughness: 0.08, envMapIntensity: 1.3, transparent: true, opacity: 0.42, emissive: 0xffb74a, emissiveIntensity: 0 });
  const fire = new MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffd27a, emissiveIntensity: 0 });
  const flame = made(new SphereGeometry(0.24, 24, 18), fire, [0, LAMP_Y, 0]);
  flame.castShadow = false;
  const light = new PointLight(0xffc873, 0, 34, 1.2);
  light.position.set(0, LAMP_Y, 1.2);

  const air = beamPaint();
  const beams = new Group();
  for (const side of [-1, 1]) {
    const beam = new Mesh(new CylinderGeometry(0.22, 1.9, 15, 40, 1, true).translate(0, -7.5, 0).rotateZ((side * Math.PI) / 2), air);
    beam.layers.set(1);
    beams.add(beam);
  }
  beams.position.y = LAMP_Y;

  const lighthouse = new Group();
  lighthouse.add(makeTower(iron, bronze), made(new CylinderGeometry(0.56, 0.56, 0.86, 32), pane, [0, LAMP_Y - 0.07, 0]), flame, light, beams);
  return {
    lighthouse,
    beams,
    shine(power: number) {
      fire.emissiveIntensity = power * 9;
      pane.emissiveIntensity = power * 1.6;
      light.intensity = power * 60;
      air.uniforms.uPower.value = power;
      beams.visible = power > 0.01;
    },
  };
}

// ---------------------------------------------------------------- the board

const WIDE = 5.8;
const HIGH = 3.7;
/** The front of the planks. */
const FACE = 0.1;
/** Where the cable leaves the board. */
const CABLE_Y = HIGH - 0.25;

function makeBoard(bronze: MeshStandardMaterial): Group {
  const board = new Group();
  for (let i = 0; i < 5; i++) board.add(plank([WIDE + (i % 2) * 0.1, HIGH / 5 - 0.02, 0.16], [0, (HIGH / 5) * (i + 0.5), 0], { seed: i }));
  for (const x of [-WIDE / 2 - 0.15, WIDE / 2 + 0.15]) {
    board.add(
      post(HIGH + 1.9, [x, -1.3, -0.05], { thick: 0.17 }),
      made(new SphereGeometry(0.18, 20, 14), bronze, [x, HIGH + 0.7, -0.05]),
      lashing([x, 0.45, -0.05], 0.185),
      lashing([x, HIGH - 0.6, -0.05], 0.185),
    );
  }
  return board;
}

type Turn = [x: number, y: number];
const copper = () => new MeshStandardMaterial({ color: 0xb8683a, metalness: 0.85, roughness: 0.32, emissive: 0xff9a1e, emissiveIntensity: 0 });

/** A bent copper wire through all the places in {@code turns}. It glows when its paint does. */
function makeWire(turns: Turn[], paint: MeshStandardMaterial): Group {
  const depth = FACE + 0.06;
  const wire = new Group();
  turns.slice(1).forEach(([x, y], i) => {
    const [fromX, fromY] = turns[i];
    const piece = made(new CylinderGeometry(0.045, 0.045, Math.hypot(x - fromX, y - fromY), 12), paint, [(fromX + x) / 2, (fromY + y) / 2, depth]);
    piece.rotation.z = Math.atan2(y - fromY, x - fromX) - Math.PI / 2;
    wire.add(piece);
  });
  wire.add(madeMany(new SphereGeometry(0.062, 16, 12), paint, turns.slice(1, -1).map(([x, y]): Spot => [x, y, depth])));
  return wire;
}

interface Lever {
  lever: Group;
  handle: Group;
  bulb: MeshStandardMaterial;
  /** -1 down, 1 up, and between them while it moves. */
  tilt: number;
}

/** Returns a maker of levers with a letter and a bulb, which share their shapes. A lever has the number of its switch as name. */
function leverMaker(iron: MeshStandardMaterial, bronze: MeshStandardMaterial): (letter: string, i: number, y: number) => Lever {
  const brass = new MeshStandardMaterial({ color: 0xc9a05a, metalness: 0.2, roughness: 0.5, emissive: 0xc9a05a, emissiveIntensity: 0.22 });
  const knobPaint = new MeshStandardMaterial({ color: 0xd02a14, roughness: 0.25, emissive: 0xd02a14, emissiveIntensity: 0.4 });
  const slotPaint = new MeshStandardMaterial({ color: 0x120c08, roughness: 1 });
  const plate = new BoxGeometry(1.42, 0.8, 0.05);
  const slot = new BoxGeometry(0.13, 0.56, 0.02);
  const hinge = new CylinderGeometry(0.09, 0.09, 0.1, 18).rotateX(Math.PI / 2);
  const rod = new CylinderGeometry(0.035, 0.045, 0.42, 12).translate(0, 0.21, 0);
  const knob = new SphereGeometry(0.105, 22, 16);
  const ball = new SphereGeometry(0.13, 22, 16);
  const socket = new TorusGeometry(0.145, 0.025, 8, 26);
  return (letter, i, y) => {
    const handle = new Group();
    handle.add(made(rod, iron), made(knob, knobPaint, [0, 0.44, 0]));
    handle.position.z = 0.08;
    const bulb = new MeshStandardMaterial({ color: 0xffe9b8, roughness: 0.15, emissive: 0xffa626, emissiveIntensity: 0 });
    const sign = label(letter, { wide: 0.34, tall: 0.4, share: 0.95, hasGrain: false });
    sign.position.set(-0.46, 0, 0.035);
    const lever = new Group();
    lever.add(made(plate, brass), made(slot, slotPaint, [0, 0, 0.03]), made(hinge, iron, [0, 0, 0.06]), handle, made(ball, bulb, [0.5, 0, 0.12]), sign, made(socket, bronze, [0.5, 0, 0.05]));
    lever.position.set(-2.05, y, FACE);
    lever.name = String(i);
    return { lever, handle, bulb, tilt: -1 };
  };
}

const UNKNOWN = "?";

function makeGate(x: number, y: number, bronze: MeshStandardMaterial): { box: Group; write(name: string): void } {
  const box = new Group();
  box.add(made(turned([[0, 0], [0.62, 0], [0.62, 0.1], [0.56, 0.16], [0, 0.16]], 48).rotateX(Math.PI / 2).scale(1, 0.74, 1), bronze));
  box.position.set(x, y, FACE + 0.02);
  let sign: Mesh | null = null;
  function write(name: string) {
    if (sign) {
      box.remove(sign);
      freeTree(sign);
    }
    sign = label(name, { wide: 0.92, tall: 0.42, share: 0.92, hasGrain: false });
    sign.position.z = 0.175;
    box.add(sign);
  }
  write(UNKNOWN);
  return { box, write };
}

/** The levers, gates and wires of one level: A and B go into the first gate, its wire and C into the second. */
function makeCircuit(inputs: number, iron: MeshStandardMaterial, bronze: MeshStandardMaterial) {
  const hasTwoGates = inputs === 3;
  const leverYs = hasTwoGates ? [3.18, 2.18, 1.18] : [2.95, 1.55];
  const leverEnd = -1.35;
  const gateY = (leverYs[0] + leverYs[1]) / 2;
  const gateX = hasTwoGates ? -0.05 : 0.65;
  const second = { x: 1.72, y: 1.72 };
  const boardEnd = WIDE / 2 + 0.1;

  /** From a lever or a gate, bent down or up in front of the gate, into its upper or lower side. */
  const into = (fromX: number, fromY: number, toX: number, toY: number): Turn[] => [[fromX, fromY], [toX - 0.85, fromY], [toX - 0.85, toY], [toX - 0.5, toY]];
  const out = (fromX: number, fromY: number, bendX: number): Turn[] => [[fromX + 0.58, fromY], [bendX, fromY], [bendX, CABLE_Y], [boardEnd + 0.1, CABLE_Y]];

  const circuit = new Group();
  const lay = (turns: Turn[]) => {
    const paint = copper();
    circuit.add(makeWire(turns, paint));
    return paint;
  };
  const makeLever = leverMaker(iron, bronze);
  const levers = leverYs.map((y, i) => makeLever("ABC"[i], i, y));
  const gateSpots: Turn[] = hasTwoGates ? [[gateX, gateY], [second.x, second.y]] : [[gateX, gateY]];
  const gates = gateSpots.map(([x, y]) => makeGate(x, y, bronze));
  gateSpots.forEach(([x, y], i) => {
    const tag = label(String(i + 1), { wide: 0.4, tall: 0.24, share: 0.95, hasGrain: false });
    tag.position.set(x, y + 0.66, FACE + 0.01);
    circuit.add(tag);
  });
  circuit.add(...levers.map(({ lever }) => lever), ...gates.map(({ box }) => box));

  const inputWires = [lay(into(leverEnd, leverYs[0], gateX, gateY + 0.16)), lay(into(leverEnd, leverYs[1], gateX, gateY - 0.16))];
  if (!hasTwoGates) return { circuit, levers, gates, inputWires, middleWire: null, outWire: lay(out(gateX, gateY, boardEnd - 0.6)) };
  inputWires.push(lay(into(leverEnd, leverYs[2], second.x, second.y - 0.16)));
  const middleWire = lay(into(gateX + 0.58, gateY, second.x, second.y + 0.16));
  return { circuit, levers, gates, inputWires, middleWire, outWire: lay(out(second.x, second.y, boardEnd - 0.25)) };
}

/** Returns a painter of the row of round marks: one for each setting of the switches, empty until it was tested. */
function markPainter(settings: number, bronze: MeshStandardMaterial): { row: Group; paint(marks: boolean[]): void } {
  const enamel = (colour: number) => new MeshStandardMaterial({ color: colour, roughness: 0.3, emissive: colour, emissiveIntensity: 0.7 });
  const right = enamel(0x1f8a3f);
  const wrong = enamel(0xc02a12);
  const waiting = new MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.9 });
  const disc = new CylinderGeometry(0.21, 0.21, 0.06, 28).rotateX(Math.PI / 2);
  const gap = Math.min(0.62, 4.6 / settings);
  const spots = Array.from({ length: settings }, (_, i): Spot => [(i - (settings - 1) / 2) * gap, 0.38, FACE]);
  const row = new Group();
  row.add(madeMany(new TorusGeometry(0.215, 0.025, 8, 30), bronze, spots.map(([x, y, z]) => [x, y, z + 0.02])));
  const discs = spots.map((spot) => made(disc, waiting, spot));
  const signs = [true, false].map((isRight) => {
    const sign = label(isRight ? "✓" : "✗", { wide: 0.3, tall: 0.3, paper: null, ink: "#ffffff", share: 0.95 });
    return spots.map(([x, y]) => {
      const copy = sign.clone();
      copy.position.set(x, y, FACE + 0.045);
      copy.visible = false;
      return copy;
    });
  });
  row.add(...discs, ...signs.flat());
  const [ticks, crosses] = signs;
  return {
    row,
    paint(marks) {
      discs.forEach((one, i) => {
        const isTested = i < marks.length;
        const tested = marks[i] ? right : wrong;
        one.material = isTested ? tested : waiting;
        ticks[i].visible = isTested && marks[i];
        crosses[i].visible = isTested && !marks[i];
      });
    },
  };
}

// ---------------------------------------------------------------- the scene

/** The test shows each setting this long; eight settings go faster, so that all of it stays within 6 seconds. */
const caseMs = (settings: number) => (settings > 4 ? 500 : 620);
const CALM_CASE_MS = 250;
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 500, solved: 1900, solvedCalm: 1000 };
const LIT = 1.5;

export const openLogicLamp: OpenScene<LogicLampLevel, LogicLampWork, LogicLampFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const { inputs } = level;
  const settings = settingsOf(inputs);
  const iron = worn("iron", 0x222222);
  const bronze = worn("bronze", 0xc08c46);
  const { lighthouse, beams, shine } = makeLighthouse(iron, bronze);
  const { circuit, levers, gates: gateBoxes, inputWires, middleWire, outWire } = makeCircuit(inputs, iron, bronze);
  const marks = markPainter(settings.length, bronze);
  const board = makeBoard(bronze);
  board.add(circuit, marks.row);
  const cable = made(new BufferGeometry(), outWire);

  function hangCable() {
    const from = new Vector3(WIDE / 2 + 0.15, CABLE_Y, 0.1).add(board.position);
    const to = new Vector3(-0.2, LAMP_Y - 0.55, 0.6).add(lighthouse.position);
    const low = from.clone().lerp(to, 0.5);
    low.y -= 0.9;
    cable.geometry.dispose();
    cable.geometry = new TubeGeometry(new CatmullRomCurve3([from, low, to]), 40, 0.035, 8);
  }

  /** On a phone held upright the lighthouse stands behind the board. */
  function view(tall: number): View {
    const isTall = tall > 0.45;
    board.position.set(isTall ? 0 : -1.9, 0.85, 0);
    lighthouse.position.set(isTall ? 1.2 : 4.3, -0.25, isTall ? -4.2 : -2.4);
    hangCable();
    const corners: Spot[] = isTall ? [[-3.1, 0.1, 1], [3.1, 0.1, 1], [-1, 9.1, -4.2], [3, 9.1, -4.2]] : [[-5.1, 0.1, 1], [6, 0.1, 1], [-5.1, 5.4, 0], [6, 8.7, -2.4]];
    return {
      corners: corners.map((corner) => new Vector3(...corner)),
      middle: new Vector3(isTall ? 0 : 0.4, 4, 0),
      direction: new Vector3(isTall ? 0 : 0.06, 0.08 + tall * 0.05, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(1, 3, 0), shadowReach: 12, birdRoom: { low: 10, high: 21 } });
  const { scene, sound } = stage;
  scene.add(board, lighthouse, cable);

  // ---- what the board shows

  let gates: LogicLampWork["gates"] = Array(inputs - 1).fill(null);
  /** The levers in the picture. The test moves them, so they may differ from the learner's. */
  let switches = Array<boolean>(inputs).fill(false);
  let learnersSwitches = switches;
  let isSolved = wasSolved;
  let isTesting = false;

  function glow() {
    const isLit = isLampLit(gates, switches);
    switches.forEach((isOn, i) => {
      inputWires[i].emissiveIntensity = isOn ? LIT : 0;
      levers[i].bulb.emissiveIntensity = isOn ? 3 : 0;
    });
    if (middleWire) middleWire.emissiveIntensity = isLampLit(gates.slice(0, 1), switches) ? LIT : 0;
    outWire.emissiveIntensity = isLit ? LIT : 0;
  }

  function setLevers(wanted: boolean[]) {
    switches = [...wanted];
    glow();
  }

  /** Returns whether a gate was changed. */
  function setGates(wanted: LogicLampWork["gates"]): boolean {
    let hasChanged = false;
    gates = gates.map((before, i) => {
      const gate = wanted[i] ?? null;
      if (gate === before) return before;
      hasChanged = true;
      gateBoxes[i].write(gate ?? UNKNOWN);
      return gate;
    });
    return hasChanged;
  }

  function show(wanted: LogicLampWork) {
    if (isTesting) return;
    if (!isSolved && setGates(wanted.gates)) {
      sound.thud();
      marks.paint([]);
    }
    const flipped = learnersSwitches.findIndex((isOn, i) => isOn !== wanted.switches[i]);
    if (flipped >= 0) {
      learnersSwitches = [...wanted.switches];
      switches = learnersSwitches;
      sound.note(switches[flipped] ? 392 : 262, { volume: 0.07, lasts: 0.15 });
    }
    glow();
  }

  // ---- movement

  let power = 0;
  stage.onMove((seconds, clock) => {
    levers.forEach((lever, i) => {
      lever.tilt += ((switches[i] ? 1 : -1) - lever.tilt) * (1 - Math.exp(-seconds * 14));
      lever.handle.rotation.x = Math.PI / 2 - lever.tilt * 0.95;
    });
    power = MathUtils.lerp(power, isLampLit(gates, switches) ? 1 : 0, 1 - Math.exp(-seconds * 6));
    shine(power);
    beams.rotation.y = calm ? 0.35 : clock * 0.55;
  });

  // ---- touch

  function flipLever(event: MouseEvent) {
    if (isTesting) return;
    const lever = stage.touched(event, levers.map((one) => one.lever));
    if (!lever) return;
    const flipped = Number(lever.thing.name);
    // After a solved test the levers stand somewhere else than the page knows: what the page sends next must count as new.
    learnersSwitches = switches;
    onChange({ gates, switches: switches.map((isOn, i) => (i === flipped ? !isOn : isOn)) });
  }
  box.addEventListener("click", flipLever);

  makeBeach(stage, {
    radius: 8.5,
    isClear: (x, z) => (Math.abs(x + 1) < 4 && z > -1.5) || Math.hypot(x - 4.3, z + 2.4) < 1.8,
    palms: [[-7.2, -3.2, 9.2, 2.7], [-5.8, -5.4, 7.4, 3.4], [7.6, -4.6, 7, 0.3]],
    lanterns: [{ x: -5.3, z: 0.9, scale: 1.8 }, { x: 5.9, z: 0.9, scale: 1.8 }],
    children: [{ look: "girl", x: 3.45, z: -0.5, scale: 2.2, facing: -0.35 }, { look: "boy", x: -5.9, z: -0.7, scale: 2.3, facing: 0.5 }],
    crab: { left: -4.6, right: 5.2, z: 2.3, scale: 1.1 },
    butterfly: { places: [[-4.95, 5.6, -0.1], [1.15, 5.6, -0.1], [-5.3, 1.2, 0.9], [5.9, 1.2, 0.9]], scale: 0.9 },
  });
  const lastTry = tries.at(-1);
  if (lastTry) {
    setGates(lastTry.work.gates);
    marks.paint(lastTry.feedback.cases);
    if (isSolved) setLevers(litSetting(gates, inputs));
  }
  stage.start();

  return {
    show,
    /** Tries every setting of the switches, one after the other, for all to see. */
    async play({ solved, feedback }, work) {
      show(work);
      isTesting = true;
      marks.paint([]);
      for (const [i, setting] of settings.entries()) {
        setLevers(setting);
        marks.paint(feedback.cases.slice(0, i + 1));
        sound.note(feedback.cases[i] ? 523 : 220, { volume: 0.08, lasts: 0.3 });
        await stage.wait(calm ? CALM_CASE_MS : caseMs(settings.length));
      }
      isSolved = solved;
      if (solved) {
        setLevers(litSetting(gates, inputs));
        stage.cheer(board.position.clone().add(new Vector3(1.4, HIGH + 0.8, 0.8)), { up: 8, wide: 4, size: 0.18 });
        await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
      } else {
        sound.miss();
        await stage.wait(LOOK_MS.wrong);
        // Back to where the learner had them, as the page still shows them.
        setLevers(learnersSwitches);
      }
      isTesting = false;
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", flipLever);
      stage.dispose();
    },
  };
};
