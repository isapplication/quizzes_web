import { BUBBLE_RADIUS, bubbleCentre, CODE_BLOCK, codeSquares, MARK, MARK_CENTRES, rowStart, SHEET_HEIGHT, SHEET_WIDTH, type SheetRow } from "@/lib/answerSheet";
import { useSay } from "@/lib/say";
import { letter } from "@/lib/worksheet";

/** A circle as a path, so that the hundreds on a sheet are one element. */
function circle(x: number, y: number, radius: number): string {
  return `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`;
}

/** The largest letters, up to {@code most}, that keep this line within {@code width}: a name or a translation can be long. */
const fitting = (text: string, width: number, most: number) => Math.min(most, width / (0.55 * text.length));
const short = (text: string, most: number) => (text.length > most ? text.slice(0, most - 1) + "…" : text);

/**
 * One printed answer sheet: black on white in every theme, because the camera reads it. It carries the student's name for
 * the person handing it out; the printed code is only a number.
 */
export function AnswerSheetPage({ code, name, batch, title, rows }: { code: string; name: string; batch: string; title: string; rows: SheetRow[] }) {
  const say = useSay();
  const howToFill = say("Fill in the whole circle with a dark pencil or pen. Rub a wrong one out well.");
  const manyAnswers = say("A plus sign (+): this question can have more than one answer.");
  const squares = codeSquares(code);
  const outlines = rows.map((row, i) => Array.from({ length: row.choices }, (_, choice) => {
    const at = bubbleCentre(i, choice);
    return circle(at.x, at.y, BUBBLE_RADIUS);
  }).join("")).join("");
  return (
    <svg className="answer-sheet" viewBox={`0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}`} role="img" direction="ltr"
         aria-label={say("Answer sheet of {name}: {n} rows", { name, n: rows.length })}>
      <rect width={SHEET_WIDTH} height={SHEET_HEIGHT} fill="#fff" />
      {MARK_CENTRES.map((mark) => (
        <g key={mark.x + "," + mark.y}>
          <circle cx={mark.x} cy={mark.y} r={(MARK.holeRadius + MARK.ringRadius) / 2} fill="none" stroke="#000" strokeWidth={MARK.ringRadius - MARK.holeRadius} />
          <circle cx={mark.x} cy={mark.y} r={MARK.dotRadius} />
        </g>
      ))}
      <path shapeRendering="crispEdges" d={squares.map((dark, i) => dark
        ? `M${CODE_BLOCK.x + (i % CODE_BLOCK.columns) * CODE_BLOCK.square} ${CODE_BLOCK.y + Math.floor(i / CODE_BLOCK.columns) * CODE_BLOCK.square}h${CODE_BLOCK.square}v${CODE_BLOCK.square}h${-CODE_BLOCK.square}z`
        : "").join("")} />
      <g className="answer-sheet-words">
        <text x="12" y="26" fontSize={fitting(name, 112, 6.5)} fontWeight="700">{name}</text>
        <text x="12" y="33" fontSize="3.8">{short(batch, 50)}</text>
        <text x="12" y="38.5" fontSize="3.8">{short(title, 50)}</text>
        {rows.some((row) => row.many) && <text x="12" y="45" fontSize={fitting(manyAnswers, 112, 3.3)}>{manyAnswers}</text>}
        <text x="12" y="51" fontSize={fitting(howToFill, 156, 3.3)}>{howToFill}</text>
        {rows.map((row, i) => {
          const start = rowStart(i);
          return <text key={row.number} x={start.x} y={start.y + 1.4} fontSize="4" fontWeight="700">{row.number}{row.many ? "+" : ""}</text>;
        })}
      </g>
      <path d={outlines} fill="none" stroke="#000" strokeWidth="0.35" />
      {/* Light grey: dark letters would look like pencil to the camera. */}
      <g className="answer-sheet-words" fill="#999" fontSize="2.8" textAnchor="middle" aria-hidden="true">
        {rows.map((row, i) => Array.from({ length: row.choices }, (_, choice) => {
          const at = bubbleCentre(i, choice);
          return <text key={i + "-" + choice} x={at.x} y={at.y + 1}>{letter(choice)}</text>;
        }))}
      </g>
    </svg>
  );
}
