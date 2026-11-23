import { describe, expect, it } from "vitest";
import {
  hasMath, mathProblem, mathSpeech, renderMath, sanitiseMathml, splitMath, textSpeech,
} from "../../lib/math";

describe("splitting maths out of ordinary text", () => {
  it("keeps plain text in one piece", () => {
    expect(splitMath("What is 2 + 2?")).toEqual([{ math: false, text: "What is 2 + 2?" }]);
    expect(hasMath("What is 2 + 2?")).toBe(false);
  });

  it("finds the maths between the words", () => {
    expect(splitMath("What is \\(\\frac{1}{2}\\) of 10?")).toEqual([
      { math: false, text: "What is " },
      { math: true, text: "\\frac{1}{2}" },
      { math: false, text: " of 10?" },
    ]);
  });

  it("finds several pieces", () => {
    expect(splitMath("\\(a\\) and \\(b\\)").filter((p) => p.math).map((p) => p.text)).toEqual(["a", "b"]);
  });

  it("leaves a price alone", () => {
    expect(hasMath("Which costs $5 more than $3?")).toBe(false);
  });
});

describe("rendering", () => {
  it("draws MathML, not KaTeX's own HTML", () => {
    const html = renderMath("\\frac{1}{2}");
    expect(html).toContain("<math");
    expect(html).toContain("<mfrac>");
    expect(html).not.toContain("katex-html");
  });

  it("draws rather than throws when the LaTeX is wrong", () => {
    expect(() => renderMath("\\frac{1}")).not.toThrow();
  });
});

describe("sanitising what reaches the page", () => {
  it("keeps the MathML elements and attributes KaTeX needs", () => {
    const html = sanitiseMathml('<math xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>1</mn><mn>2</mn></mfrac></math>');
    expect(html).toBe('<math xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>1</mn><mn>2</mn></mfrac></math>');
  });

  it("drops a script, an image and an event handler", () => {
    expect(sanitiseMathml("<math><script>alert(1)</script></math>")).toBe("<math>alert(1)</math>");
    expect(sanitiseMathml('<math><img src=x onerror="alert(1)"></math>')).toBe("<math></math>");
    expect(sanitiseMathml('<mi onclick="alert(1)" href="javascript:alert(1)">x</mi>')).toBe("<mi>x</mi>");
  });

  it("drops a colour KaTeX hard-codes, so maths keeps the school's own colours", () => {
    expect(sanitiseMathml('<mstyle mathcolor="#cc0000"><mtext>\\nope</mtext></mstyle>'))
      .toBe("<mstyle><mtext>\\nope</mtext></mstyle>");
  });

  it("escapes a quote smuggled into an attribute it keeps", () => {
    expect(sanitiseMathml('<math display="a&quot;b"></math>')).toBe('<math display="a&amp;quot;b"></math>');
  });

  it("lets nothing through from real KaTeX output but MathML", () => {
    // The TeX a teacher typed stays as inert text in <annotation>; what must not survive is a link or a handler.
    const html = renderMath("\\href{javascript:alert(1)}{tap me}\\htmlData{a=1}{b}");
    expect(html).not.toMatch(/<a[\s>]|href=|onerror=|onclick=|<script/i);
  });
});

describe("saying maths aloud", () => {
  it("reads a fraction, a root and a power as words", () => {
    expect(mathSpeech("\\frac{1}{2}")).toBe("1 over 2");
    expect(mathSpeech("\\sqrt{9}")).toBe("the square root of 9");
    expect(mathSpeech("x^{2}")).toBe("x to the power 2");
  });

  it("reads the signs", () => {
    expect(mathSpeech("3 \\times 4 = 12")).toBe("3 times 4 equals 12");
    expect(mathSpeech("x \\leq 5")).toBe("x is less than or equal to 5");
  });

  it("reads a whole question, words and maths together", () => {
    expect(textSpeech("What is \\(\\frac{1}{2}\\) of 10?")).toBe("What is 1 over 2 of 10?");
  });

  it("leaves text with no maths exactly as it is", () => {
    expect(textSpeech("What is 2 + 2?")).toBe("What is 2 + 2?");
  });

  // The two are not interchangeable, and getting it wrong is silent: MathText renders one segment at a time, and
  // splitMath has already stripped the \( \), so a segment reaching textSpeech comes back as raw LaTeX. That shipped
  // once as an aria-label reading "backslash frac one two".
  it("says a bare segment as words — the shape MathText passes", () => {
    expect(mathSpeech("\\frac{1}{2}")).toBe("1 over 2");
    expect(textSpeech("\\frac{1}{2}")).toBe("\\frac{1}{2}");
  });
});

describe("telling the teacher what is wrong", () => {
  it("says nothing when the maths is fine", () => {
    expect(mathProblem("What is \\(\\frac{1}{2}\\)?")).toBeNull();
    expect(mathProblem("No maths here")).toBeNull();
  });

  it("names the problem when it is not", () => {
    expect(mathProblem("\\(\\frac{1\\)")).toMatch(/Expected|Can't|KaTeX/i);
  });
});
