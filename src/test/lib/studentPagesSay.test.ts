import { describe, expect, it } from "vitest";
import { statusText as emailStatus } from "../../lib/communication";
import { sayIn } from "../../lib/say";
import { emptyQuestion, problems, statusText } from "../../lib/studentQuestions";

const fr = sayIn("fr");
const es = sayIn("es");

describe("the student pages outside play, in the student's language", () => {
  it("says what is still wrong with a question, with its numbers", () => {
    expect(problems(emptyQuestion(), fr)).toEqual([
      "Écris ta question dans la première case.", "Écris au moins 2 réponses au choix."]);
  });

  it("says what became of a question, and keeps the teacher's own words", () => {
    expect(statusText({ status: "PENDING", decisionNote: null }, es)).toBe("Esperando a tu profesor");
    expect(statusText({ status: "REJECTED", decisionNote: "Too easy" }, es)).toBe("No usada: Too easy");
  });

  it("says whether a message was emailed; staff pages, which pass no language, stay in English", () => {
    expect(emailStatus("SENT", null, fr)).toBe("Envoyé par e-mail");
    expect(emailStatus("SENT")).toBe("Emailed");
  });

  it("fills in the seconds in the game server's own sentence", () => {
    const wait = (n: number, unit: string) =>
      `Your last answer was wrong, so you sit this one out for a moment. You can answer in ${n} ${unit}.`;
    expect(es.known(wait(1, "second"))).toContain("en 1 segundo.");
    expect(es.known(wait(3, "seconds"))).toContain("en 3 segundos.");
  });
});
