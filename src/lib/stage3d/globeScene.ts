import {
  AdditiveBlending, BackSide, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, LinearFilter,
  Mesh, MeshBasicMaterial, type Object3D, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Quaternion, RepeatWrapping, RingGeometry, Scene, ShaderMaterial, SphereGeometry, Sprite,
  SpriteMaterial, SRGBColorSpace, type Texture, TubeGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { DESERTS, LAKES, LAND, MOUNTAINS, type Outline } from "@/lib/globeLand";
import { alongWay, type Direction, direction, onWay, type Way, wayLength } from "@/lib/globePath";
import { type GlobeView, type Vehicle, waysOf } from "@/lib/globeTrek";
import { type OpenPicture3D, TIMED_PICTURES, tooSlow } from "@/lib/picture3d";
import { AIR_FRAGMENT, EARTH_FRAGMENT, EARTH_VERTEX, MAP_VERTEX, PAINT_GROUND, PAINT_RELIEF } from "./globeShaders";
import { type Vehicle3D, VEHICLES, WAKE_STRENGTH } from "./globeVehicles";

/*
 * Globe Trek's Earth on the class screen: lit by a sun, with clouds, air and stars, the route as a line, and the ship,
 * plane or train on it. Unlike the other 3D pictures this one never stands on a table, so it has a stage of its own; like
 * them it is only ever fetched with import(), and reports a slow device or a lost picture the same way (picture3d.ts).
 * The Earth is painted once, in strips so that no single picture is held up, and then only lit.
 */

const VIEW_DEGREES = 32;
/** How far the camera is from the middle of the Earth, in its radius: on the way, and at a stop. */
const FAR = 3.9;
const NEAR = 2.35;
/** How tall a vehicle, a stop and its name are on the screen: a share of their distance from the camera. */
const VEHICLE_SIZE = 0.062;
const STOP_SIZE = 0.0055;
const NAME_SIZE = 0.03;
/** The line of the route stands this far above the ground. */
const LINE_HEIGHT = 1.006;
const LINE_STEPS = 96;
const LINE_SIDES = 6;
const PAINT_STRIPS = 8;
/** With nothing under way the Earth only drifts: 30 pictures a second are enough. */
const DRIFT_GAP_MS = 32;
const LEFT_ALONE_MS = 6_000;
/** The sun seen from behind the camera: up, and to the left, so that the edge of the night is in the picture. */
const SUN = new Vector3(-0.62, 0.42, 0.66).normalize();
const NORTH = new Vector3(0, 1, 0);

const vector = (d: Direction, high = 1) => new Vector3(d[0] * high, d[1] * high, d[2] * high);

/** The land, the mountains and the deserts, each in a colour of its own, as the map the Earth is painted from. */
function drawLand(high: number): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = 2 * high;
  sheet.height = high;
  const c = sheet.getContext("2d");
  if (!c) throw new Error("no 2D picture to draw the land on");
  c.fillStyle = "#000";
  c.fillRect(0, 0, sheet.width, sheet.height);
  const way = (points: Outline) => points.forEach(([lon, lat], i) => (i === 0 ? c.moveTo(lon, lat) : c.lineTo(lon, lat)));
  // A shape that runs past 180 degrees comes back on the other side.
  for (const turn of [0, -360]) {
    c.setTransform(high / 180, 0, 0, -high / 180, high + (turn * high) / 180, high / 2);
    for (const [shapes, colour] of [[LAND, "#f00"], [LAKES, "#000"]] as const) {
      c.fillStyle = colour;
      for (const shape of Object.values(shapes)) { c.beginPath(); way(shape); c.fill(); }
    }
    // Added to the red that is there: one dot can be land, mountain and desert.
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = "#0f0";
    c.lineCap = c.lineJoin = "round";
    for (const { width, line } of MOUNTAINS) { c.lineWidth = width; c.beginPath(); way(line); c.stroke(); }
    c.fillStyle = "#00f";
    for (const d of DESERTS) { c.beginPath(); c.ellipse(d.lon, d.lat, d.wide, d.high, 0, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = "source-over";
  }
  return sheet;
}

/** Stars in every direction, a third of them in a band: always the same ones. */
function stars(count: number, size: number, seed: number): Points {
  const [at, shade]: [number[], number[]] = [[], []];
  let last = seed;
  const next = () => (last = (last * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const turn = next() * Math.PI * 2;
    const up = i % 3 === 0 ? (next() + next() + next() - 1.5) * 0.28 : next() * 2 - 1;
    const wide = Math.sqrt(1 - up * up);
    const star = new Vector3(wide * Math.cos(turn), up, wide * Math.sin(turn)).applyAxisAngle(new Vector3(1, 0, 0.4).normalize(), 1.1).multiplyScalar(40);
    at.push(star.x, star.y, star.z);
    const bright = 0.25 + 0.75 * next() ** 3;
    const warm = next();
    shade.push(bright * (0.8 + 0.2 * warm), bright * 0.9, bright * (1 - 0.2 * warm));
  }
  const sky = new BufferGeometry();
  sky.setAttribute("position", new Float32BufferAttribute(at, 3));
  sky.setAttribute("color", new Float32BufferAttribute(shade, 3));
  return new Points(sky, new PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
}

/** How high a vehicle is above the ground: a plane climbs and comes down again, higher on a longer flight. */
const heightOf = (by: Vehicle, way: Way, part: number) => (by === "PLANE" ? LINE_HEIGHT + Math.sin(Math.PI * part) * Math.min(0.1, wayLength(way) * 0.055) : by === "TRAIN" ? 1.003 : 1.001);

/** Everything a picture holds on the graphics chip is given back. */
function giveBack(thing: Object3D) {
  thing.traverse((t) => {
    const { geometry, material } = t as Mesh;
    geometry?.dispose();
    for (const m of material ? [material].flat() : []) { (m as SpriteMaterial).map?.dispose(); m.dispose(); }
  });
  thing.clear();
}

export const openGlobe3D: OpenPicture3D<GlobeView> = (host, first, o) => {
  const full = o.drawing === "FULL";
  const renderer = new WebGLRenderer({ antialias: full, powerPreference: full ? "default" : "low-power" });
  const canvas = renderer.domElement;
  const dots = full ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  renderer.setPixelRatio(dots);
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const look = host.closest("[data-site-theme]") ?? document.documentElement;
  const still = () => lessMotion.matches || host.closest("[data-quiet]") !== null;

  const space = new Scene();
  space.background = new Color(0x02040a);
  const camera = new PerspectiveCamera(VIEW_DEGREES, 1, 0.05, 100);
  const sunLight = new DirectionalLight(0xfff4e4, 3);
  space.add(sunLight, new HemisphereLight(0xcfe0ff, 0x39414f, 1.25), stars(full ? 1600 : 700, 1.3, 7), stars(full ? 170 : 90, 2.3, 99));

  // ---- the Earth

  const mapHigh = full ? 1024 : 512;
  const newMap = () => new WebGLRenderTarget(2 * mapHigh, mapHigh, { depthBuffer: false, wrapS: RepeatWrapping, minFilter: LinearFilter, magFilter: LinearFilter });
  const [ground, relief] = [newMap(), newMap()];
  const [sun, eye] = [{ value: new Vector3() }, { value: new Vector3() }];
  const drift = { value: 0 };
  const earth = new Mesh(new SphereGeometry(1, full ? 128 : 72, full ? 96 : 48), new ShaderMaterial({
    vertexShader: EARTH_VERTEX, fragmentShader: EARTH_FRAGMENT,
    uniforms: { ground: { value: ground.texture }, relief: { value: relief.texture }, sun, eye, drift, fine: { value: full ? 1 : 0 }, dotSize: { value: new Vector2(0.5 / mapHigh, 1 / mapHigh) } },
  }));
  const air = new Mesh(new SphereGeometry(1.2, 64, 48), new ShaderMaterial({
    vertexShader: EARTH_VERTEX, fragmentShader: AIR_FRAGMENT, uniforms: { sun, eye }, side: BackSide, blending: AdditiveBlending, depthWrite: false,
  }));
  space.add(earth, air);

  /** The strips still to be painted; the Earth is shown when none is left. */
  let painting: (() => void)[] = [];
  let sayPainted = () => {};
  const painted = new Promise<void>((settle) => { sayPainted = settle; });
  function startPainting() {
    const drawn = new CanvasTexture(drawLand(1024));
    drawn.wrapS = RepeatWrapping;
    drawn.minFilter = LinearFilter;
    drawn.generateMipmaps = false;
    const brushes = [PAINT_GROUND, PAINT_RELIEF].map((fragmentShader) => new ShaderMaterial({ vertexShader: MAP_VERTEX, fragmentShader, uniforms: { drawn: { value: drawn } }, depthTest: false, depthWrite: false }));
    const wall = new Mesh(new PlaneGeometry(2, 2), brushes[0]);
    wall.frustumCulled = false;
    const room = new Scene();
    room.add(wall);
    earth.visible = air.visible = false;
    painting = brushes.flatMap((brush, i) => Array.from({ length: PAINT_STRIPS }, (_, strip) => () => {
      const map = [ground, relief][i];
      map.scissorTest = true;
      map.scissor.set(0, (strip * mapHigh) / PAINT_STRIPS, 2 * mapHigh, mapHigh / PAINT_STRIPS);
      wall.material = brush;
      renderer.setRenderTarget(map);
      renderer.render(room, camera);
      renderer.setRenderTarget(null);
    }));
    painting.push(() => {
      for (const brush of brushes) brush.dispose();
      wall.geometry.dispose();
      drawn.dispose();
      earth.visible = air.visible = true;
      sayPainted();
    });
  }

  // ---- the route, and what travels it

  let view = first;
  const journey = new Group();
  space.add(journey);
  let gone: Mesh[] = [];
  let marks: { at: Vector3; mark: Group; name: Sprite; text: string }[] = [];
  const vehicles = new Map<Vehicle, Vehicle3D>();
  const names = new Map<string, { texture: Texture; wide: number }>();

  function nameOf(text: string) {
    let made = names.get(text);
    if (!made) {
      const size = 44;
      const sheet = document.createElement("canvas");
      const font = "700 " + size + "px " + getComputedStyle(host).fontFamily;
      const pen = sheet.getContext("2d");
      if (pen) pen.font = font;
      sheet.width = Math.ceil((pen?.measureText(text).width ?? 200) + size);
      sheet.height = Math.ceil(size * 1.6);
      if (pen) {
        pen.font = font;
        pen.textBaseline = "middle";
        pen.textAlign = "center";
        pen.lineJoin = "round";
        pen.lineWidth = size * 0.24;
        pen.strokeStyle = "rgb(0 0 0 / 0.8)";
        pen.fillStyle = "white";
        pen.strokeText(text, sheet.width / 2, sheet.height / 2);
        pen.fillText(text, sheet.width / 2, sheet.height / 2);
      }
      const texture = new CanvasTexture(sheet);
      texture.colorSpace = SRGBColorSpace;
      made = { texture, wide: sheet.width / sheet.height };
      names.set(text, made);
    }
    return made;
  }

  function layRoute() {
    giveBack(journey);
    for (const { texture } of names.values()) texture.dispose();
    names.clear();
    vehicles.clear();
    const [ahead, done] = [new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), new MeshBasicMaterial({ color: 0xffc23d })];
    gone = waysOf(view.trek).map((way, i) => {
      const { by } = view.trek.stops[i];
      const line = (thick: number, high: number) => new TubeGeometry(new CatmullRomCurve3(alongWay(way, LINE_STEPS / 2).map((d, k) =>
        vector(d, high + (by === "PLANE" ? heightOf(by, way, k / (LINE_STEPS / 2)) - LINE_HEIGHT : 0)))), LINE_STEPS, thick, LINE_SIDES);
      const travelled = new Mesh(line(0.0042, LINE_HEIGHT), done);
      journey.add(new Mesh(line(0.0022, LINE_HEIGHT - 0.0015), ahead), travelled);
      return travelled;
    });
    marks = [view.trek.start, ...view.trek.stops].map((place) => {
      const at = vector(direction(place.lon, place.lat));
      const mark = new Group();
      mark.add(new Mesh(new CircleGeometry(1, 28), new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide })), new Mesh(new RingGeometry(1.25, 1.75, 32), new MeshBasicMaterial({ color: 0x10151f, side: DoubleSide })));
      mark.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), at);
      mark.position.copy(at).multiplyScalar(1.009);
      const name = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      name.renderOrder = 2;
      name.position.copy(at).multiplyScalar(1.012);
      journey.add(mark, name);
      return { at, mark, name, text: "" };
    });
    for (const by of new Set(view.trek.stops.map((s) => s.by))) {
      const vehicle = VEHICLES[by]();
      vehicles.set(by, vehicle);
      journey.add(...vehicle.cars);
    }
  }

  function markStops() {
    const { leg, part } = view.at;
    marks.forEach((m, i) => {
      const visited = i <= view.opened;
      // Only this leg's two places are named, one under its stop and one over it: neighbours on a route can be close together.
      m.name.visible = i === leg + 1 || (i === leg && part < 1);
      m.name.center.set(0.5, i === leg ? 1.9 : -0.8);
      // The start has no number; a stop behind the class has a tick as well as another colour.
      const text = (i === 0 ? "" : i + ". ") + view.names[i] + (i > 0 && visited ? " ✓" : "");
      ((m.mark.children[0] as Mesh).material as MeshBasicMaterial).color.set(visited ? 0xffc23d : 0xffffff);
      if (text !== m.text) {
        const { texture, wide } = nameOf(text);
        m.name.material.map = texture;
        m.name.material.needsUpdate = true;
        m.name.userData.wide = wide;
        m.text = text;
      }
    });
  }

  const target = () => view.at.leg + view.at.part;
  /** Where the vehicle is drawn: legs and part of a leg, on its way to {@link target}. */
  let shown = target();

  /** The vehicle's place, and the way it looks. */
  const basis = { ahead: new Vector3(), up: new Vector3(), side: new Vector3() };
  function setOut(at: number) {
    const leg = Math.max(0, Math.min(view.trek.stops.length - 1, Math.ceil(at) - 1));
    const way = waysOf(view.trek)[leg];
    const { by } = view.trek.stops[leg];
    const part = Math.max(0, Math.min(1, at - leg));
    for (const [kind, v] of vehicles) for (const c of v.cars) c.visible = kind === by;
    const { cars, gap, scale = 1, wake } = vehicles.get(by)!;
    // White water belongs to a ship under way at sea: it fades as the ship slows down, and none lies across the harbour it leaves.
    if (wake) wake.material.opacity = WAKE_STRENGTH * Math.min(1, Math.abs(target() - at) * 12, part * 10);
    const size = scale * VEHICLE_SIZE * camera.position.distanceTo(vector(onWay(way, part)));
    cars.forEach((c, i) => {
      // The first car never passes the stop, and the last one never starts behind the town.
      const follow = Math.max(0.0005, part - (i * gap * size) / wayLength(way));
      const near = Math.min(0.002, follow / 2);
      const [here, back] = [follow, follow - near].map((p) => vector(onWay(way, p), heightOf(by, way, p)));
      c.position.copy(here);
      basis.ahead.copy(here).sub(back).normalize();
      basis.up.copy(here).normalize();
      basis.side.crossVectors(basis.ahead, basis.up).normalize();
      basis.up.crossVectors(basis.side, basis.ahead).normalize();
      c.matrix.makeBasis(basis.ahead, basis.up, basis.side);
      c.quaternion.setFromRotationMatrix(c.matrix);
      c.scale.setScalar(size);
      c.visible = i === 0 || part * wayLength(way) > i * gap * size * 0.6;
    });
    gone.forEach((line, i) => line.geometry.setDrawRange(0, Math.round(LINE_STEPS * Math.max(0, Math.min(1, at - i))) * LINE_SIDES * 6));
  }

  // ---- the camera

  const centre = new Vector3();
  const up = new Vector3(0, 1, 0);
  /** North along the ground, seen from above a place. No route stops on a pole, where there is none. */
  const northAt = (at: Vector3) => NORTH.clone().addScaledVector(at, -at.y).normalize();
  let away = FAR;
  /** What a finger has turned the Earth by; it goes back by itself. */
  const pushed = new Vector2();
  let drag: { id: number; x: number; y: number } | null = null;
  let leftAloneAt = 0;
  const turnBy = new Quaternion();

  function wantedCentre(): Vector3 {
    const at = Math.max(0, Math.min(view.trek.stops.length, shown));
    const leg = Math.max(0, Math.min(view.trek.stops.length - 1, Math.ceil(at) - 1));
    const here = vector(onWay(waysOf(view.trek)[leg], at - leg));
    // On the way it looks a little ahead, towards the next stop.
    return view.close ? here : here.add(marks[leg + 1].at.clone().multiplyScalar(0.3)).normalize();
  }

  /** {@code ms}: since the last picture; null puts everything in its place at once. Says whether anything is still under way. */
  function moveOn(ms: number | null, now: number): boolean {
    const shape = host.clientWidth / Math.max(1, host.clientHeight);
    const wantedAway = (view.close ? NEAR : FAR) * Math.max(1, Math.min(1.7, 1 / shape));
    if (ms === null) {
      shown = target();
      centre.copy(wantedCentre());
      away = wantedAway;
      pushed.set(0, 0);
      up.copy(northAt(centre));
    } else {
      const ease = (speed: number) => 1 - Math.exp((-ms / 1000) * speed);
      // A long way takes longer, but a class that is ahead of the picture is never kept waiting.
      shown += (target() - shown) * ease(1.1);
      centre.lerp(wantedCentre(), ease(1.3)).normalize();
      away += (wantedAway - away) * ease(0.9);
      if (!drag && now > leftAloneAt) pushed.multiplyScalar(1 - ease(1.2));
      // North is up. Near a pole the way up is kept as it was, and turned back to north slowly afterwards, so the picture never flips.
      up.addScaledVector(centre, -up.dot(centre)).normalize();
      const north = northAt(centre);
      const askew = Math.atan2(new Vector3().crossVectors(up, north).dot(centre), up.dot(north));
      up.applyAxisAngle(centre, askew * ease(1.5) * (1 - centre.y ** 2));
    }
    // The Earth never stands quite still: it sways a few degrees, and the clouds drift.
    const sway = still() ? 0 : Math.sin(now / 9_000) * 0.11;
    const seen = centre.clone();
    const side = new Vector3().crossVectors(up, seen).normalize();
    seen.applyQuaternion(turnBy.setFromAxisAngle(side, -pushed.y)).applyQuaternion(turnBy.setFromAxisAngle(up, sway - pushed.x)).normalize();
    camera.aspect = shape;
    camera.position.copy(seen).multiplyScalar(away);
    camera.up.copy(up);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    eye.value.copy(camera.position);
    sun.value.copy(SUN).applyQuaternion(camera.quaternion);
    sunLight.position.copy(sun.value).multiplyScalar(10);
    drift.value = ms === null ? 0.3 : drift.value + ms * 2e-6;
    setOut(shown);
    for (const { at, mark, name } of marks) {
      const far = camera.position.distanceTo(at);
      mark.scale.setScalar(STOP_SIZE * far);
      // A name fades out before its place goes over the edge of the Earth.
      name.material.opacity = Math.max(0, Math.min(1, (at.dot(seen) - 1 / away) * 7));
      name.scale.set(NAME_SIZE * far * (name.userData.wide ?? 1), NAME_SIZE * far, 1);
    }
    return Math.abs(target() - shown) > 0.0015 || Math.abs(wantedAway - away) > 0.004 || drag !== null || pushed.lengthSq() > 1e-4;
  }

  // ---- drawing

  let frame = 0;
  let drawnAt = 0;
  let times: number[] | null = o.timed ? [] : null;
  let busy = true;
  let inView = true;
  let closed = false;

  function ask() {
    if (frame === 0 && !closed && inView && !document.hidden) frame = requestAnimationFrame(picture);
  }

  function picture(now: number) {
    frame = 0;
    const quiet = still();
    if (!quiet && !busy && !times && painting.length === 0 && now - drawnAt < DRIFT_GAP_MS) return ask();
    const strip = painting.shift();
    strip?.();
    // Long ago, or the first one: as if a picture had just been drawn.
    busy = moveOn(quiet || drawnAt === 0 ? null : Math.min(now - drawnAt, 100), now);
    renderer.render(space, camera);
    drawnAt = now;
    if (times && painting.length === 0 && !strip) {
      times.push(now);
      if (times.length >= TIMED_PICTURES) {
        const slow = tooSlow(times);
        times = null;
        o.onTimed(slow);
        if (closed) return;
      }
    }
    if (!quiet || painting.length > 0 || times) ask();
  }

  function fit() {
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    // A new size empties the picture: it is drawn again at once, not a moment later.
    if (!closed && drawnAt > 0) renderer.render(space, camera);
    ask();
  }

  function seen() {
    // Pictures do not come while the page is hidden, so the gap across it says nothing about the device.
    if (times) times = [];
    ask();
  }

  // ---- a finger or a mouse turns the Earth for a while

  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (drag?.id !== e.pointerId || still()) return;
    const reach = 1.6 / Math.max(1, host.clientHeight);
    pushed.set(pushed.x + (e.clientX - drag.x) * reach, Math.max(-1, Math.min(1, pushed.y + (e.clientY - drag.y) * reach)));
    drag = { ...drag, x: e.clientX, y: e.clientY };
    busy = true;
    ask();
  }
  function letGo(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    leftAloneAt = performance.now() + LEFT_ALONE_MS;
  }

  function lost(e: Event) {
    e.preventDefault();
    o.onLost();
  }

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", seen);
  lessMotion.addEventListener("change", ask);
  const size = new ResizeObserver(fit);
  size.observe(host);
  const onScreen = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; seen(); });
  onScreen.observe(host);
  const quietMode = new MutationObserver(ask);
  quietMode.observe(look, { attributes: true, attributeFilter: ["data-quiet"] });

  function close() {
    closed = true;
    cancelAnimationFrame(frame);
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", seen);
    lessMotion.removeEventListener("change", ask);
    size.disconnect();
    onScreen.disconnect();
    quietMode.disconnect();
    giveBack(space);
    for (const { texture } of names.values()) texture.dispose();
    ground.dispose();
    relief.dispose();
    renderer.dispose();
    // Browsers keep only a few of these alive: this one is given back now, not whenever memory is cleaned.
    renderer.forceContextLoss();
    canvas.remove();
  }

  try {
    startPainting();
    layRoute();
    markStops();
    fit();
  } catch (e) {
    close();
    throw e;
  }

  return {
    painted,
    show(next) {
      const another = next.trek !== view.trek || next.names.join() !== view.names.join();
      view = next;
      if (another) {
        layRoute();
        shown = target();
      }
      markStops();
      busy = true;
      ask();
    },
    turnTo() { /* The Earth turns by itself, and with a finger. */ },
    close,
  };
};
