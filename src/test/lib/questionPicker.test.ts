import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANY_TOPIC, fitsGrade, ideaRequest, questionCount, topicFromTitle, topicOk, topicWords } from "@/lib/ideas";
import {
  alreadyIn, answerLine, LIBRARY_TYPES, MAX_QUESTIONS, picked, PICKER_SOURCES, pickerUrl, room, withPicked, type PickerItem,
} from "@/lib/questionPicker";
import { blank, fromServer, QTYPE_LABEL, toServer } from "@/lib/questionTypes";
import { sayIn } from "@/lib/say";
import { words as STAFF } from "@/lib/words/staff/fr";

const read = (path: string) => readFileSync(path, "utf8");

/** A library question as the picker API sends it: the editor's shape, with its picture mark and where it came from. */
function item(id: string, text: string, more: Record<string, unknown> = {}): PickerItem {
  return {
    kind: "LIBRARY", questionId: id, quizTitle: "Fractions on a number line", course: "Grade 4 Math",
    question: {
      type: "QUIZ", text, timeLimitSeconds: 20, points: 1, choices: ["1/2", "1/3", "1/4", "1/5"], correctIndex: 0, correctIndexes: [0],
      payload: {}, explanation: "Two equal parts make halves.", standard: "MA.4.FR", solution: null, visual: "🍕",
      pickedFrom: { kind: "LIBRARY", id }, ...more,
    },
  };
}

describe("the question picker's search", () => {
  const search = { source: "library" as const, grade: 4, course: "", standard: "", type: "" as const, text: "", exclude: "quiz-1", page: 0 };

  it("asks the library by grade, with the course, standard, type and words only when chosen", () => {
    expect(pickerUrl(search)).toBe("/api/v1/question-picker/questions?source=library&grade=4&scope=all");
    const u = new URL("http://x" + pickerUrl({ ...search, course: "c-1", standard: "MA.4.FR", type: "TRUE_FALSE", text: "  equal parts ", page: 2 }));
    expect(Object.fromEntries(u.searchParams)).toEqual({
      source: "library", grade: "4", scope: "all", course: "c-1", standard: "MA.4.FR", types: "TRUE_FALSE", q: "equal parts", page: "2",
    });
  });

  it("leaves the quiz being edited out of My quizzes, and never sends a grade for the teacher's own school", () => {
    expect(pickerUrl({ ...search, source: "mine" })).toBe("/api/v1/question-picker/questions?source=mine&exclude=quiz-1");
    expect(pickerUrl({ ...search, source: "shared", course: "c-1" })).toBe("/api/v1/question-picker/questions?source=shared");
  });

  it("offers the three places to look, and for the library only the types it holds", () => {
    expect(PICKER_SOURCES.map((s) => s.label)).toEqual(["IS Quiz library", "My quizzes", "Shared by colleagues"]);
    expect(LIBRARY_TYPES).toEqual(["QUIZ", "TRUE_FALSE", "TYPE_ANSWER", "PUZZLE", "SLIDER"]);
    for (const t of LIBRARY_TYPES) expect(QTYPE_LABEL[t]).toBeTruthy();
  });
});

