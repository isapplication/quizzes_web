# The 3D world of the skill games

Realistic scenes made in code: no models, pictures or sounds are downloaded. A page talks to a scene only through `types.ts`. Open one with `import()`, never with a normal import, or three.js lands in the page's first download:

```ts
const { openShapeCode } = await import("@/lib/skill3d/scenes/shapeCode");
const scene = openShapeCode({ box, level, tries, isSolved, calm, light, sky, onChange });
```

`types.ts` and `levels.ts` hold no three.js, so any file may import them.

## How a scene is built (see `scenes/shapeCode.ts`)

1. Put the level's shape in `levels.ts`: `XyzLevel`, `XyzWork`, `XyzFeedback`. The scene never gets the answer.
2. Build the game's own things as `Group`s with `made`, `madeMany`, `plank`, `worn`, `label`.
3. Write `view(tall)`: the corners that must be seen, on a wide screen (0) up to an upright phone (1). Things may move to another place here.
4. `makeStage(...)`, add the things, `makeBeach(stage, ...)` or own islands, draw the earlier `tries`, then `stage.start()`.
5. Return `show`, `play`, `setSky`, `setSound` and `dispose`. `show` compares with what is drawn and changes only the difference. `play` ends within 6 seconds and waits with `stage.wait`, which also ends when the scene is closed.

The scene does not call `show` itself after `onChange`: the page does, with the work it accepted.

## The parts

**`stage.ts`**: `makeStage({ box, calm, light, sky, seaLevel, view, drags = false, fov = 32, shadowReach = 12, centre, birdRoom?, messageRoom = 0, onLost? }): Stage`. A `Stage` has
- `scene, camera, renderer, world, sound, spray, box, time, pixels, isCalm, isLight, isSmallScreen`, and `watch`: the point the children look at, or null
- `start()`, `dispose()`, `fitView()` after what must be seen has changed, `setSky(sky)`
- `onMove((passed, seconds) => ...)`, `wait(ms)`
- `addLantern({ x, y, z, scale?, strength? })`, `addPalm(palm)`, `addChildren([{ look: "girl" | "boy", x, y, z, scale, facing }])`
- `cheer(at, { up?, wide?, size? })`, `calmDown()`, `splash(x, z, strength?)`
- `touched(event, things)` gives `{ thing, point }` or null; `pointOn(event, plane)` gives a point or null

| File | What it offers |
|---|---|
| `beach.ts` | `makeBeach(stage, { radius = 7, isClear, palms: [x, z, high, lean][], lanterns, children?, crab?, butterfly? })` returns the ground; its top is at height 0, the sea at `SEA_LEVEL` |
| `island.ts` | `islandShape({ x, radius, top, seaLevel, seed, isSandy? })` with `heightAt(x, z)`; `makeIsland(shape, { grassCount, isClear, time })`; `makePalm({ x, y, z, high, lean, seed, time })`; `makeSeaRock({ x, top, seaLevel })` |
| `world.ts` | `SKIES`; `stage.world.setSeabed(heightAt, { left, back, width, length })` for own islands; `addRing(x, z)` |
| `wind.ts` | `gustAt(x, z, seconds)`; `makeFlag({ x, y, z, high, time, colour })`; `makeBlowingSand(shape, { count, time, pixels })` |
| `seaLife.ts` | `makeSeaLife({ seaLevel, time, onSplash, fishCount })`: `group`, `settle(islands, levelLong)`, `move(seconds)` |
| `shoreLife.ts` | `makeCrab({ heightAt, left, right, z, scale? })`, `makeButterfly({ places, scale?, colour? })`: `figure`, `move(seconds)` |
| `woodwork.ts` | `plank([wide, high, deep], at?, { seed?, colour?, along? })`, `post(high, at?, { thick?, colour? })`, `lashing(at, thick?, turns?)` |
| `worn.ts` | `worn("bronze" \| "iron" \| "wood" \| "paint" \| "card", colour, along?)`: a used surface |
| `signs.ts` | `label(text, { wide?, tall?, paper?, ink?, hasGrain?, share?, pixels?, isSentence? })`; "3/4" is drawn as a fraction, but not in a sentence, which may take two lines. For own drawings: `penOf`, `pictureOf`, `inTwoLines` |
| `glass.ts` | `glass(tint?, { clear?, edge? })`, `juice(colour, { surface?, glow })`, `surfaceHeight(cup, { radius, bottom, high }, share)` |
| `effects.ts` | `stage.spray.burst(at, count, { colour, up, wide, size, seconds, falls?, grows?, thick? })` |
| `sound.ts` | `stage.sound`: `note(pitch, { volume?, lasts?, type?, to?, late? })`, `rush(...)`, `boom()`, `thud()`, `splash()`, `win()`, `miss()`. Silent until `turn(true)`, so just call them |
| `drag.ts` | `followDrag(canvas, onDrag, onEnd?)`: sideways pixels while a finger is down; the page still scrolls up and down, so no `drags` |
| `common.ts` | `made(geometry, material, at?)`, `madeMany(geometry, material, spots)`, `turned(outline, around?)`, `randomAt(x, z)`, `noise(x, z)`, `ease(share)`, `freeTree(root)` |

## Traps

- **No `document`, `window` or canvas while a file loads.** The test runs without a window and fails.
- **The light version.** `makeBeach` and `addChildren` leave out animals and children themselves. Anything else heavy, such as sea life, needs `if (!stage.isLight)`.
- **The calm version.** `onMove` still runs. Check `stage.isCalm` before anything moves by itself.
- **The first time on a device takes about 3 seconds** (measured on an M2 Pro) while the graphics card prepares the materials. Until then the canvas is see-through: put a still picture behind it in `box`. Every new kind of material makes it longer, so share materials and use `worn`.
- **Lost picture.** The browser may take the graphics card away. A page hears it with `box.addEventListener("webglcontextlost", reopen, true)`; the `true` is needed, as the event does not bubble. Then dispose and open again.
- **Things taken out for good** need `freeTree`. Things that share shapes and paints with others do not: the stage frees all at the end.
- **Many equal things:** `madeMany`, not a loop of `made`. All the holes and rims of the board are four drawings.
- **`juice` glow** belongs to the game: 0.9 at sunset, 1 by day, 0.32 at night, 0.62 in rain. Set it in `setSky`.
- **Own islands:** call `setSeabed` with about 16 metres of sea around them; less shows a hard edge in the water.
- **Dragging:** `drags: true` stops the page from scrolling under a finger. Leave it out for games that only need taps.
- **`DAYLIGHT`** is shared by all scenes on the page and set by each stage. Two scenes open at once would share the light of the last one.
