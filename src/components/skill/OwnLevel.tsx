"use client";

import { type ReactNode, useId, useState } from "react";
import { type Phrase, type Say, useSay } from "@/lib/say";
import { CODE_SHAPES, type Gate, LIGHTS } from "@/lib/skill3d/levels";
import type { SkillGameName } from "@/lib/skillGames/round";
import { SkButton } from "./parts";

/*
 * The teacher's own values for a skill game. A level is kept as the server stores it, with its secret in it. Nothing is judged
 * here: the server says whether the level can be played and solved, and why not.
 */

export type Level = Record<string, unknown>;

interface FieldsProps {
  level: Level;
  /** Changes some of the level's values. */
  set(patch: Level): void;
  say: Say;
}

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
const placed = <T,>(list: readonly T[], at: number, value: T): T[] => list.map((one, i) => (i === at ? value : one));
const without = <T,>(list: readonly T[], at: number): T[] => list.filter((_, i) => i !== at);
const SHAPE_NAMES: Record<string, Phrase> = { triangle: "Triangle", circle: "Circle", square: "Square", star: "Star", diamond: "Diamond", cross: "Cross" };
const LIGHT_NAMES: Record<string, Phrase> = { red: "Red light", green: "Green light", blue: "Blue light" };

/** A number box. While it is empty the level keeps null, and the server says what is missing. */
function Num({ label, value, least, most, onSet }: { label: string; value: unknown; least: number; most: number; onSet: (n: number | null) => void }) {
  const id = useId();
  return (
    <span className="sk-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="numeric" min={least} max={most} value={typeof value === "number" ? value : ""}
             onChange={(e) => onSet(e.target.value === "" || Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)} />
    </span>
  );
}

function Text({ label, value, longest, onSet }: { label: string; value: unknown; longest: number; onSet: (text: string) => void }) {
  const id = useId();
  return (
    <span className="sk-field is-wide">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" maxLength={longest} value={String(value ?? "")} onChange={(e) => onSet(e.target.value)} />
    </span>
  );
}