describe("adding picked questions", () => {
  it("adds them at the end as full copies: answer, explanation, standard, picture mark and where they came from", () => {
    const mine = [{ ...blank("QUIZ"), text: "My own question?" }];
    const next = withPicked(mine, [item("a", "Which fraction is one half?"), item("b", "Which fraction is one third?")]);
    expect(next.map((q) => q.text)).toEqual(["My own question?", "Which fraction is one half?", "Which fraction is one third?"]);
    expect(next[0]).toBe(mine[0]);
    expect(next[1]).toMatchObject({
      type: "QUIZ", correctIndexes: [0], explanation: "Two equal parts make halves.", standard: "MA.4.FR", visual: "🍕",
      pickedFrom: { kind: "LIBRARY", id: "a" },
    });
  });

  it("keeps the picture mark and the note through a save, and drops a note of an unknown kind", () => {
    const sent = toServer(picked(item("a", "Which fraction is one half?")));
    expect(sent.visual).toBe("🍕");
    expect(sent.pickedFrom).toEqual({ kind: "LIBRARY", id: "a" });
    // What the server sends back opens the same again (autosave saves it once more).
    const again = toServer(fromServer(sent as unknown as Record<string, unknown>));
    expect(again.visual).toBe("🍕");
    expect(again.pickedFrom).toEqual({ kind: "LIBRARY", id: "a" });
    expect(fromServer({ ...item("a", "x").question, pickedFrom: { kind: "ELSEWHERE", id: "a" } }).pickedFrom).toBeNull();
    // A question the teacher writes has neither.
    expect(toServer(blank("QUIZ"))).toMatchObject({ visual: null, pickedFrom: null });
  });

  it("marks what the quiz already holds: picked before, or the same words", () => {
    const quiz = withPicked([{ ...blank("QUIZ"), text: "What is  a fraction?" }], [item("a", "Which fraction is one half?")]);
    expect(alreadyIn(quiz, item("a", "Reworded in the library since"))).toBe(true);
    expect(alreadyIn(quiz, item("z", "what is a FRACTION?"))).toBe(true);
    expect(alreadyIn(quiz, item("b", "Which fraction is one third?"))).toBe(false);
    // An unwritten question in the quiz matches nothing.
    expect(alreadyIn([blank("QUIZ")], item("c", ""))).toBe(false);
  });

  it("never goes past a quiz's 100 questions", () => {
    const full = Array.from({ length: MAX_QUESTIONS - 1 }, () => blank("QUIZ"));
    expect(room(full)).toBe(1);
    expect(withPicked(full, [item("a", "One?"), item("b", "Two?")])).toHaveLength(MAX_QUESTIONS);
    expect(room([...full, blank("QUIZ")])).toBe(0);
    expect(withPicked([...full, blank("QUIZ")], [item("a", "One?")])).toHaveLength(MAX_QUESTIONS);
  });
});

describe("the answer the picker shows", () => {
  it("names the right answer for each type the library holds", () => {
    expect(answerLine(picked(item("a", "Half?")))).toBe("1/2");
    expect(answerLine(fromServer({ type: "TRUE_FALSE", text: "A square has four sides.", choices: ["True", "False"], correctIndexes: [0] }))).toBe("True");
    expect(answerLine(fromServer({ type: "TYPE_ANSWER", text: "Capital of France?", payload: { accept: ["Paris", "paris"] } }))).toBe("Paris, paris");
    expect(answerLine(fromServer({ type: "SLIDER", text: "Boiling point?", payload: { min: 0, max: 200, step: 1, answer: 100, tol: 0, unit: "°C" } }))).toBe("100 °C");
    expect(answerLine(fromServer({ type: "PUZZLE", text: "Order these.", choices: ["one", "two", "three"] }))).toBe("one → two → three");
  });

  it("shows no answer where there is no one right answer", () => {
    expect(answerLine(fromServer({ type: "POLL", text: "Which do you like?", choices: ["A", "B"] }))).toBeNull();
    expect(answerLine(fromServer({ type: "OPEN_ENDED", text: "What is still unclear?" }))).toBeNull();
    expect(answerLine(blank("QUIZ"))).toBeNull();
  });
});

describe("idea cards", () => {
  const card = { gradeMin: 3, gradeMax: 8, slots: [{ count: 3, type: "MIXED", fill: "LIBRARY" as const, line: "A question about …" },
    { count: 1, type: "OPEN_ENDED", fill: "LINE" as const, line: "What is still unclear about …?" }] };

  it("shows a card only for the grades it is written for, and counts its questions", () => {
    expect([2, 3, 8, 9].map((g) => fitsGrade(card, g))).toEqual([false, true, true, false]);
    expect(questionCount(card)).toBe(4);
  });

  it("takes a topic of 2 to 50 characters, tidied", () => {
    expect(topicWords("  the   water cycle ")).toBe("the water cycle");
    expect([" a ", "ab", "x".repeat(50), "x".repeat(51)].map(topicOk)).toEqual([false, true, true, false]);
    expect(topicFromTitle(" The American  Revolution ")).toBe("The American Revolution");
    expect(topicFromTitle("An extremely long library quiz title that goes on and on and on").length).toBeLessThanOrEqual(50);
  });

  it("sends a standard only together with a course", () => {
    expect(ideaRequest(4, "c-1", "MA.4.FR", " fractions ", "Math"))
      .toEqual({ grade: 4, subject: "Math", courseId: "c-1", standard: "MA.4.FR", topic: "fractions", anyTopic: false });
    expect(ideaRequest(4, "", "MA.4.FR", "fractions")).toEqual({ grade: 4, subject: "Other", courseId: null, standard: null, topic: "fractions", anyTopic: false });
    // The whole course only when the teacher asks for it; otherwise their words choose the questions.
    expect(ideaRequest(4, "c-1", "", "fractions", "Math")).toMatchObject({ courseId: "c-1", standard: null, anyTopic: false });
    expect(ideaRequest(4, "c-1", ANY_TOPIC, "Unit 3", "Math")).toMatchObject({ courseId: "c-1", standard: null, anyTopic: true });
    expect(ideaRequest(4, "", ANY_TOPIC, "Unit 3")).toMatchObject({ courseId: null, standard: null, anyTopic: false });
  });
});

