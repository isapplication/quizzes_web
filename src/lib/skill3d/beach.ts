import type { ChildName } from "./kids";
import { type IsClear, type IslandShape, islandShape, makeIsland, makePalm } from "./island";
import { type ButterflyOptions, type CrabOptions, makeButterfly, makeCrab } from "./shoreLife";
import type { Lantern, Stage } from "./stage";
import { makeBlowingSand } from "./wind";

/* The beach that the table, the board and the net stand on: sand, grass at the back, palms, lanterns, a crab, a butterfly and two children. */

export const SEA_LEVEL = -1.25;
/** No grass grows nearer to the camera than this: the games stand there. */
const GRASS_ENDS_AT = -1.2;
/** Metres of sea around the sand that the water is told about; less shows a hard edge in the water. */
const SEABED_ROOM = 16;

export interface BeachOptions {
  radius?: number;
  isClear: IsClear;
  palms: [x: number, z: number, high: number, lean: number][];
  /** Without {@code y} a lantern stands on the sand. */
  lanterns: (Omit<Lantern, "y"> & { y?: number })[];
  children?: { look: ChildName; x: number; z: number; scale: number; facing: number }[];
  crab?: CrabOptions;
  butterfly?: ButterflyOptions;
}

/** Builds the beach round 0, 0 with its top at height 0, and returns the shape of the ground. */
export function makeBeach(stage: Stage, { radius = 7, isClear, palms, lanterns, children = [], crab, butterfly }: BeachOptions): IslandShape {
  const { scene, world, time, isCalm, isLight } = stage;
  const hasLittleRoom = isLight || stage.isSmallScreen;
  const shape = islandShape({ x: 0, radius, top: 0, seaLevel: SEA_LEVEL, seed: 5, isSandy: true });
  scene.add(makeIsland(shape, { grassCount: hasLittleRoom ? 900 : 2200, isClear: (x, z) => isClear(x, z) || z > GRASS_ENDS_AT, time }));
  if (!isLight) scene.add(makeBlowingSand(shape, { count: hasLittleRoom ? 220 : 520, time, pixels: stage.pixels }));

  const reach = radius + SEABED_ROOM;
  world.setSeabed(shape.heightAt, { left: -reach, back: -reach, width: reach * 2, length: reach * 2 });
  palms.forEach(([x, z, high, lean], i) => stage.addPalm(makePalm({ x, y: shape.heightAt(x, z) - 0.1, z, high, lean, seed: i * 7 + 3, time })));
  for (const lantern of lanterns) stage.addLantern({ y: shape.heightAt(lantern.x, lantern.z), ...lantern });
  if (isLight) return shape;

  const animals = [...(crab ? [makeCrab({ heightAt: shape.heightAt, ...crab })] : []), ...(butterfly ? [makeButterfly(butterfly)] : [])];
  for (const animal of animals) {
    scene.add(animal.figure);
    if (!isCalm) stage.onMove(animal.move);
  }
  void stage.addChildren(children.map((child) => ({ ...child, y: shape.heightAt(child.x, child.z) })));
  return shape;
}