function Choose<T extends string>({ label, value, options, onSet }: { label: string; value: string; options: readonly (readonly [T, string])[]; onSet: (value: T) => void }) {
  const id = useId();
  return (
    <span className="sk-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onSet(e.target.value as T)}>
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </span>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="sk-fields">{children}</div>;

function ShapeCodeFields({ level, set, say }: FieldsProps) {
  const code = level.code as string[];
  const shapes = level.shapes as number;
  const names = CODE_SHAPES.map((shape) => [shape, say(SHAPE_NAMES[shape])] as const);
  return (
    <>
      <Row>
        <Num label={say("Shapes to choose from")} value={shapes} least={3} most={6} onSet={(n) => set({ shapes: n })} />
        <Choose label={say("Places in the code")} value={String(code.length)} options={[["3", "3"], ["4", "4"]]}
                onSet={(n) => set({ code: upTo(Number(n)).map((i) => code[i] ?? CODE_SHAPES[0]) })} />
      </Row>
      <Row>{code.map((shape, i) => <Choose key={i} label={say("Shape {n} of the code", { n: i + 1 })} value={shape} options={names} onSet={(next) => set({ code: placed(code, i, next) })} />)}</Row>
    </>
  );
}

/** Typed as "3/4"; the server reads it and says when it is no fraction. */
function FractionPourFields({ level, set, say }: FieldsProps) {
  const cups = level.cups as string[];
  return (
    <>
      <Row>
        <Text label={say("Line on the jar, such as 3/4")} value={level.target} longest={5} onSet={(target) => set({ target })} />
        <Num label={say("Most cups to pour")} value={level.most} least={1} most={6} onSet={(most) => set({ most })} />
      </Row>
      <Row>{cups.map((cup, i) => <Text key={i} label={say("Cup {n}, such as 1/4", { n: i + 1 })} value={cup} longest={5} onSet={(next) => set({ cups: placed(cups, i, next) })} />)}</Row>
      <MoreOrLess count={cups.length} least={1} most={4} add={say("Add a cup")} remove={say("Remove the last cup")} onAdd={() => set({ cups: [...cups, ""] })} onRemove={() => set({ cups: cups.slice(0, -1) })} />
    </>
  );
}

function MoreOrLess({ count, least, most, add, remove, onAdd, onRemove }: { count: number; least: number; most: number; add: string; remove: string; onAdd: () => void; onRemove: () => void }) {
  return (
    <div className="sk sk-fields is-plain">
      <SkButton isLocked={count <= least} onPress={onRemove}>− {remove}</SkButton>
      <SkButton isLocked={count >= most} onPress={onAdd}>+ {add}</SkButton>
    </div>
  );
}

function LineHunterFields({ level, set, say }: FieldsProps) {
  const gems = level.gems as [number, number][];
  return (
    <>
      <p className="hint">{say("Whole numbers from −5 to 5. One line must go through all three gems.")}</p>
      {gems.map((gem, i) => (
        <Row key={i}>
          <Num label={say("Gem {n}: across", { n: i + 1 })} value={gem[0]} least={-5} most={5} onSet={(n) => set({ gems: placed(gems, i, [n as number, gem[1]]) })} />
          <Num label={say("Gem {n}: up", { n: i + 1 })} value={gem[1]} least={-5} most={5} onSet={(n) => set({ gems: placed(gems, i, [gem[0], n as number]) })} />
        </Row>
      ))}
    </>
  );
}

const AtomBuilderFields = ({ level, set, say }: FieldsProps) => (
  <Row>
    <Num label={say("Protons")} value={level.protons} least={1} most={12} onSet={(protons) => set({ protons })} />
    <Num label={say("Neutrons")} value={level.neutrons} least={0} most={14} onSet={(neutrons) => set({ neutrons })} />
    <Num label={say("Electrons")} value={level.electrons} least={0} most={12} onSet={(electrons) => set({ electrons })} />
  </Row>
);

const GATES = (["AND", "OR", "XOR", "NAND"] as Gate[]).map((gate) => [gate, gate] as const);

function LogicLampFields({ level, set, say }: FieldsProps) {
  const gates = level.gates as Gate[];
  return (
    <Row>
      <Choose label={say("Switches")} value={String(gates.length + 1)} options={[["2", "2"], ["3", "3"]]} onSet={(n) => set({ gates: n === "2" ? gates.slice(0, 1) : [gates[0], "OR"] })} />
      {gates.map((gate, i) => <Choose key={i} label={say("Gate {n}", { n: i + 1 })} value={gate} options={GATES} onSet={(next) => set({ gates: placed(gates, i, next) })} />)}
    </Row>
  );
}

function TimeOrderFields({ level, set, say }: FieldsProps) {
  const events = level.events as { name: string; date: string; icon?: string }[];
  return (
    <>
      <p className="hint">{say("Write the oldest event first. Students see the names mixed, without the dates.")}</p>
      {events.map((event, i) => (
        <Row key={i}>
          {/* A new name no longer fits the picture that came with the old one. */}
          <Text label={say("Event {n}", { n: i + 1 })} value={event.name} longest={50} onSet={(name) => set({ events: placed(events, i, { name, date: event.date }) })} />
          <Text label={say("Date of event {n}", { n: i + 1 })} value={event.date} longest={20} onSet={(date) => set({ events: placed(events, i, { ...event, date }) })} />
        </Row>
      ))}
      <MoreOrLess count={events.length} least={3} most={6} add={say("Add an event")} remove={say("Remove the last event")}
                  onAdd={() => set({ events: [...events, { name: "", date: "" }] })} onRemove={() => set({ events: events.slice(0, -1) })} />
    </>
  );
}

const DRUM_NAMES: Phrase[] = ["Word starts", "Word roots", "Word endings"];

/** The server keeps one meaning for each part, by its letters; here a part and its meaning stand side by side. */
function WordBuilderFields({ level, set, say }: FieldsProps) {
  const means = level.means as Record<string, string>;
  const answer = level.answer as string[];
  const [drums, setDrums] = useState(() => (level.parts as string[][]).map((drum) => drum.map((part) => ({ part, means: means[part] ?? "" }))));
  const [right, setRight] = useState(() => drums.map((drum, i) => Math.max(0, drum.findIndex((one) => one.part === answer[i]))));

  function put(next: typeof drums, nextRight = right) {
    setDrums(next);
    setRight(nextRight);
    set({
      parts: next.map((drum) => drum.map((one) => one.part.trim())),
      means: Object.fromEntries(next.flat().map((one) => [one.part.trim(), one.means])),
      answer: next.map((drum, i) => drum[nextRight[i]]?.part.trim() ?? ""),
    });
  }

  return (
    <>
      <Text label={say("What the word means")} value={level.meaning} longest={90} onSet={(meaning) => set({ meaning })} />
      {drums.map((drum, d) => (
        <fieldset key={d} className="sk-drum">
          <legend>{say(DRUM_NAMES[d])}</legend>
          <p className="hint">{say("Mark the part that belongs in the word.")}</p>
          {drum.map((one, i) => (
            <Row key={i}>
              <input type="radio" checked={right[d] === i} aria-label={say("{part} belongs in the word", { part: one.part || String(i + 1) })} onChange={() => put(drums, placed(right, d, i))} />
              <Text label={say("Part {n}", { n: i + 1 })} value={one.part} longest={10} onSet={(part) => put(placed(drums, d, placed(drum, i, { ...one, part })))} />
              <Text label={say("What part {n} means", { n: i + 1 })} value={one.means} longest={40} onSet={(text) => put(placed(drums, d, placed(drum, i, { ...one, means: text })))} />
            </Row>
          ))}
          <MoreOrLess count={drum.length} least={2} most={5} add={say("Add a part")} remove={say("Remove the last part")}
                      onAdd={() => put(placed(drums, d, [...drum, { part: "", means: "" }]))}
                      onRemove={() => put(placed(drums, d, drum.slice(0, -1)), placed(right, d, Math.min(right[d], drum.length - 2)))} />
        </fieldset>
      ))}
    </>
  );
}

function ColourLabFields({ level, set, say }: FieldsProps) {
  const mix = level.mix as number[];
  return (
    <Row>
      <Text label={say("Name of the colour")} value={level.name} longest={30} onSet={(name) => set({ name })} />
      {LIGHTS.map((light, i) => <Num key={light} label={say(LIGHT_NAMES[light])} value={mix[i]} least={0} most={10} onSet={(n) => set({ mix: placed(mix, i, n as number) })} />)}
    </Row>
  );
}

function BalanceScaleFields({ level, set, say }: FieldsProps) {
  const sides = [["left", "Sacks on the left", "Ones on the left"], ["right", "Sacks on the right", "Ones on the right"]] as const;
  return (
    <>
      <Row><Num label={say("Weight of one sack")} value={level.sack} least={1} most={20} onSet={(sack) => set({ sack })} /></Row>
      {sides.map(([side, sacks, ones]) => {
        const pan = level[side] as { sacks: number; ones: number };
        return (
          <Row key={side}>
            <Num label={say(sacks)} value={pan.sacks} least={0} most={4} onSet={(n) => set({ [side]: { ...pan, sacks: n } })} />
            <Num label={say(ones)} value={pan.ones} least={0} most={24} onSet={(n) => set({ [side]: { ...pan, ones: n } })} />
          </Row>
        );
      })}
    </>
  );
}

function AngleLaunchFields({ level, set, say }: FieldsProps) {
  const rock = level.rock as { x: number; height: number } | null | undefined;
  const hasSpeed = level.power !== null && level.power !== undefined;
  return (
    <>
      <Row>
        <Num label={say("Metres to the mat")} value={level.x} least={12} most={85} onSet={(x) => set({ x })} />
        <Num label={say("Height of the island in metres")} value={level.y} least={0} most={20} onSet={(y) => set({ y })} />
      </Row>
      <label className="check"><input type="checkbox" checked={!hasSpeed} onChange={(e) => set({ power: e.target.checked ? null : 20 })} /><span>{say("The student chooses the speed too")}</span></label>
      {hasSpeed && <Row><Num label={say("Speed in metres a second")} value={level.power} least={10} most={30} onSet={(power) => set({ power: power ?? "" })} /></Row>}
      <label className="check"><input type="checkbox" checked={!!rock} onChange={(e) => set({ rock: e.target.checked ? { x: 20, height: 10 } : null })} /><span>{say("Put a rock in the way")}</span></label>
      {rock && (
        <Row>
          <Num label={say("Metres to the rock")} value={rock.x} least={5} most={80} onSet={(x) => set({ rock: { ...rock, x } })} />
          <Num label={say("Height of the rock in metres")} value={rock.height} least={1} most={30} onSet={(height) => set({ rock: { ...rock, height } })} />
        </Row>
      )}
    </>
  );
}

/** A table of places seen from above; the first row is the back. */
function PlaceTable({ caption, rows, cell }: { caption: string; rows: number[]; cell: (x: number, y: number) => ReactNode }) {
  return (
    <div className="sk-scroll">
      <table className="sk-places">
        <caption>{caption}</caption>
        <tbody>{rows.map((width, y) => <tr key={y}>{upTo(width).map((x) => <td key={x}>{cell(x, y)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function SizeFields({ wide, deep, most, onSet, say }: { wide: number; deep: number; most: number; onSet: (wide: number, deep: number) => void; say: Say }) {
  const sizes = upTo(most).map((i) => [String(i + 1), String(i + 1)] as const);
  return (
    <Row>
      <Choose label={say("Places across")} value={String(wide)} options={sizes} onSet={(n) => onSet(Number(n), deep)} />
      <Choose label={say("Places deep")} value={String(deep)} options={sizes} onSet={(n) => onSet(wide, Number(n))} />
    </Row>
  );
}

function CountCubesFields({ level, set, say }: FieldsProps) {
  const heights = level.heights as number[][];
  const options = upTo(5).map((n) => [String(n), String(n)] as const);
  return (
    <>
      <SizeFields wide={heights[0].length} deep={heights.length} most={4} say={say}
                  onSet={(wide, deep) => set({ heights: upTo(deep).map((y) => upTo(wide).map((x) => heights[y]?.[x] ?? 1)) })} />
      <PlaceTable caption={say("Cubes on each place, seen from above. The first row is at the back.")} rows={heights.map((row) => row.length)}
                  cell={(x, y) => <Choose label={say("Row {y}, place {x}", { y: y + 1, x: x + 1 })} value={String(heights[y][x])} options={options}
                                          onSet={(n) => set({ heights: placed(heights, y, placed(heights[y], x, Number(n))) })} />} />
    </>
  );
}

const PATH_CARDS: [string, Phrase][] = [["F", "Forward"], ["L", "Turn left"], ["R", "Turn right"], ["J", "Jump"], ["2", "Repeat 2 times"], ["3", "Repeat 3 times"], ["4", "Repeat 4 times"]];

function CubePathFields({ level, set, say }: FieldsProps) {
  const map = level.map as string[];
  const stars = level.stars as [number, number][];
  const flag = level.flag as [number, number];
  const cards = level.cards as string[];
  const heights = [[".", say("No block")] as const, ...upTo(5).map((n) => [String(n), String(n)] as const)];
  const starAt = (x: number, y: number) => stars.findIndex((star) => star[0] === x && star[1] === y);
  const isFlag = (x: number, y: number) => flag[0] === x && flag[1] === y;

  function resize(wide: number, deep: number) {
    const stays = ([x, y]: [number, number]) => x < wide && y < deep;
    set({
      map: upTo(deep).map((y) => upTo(wide).map((x) => map[y]?.[x] ?? "0").join("")),
      stars: stars.filter(stays), flag: stays(flag) ? flag : [wide - 1, deep - 1],
    });
  }

  return (
    <>
      <SizeFields wide={Math.max(...map.map((row) => row.length))} deep={map.length} most={6} say={say} onSet={resize} />
      <PlaceTable caption={say("Height of each block, seen from above. The rover starts on the first block and looks to the right.")} rows={map.map((row) => row.length)}
                  cell={(x, y) => (
                    <>
                      <Choose label={say("Row {y}, place {x}", { y: y + 1, x: x + 1 })} value={map[y][x]} options={heights}
                              onSet={(height) => set({ map: placed(map, y, map[y].slice(0, x) + height + map[y].slice(x + 1)) })} />
                      {(x > 0 || y > 0) && (
                        <span className="sk sk-marks-on">
                          <SkButton isLocked={starAt(x, y) === -1 && stars.length >= 4} isPressed={starAt(x, y) !== -1} label={say("Star on row {y}, place {x}", { y: y + 1, x: x + 1 })}
                                    onPress={() => set({ stars: starAt(x, y) === -1 ? [...stars, [x, y]] : without(stars, starAt(x, y)) })}>★</SkButton>
                          <SkButton isLocked={isFlag(x, y)} isPressed={isFlag(x, y)} label={say("Flag on row {y}, place {x}", { y: y + 1, x: x + 1 })} onPress={() => set({ flag: [x, y] })}>⚑</SkButton>
                        </span>
                      )}
                    </>
                  )} />
      <Row><Num label={say("Most cards")} value={level.most} least={1} most={8} onSet={(most) => set({ most })} /></Row>
      <div role="group" aria-label={say("Cards the student may use")} className="sk-fields">
        {PATH_CARDS.map(([card, name]) => (
          <label key={card} className="check"><input type="checkbox" checked={cards.includes(card)}
            onChange={(e) => set({ cards: PATH_CARDS.map(([one]) => one).filter((one) => (one === card ? e.target.checked : cards.includes(one))) })} /><span>{say(name)}</span></label>
        ))}
      </div>
    </>
  );
}

const FIELDS: Record<SkillGameName, (props: FieldsProps) => ReactNode> = {
  SHAPE_CODE: ShapeCodeFields, FRACTION_POUR: FractionPourFields, LINE_HUNTER: LineHunterFields, ATOM_BUILDER: AtomBuilderFields, LOGIC_LAMP: LogicLampFields,
  TIME_ORDER: TimeOrderFields, WORD_BUILDER: WordBuilderFields, COLOUR_LAB: ColourLabFields, BALANCE_SCALE: BalanceScaleFields, ANGLE_LAUNCH: AngleLaunchFields,
  COUNT_CUBES: CountCubesFields, CUBE_PATH: CubePathFields,
};

export function OwnLevel({ game, level, onChange }: { game: SkillGameName; level: Level; onChange: (level: Level) => void }) {
  const say = useSay();
  const Fields = FIELDS[game];
  return <div className="sk-level"><Fields level={level} set={(patch) => onChange({ ...level, ...patch })} say={say} /></div>;
}
