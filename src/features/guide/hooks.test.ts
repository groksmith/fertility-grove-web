import { describe, expect, it } from "vitest";
import { CRISIS_REPLY } from "@/lib/rules/guide";
import { paragraphs, toList, toTurn } from "./hooks";

const answer = {
  chatId: "c1",
  exchangeId: "e1",
  outcome: "Answered",
  answer: "IVF stands for in vitro fertilization.\n\nIt has several steps.",
  showCrisisResources: false,
  articles: [{ id: "a1", title: "What IVF involves" }],
  groups: [{ id: "g1", name: "IVF" }],
  creditsUsed: 1,
  balance: 19,
  isLow: false,
  label: "AI, not a doctor.",
};

describe("Grove Guide mapping", () => {
  it("splits an answer into paragraphs", () => {
    expect(paragraphs(" One.\n\n\nTwo. ")).toEqual(["One.", "Two."]);
    expect(paragraphs(null)).toEqual([]);
  });

  it("maps a streamed answer to a turn", () => {
    expect(toTurn("What is IVF?", answer)).toMatchObject({
      id: "e1",
      question: "What is IVF?",
      kind: "answer",
      answer: ["IVF stands for in vitro fertilization.", "It has several steps."],
      citations: [{ slug: "a1", title: "What IVF involves" }],
      groups: ["g1"],
      groupNames: { g1: "IVF" },
      cost: 1,
      label: "AI, not a doctor.",
    });
  });

  it("gives a crisis the Guide's own words, and reads a saved rating", () => {
    const turn = toTurn("q", {
      ...answer,
      id: "e2",
      question: "q",
      outcome: "Crisis",
      answer: null,
      showCrisisResources: true,
      creditsUsed: 0,
      rating: "NotHelpful",
      ratingReason: "Too short",
      askedAt: "2026-12-01T00:00:00Z",
      label: null,
    });
    expect(turn.kind).toBe("crisis");
    expect(turn.answer).toEqual([...CRISIS_REPLY]);
    expect(turn.rating).toBe("not-helpful");
    expect(turn.ratingReason).toBe("Too short");
  });

  it("maps a list with stable question ids", () => {
    const list = toList({
      id: "l1",
      appointmentType: "TestResults",
      appointmentTypeLabel: "Test results",
      appointmentDate: "2027-01-14",
      onYourMind: null,
      isSaved: true,
      creditsUsed: 2,
      questions: [
        { topic: "Results", text: "What do my numbers mean?" },
        { topic: "Next steps", text: "What happens next?" },
      ],
      label: "AI",
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    });
    expect(list).toMatchObject({ type: "Test results", date: "2027-01-14", questionCount: 2 });
    expect(list.questions.map((q) => q.id)).toEqual(["l1-0", "l1-1"]);
  });
});
