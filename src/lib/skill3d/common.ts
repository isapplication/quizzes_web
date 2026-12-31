import { type BufferGeometry, Color, InstancedMesh, LatheGeometry, type Material, MathUtils, Matrix4, Mesh, type Object3D, Texture, Vector2 } from "three";

/* What every part of the 3D world shares: repeatable chance, the light of the day, small builders, and giving memory back. */

/** A value that shaders read. Every material that holds the same object sees each change. */
export interface Uniform<T> {
  value: T;
}

/** x, y and z in metres. */
export type Spot = [x: number, y: number, z: number];

/** A number from 0 to 1 that is always the same for the same two numbers. */
export function randomAt(x: number, z: number): number {
  const wild = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return wild - Math.floor(wild);
}

/** Smooth random hills between 0 and 1; the same place always gives the same height. */
export function noise(x: number, z: number): number {
  const left = Math.floor(x);
  const back = Math.floor(z);
  const u = x - left;
  const v = z - back;
  const across = u * u * (3 - 2 * u);
  const along = v * v * (3 - 2 * v);
  return MathUtils.lerp(
    MathUtils.lerp(randomAt(left, back), randomAt(left + 1, back), across),
    MathUtils.lerp(randomAt(left, back + 1), randomAt(left + 1, back + 1), across),
    along,
  );
}

/** What deep water looks like from above, as red, green and blue light. The ground fades to it as it goes down. */
export const DEEP_WATER = [0.007, 0.1, 0.15] as const;

/**
 * The colour and strength of daylight, for water, spray and sand, which work out their own light. Shared by everything on
 * the page: the stage sets it when it opens and at every change of the sky, so nothing is left over from an earlier scene.
 */
export const DAYLIGHT: Uniform<Color> = { value: new Color(1, 1, 1) };

/** Shader lines that tilt the surface by a height worked out in the same shader, so that light falls into its hollows. */
export function bumpFrom(height: string): string {
  return /* glsl */`
    vec3 acrossX = dFdx(-vViewPosition), acrossY = dFdy(-vViewPosition), sideA = cross(acrossY, normal), sideB = cross(normal, acrossX);
    float area = dot(acrossX, sideA);
    normal = normalize(abs(area) * normal - sign(area) * (dFdx(${height}) * sideA + dFdy(${height}) * sideB));`;
}

/** A thing that casts and takes shadows, standing at {@code at}. */
export function made(geometry: BufferGeometry, material: Material | Material[], at: Spot = [0, 0, 0]): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** The same thing at many places, drawn in one go: a board full of holes costs no more than one hole. */
export function madeMany(geometry: BufferGeometry, material: Material, spots: Spot[]): InstancedMesh {
  const meshes = new InstancedMesh(geometry, material, spots.length);
  const place = new Matrix4();
  spots.forEach((spot, i) => meshes.setMatrixAt(i, place.makeTranslation(...spot)));
  meshes.castShadow = true;
  meshes.receiveShadow = true;
  return meshes;
}

/** A round thing turned on a lathe: {@code outline} lists [distance from the axis, height]. */
export const turned = (outline: [out: number, high: number][], around = 48): LatheGeometry =>
  new LatheGeometry(outline.map(([out, high]) => new Vector2(out, high)), around);

/** Goes from 0 to 1 with a soft start and end. */
export const ease = (share: number): number => MathUtils.smoothstep(share, 0, 1);

function freeMaterial(material: Material): void {
  const uniforms = (material as { uniforms?: Record<string, Uniform<unknown>> }).uniforms ?? {};
  for (const value of [...Object.values(material), ...Object.values(uniforms).map((uniform) => uniform.value)]) {
    if (value instanceof Texture) value.dispose();
  }
  material.dispose();
}

/**
 * Gives back what a thing and all its parts hold on the graphics card. The stage does it for the whole scene at the end; a
 * game only needs it for something it takes out of the scene for good. Safe for shared shapes: what is still drawn elsewhere
 * is sent to the graphics card again.
 */
export function freeTree(root: Object3D): void {
  root.traverse((part) => {
    const { geometry, material } = part as Partial<Mesh>;
    geometry?.dispose();
    if (material) [material].flat().forEach(freeMaterial);
    part.dispose();
  });
}
