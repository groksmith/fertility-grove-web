import { describe, expect, it } from "vitest";
import { HELP_FAQ } from "./faq";
import { helpAnswers } from "./hooks";

describe("Help answers", () => {
  it("uses the API's answers in their order", () => {
    expect(
      helpAnswers({
        crisisResources: [],
        answers: [
          { id: "b", question: "Second?", answer: "Two.", sortOrder: 2 },
          { id: "a", question: "First?", answer: "One.", sortOrder: 1 },
        ],
      }),
    ).toEqual([
      { q: "First?", a: "One." },
      { q: "Second?", a: "Two." },
    ]);
  });

  it("keeps the prototype's answers while the API has none", () => {
    expect(helpAnswers({ crisisResources: null, answers: [] })).toBe(HELP_FAQ);
    expect(helpAnswers(null)).toBe(HELP_FAQ);
  });
});