describe("where the picker and the idea cards are found", () => {
  const editor = read("src/app/teacher/quiz/[quizId]/edit/page.tsx");
  const panel = read("src/components/QuestionPicker.tsx");
  const ideas = read("src/app/teacher/ideas/page.tsx");

  it("the editor offers the picker under Add a question and in an empty quiz, with Undo after adding", () => {
    expect(editor.match(/say\("Pick ready questions"\)/g)).toHaveLength(2);
    expect(editor).toContain("<AddQuestion onAdd={add} onPick={() => setPicking(true)} />");
    expect(editor).toContain("onClick={undoPicked}>{say(\"Undo\")}");
    expect(editor).toContain("withPicked(questions, items)");
  });

  it("the panel is a native modal dialog with a label on every control", () => {
    expect(panel).toContain("showModal()");
    expect(panel).toContain("aria-labelledby={titleId}");
    for (const field of ["-q", "-grade", "-course", "-type"]) {
      expect(panel).toContain("htmlFor={id + \"" + field + "\"}");
      expect(panel).toContain("id={id + \"" + field + "\"}");
    }
    expect(panel).toContain("disabled={has}");
    expect(panel).toContain("say(\"Already in this quiz\")");
  });

  it("Get ideas is on the home page and in the Create menu, and has four shelves", () => {
    expect(read("src/app/home/page.tsx")).toContain("href=\"/teacher/ideas\"");
    expect(read("src/components/AppFrame.tsx")).toContain("href=\"/teacher/ideas\"");
    for (const shelf of ["Ready quizzes", "Pick questions", "Idea cards", "From your class"]) expect(ideas).toContain("say(\"" + shelf + "\")");
    expect(ideas).toContain("/draft");
    expect(ideas).toContain("/preview");
  });

  it("the help page explains both", () => {
    const help = read("src/app/help/page.tsx");
    expect(help).toContain("How do I add ready questions to my quiz?");
    expect(help).toContain("What are idea cards?");
    expect(help).toContain("do not use AI");
  });

  it("says its words in every staff language", () => {
    for (const phrase of ["Pick ready questions", "Add {n} questions to my quiz", "Already in this quiz", "Get ideas", "Use this idea", "Make the draft"]) {
      expect(Object.hasOwn(STAFF, phrase), phrase).toBe(true);
    }
    expect(sayIn("fr")("Pick ready questions")).toBe("Choisir des questions prêtes");
    expect(sayIn("es")("Add {n} questions to my quiz", { n: 3 })).toBe("Añadir 3 preguntas a mi cuestionario");
    expect(sayIn("ar")("Get ideas")).toBe("احصل على أفكار");
  });

  it("is styled with theme variables only, and every control is 44px or taller", () => {
    const css = read("src/app/globals.css");
    const own = css.slice(css.indexOf("/* ---------- The question picker and \"Get ideas\""));
    expect(own.length).toBeGreaterThan(1000);
    // No raw colour: every colour comes from a variable, so each look and a school's own colours apply.
    expect(own.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g)).toBeNull();
    expect(own).toContain("dialog.qpick:modal { overscroll-behavior: contain; }");
    for (const control of [".qpick-sources button", ".qpick-filters :is(input, select)", ".qpick-actions .btn", ".qpick-answer summary",
      ".qpick-row", ".idea-dialog .btn", ".ideas-shelf .btn"]) {
      const rule = own.slice(own.indexOf(control + " {"));
      expect(rule.slice(0, rule.indexOf("}")), control).toContain("min-block-size: 44px");
    }
    for (const file of [panel, ideas]) expect(file.match(/#[0-9a-fA-F]{6}\b|\brgba?\(/g)).toBeNull();
  });
});
