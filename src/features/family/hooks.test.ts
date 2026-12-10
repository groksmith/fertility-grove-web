import { describe, expect, it } from "vitest";
import { registerLabels } from "@/lib/api/options";
import { activityText, toItem, toNote, toSharedView } from "./hooks";

const shared = {
  id: "s1",
  kind: "AppointmentList",
  itemId: "l1",
  title: "Test results questions",
  access: "Edit",
  note: "For Friday",
  sharedAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  sharedByMe: false,
  ownerFirstName: "Sam",
  canEdit: true,
};

describe("family space mapping", () => {
  it("maps a shared item, reading kinds and access whatever their case", () => {
    expect(toItem(shared)).toMatchObject({
      id: "s1",
      sharedId: "s1",
      kind: "appointment-list",
      refId: "l1",
      owner: "partner",
      access: "edit",
      note: "For Friday",
      canEdit: true,
    });
    expect(toItem({ ...shared, kind: "journey_summary", access: "view" })?.kind).toBe(
      "journey-summary",
    );
    expect(toItem({ ...shared, kind: "Mystery" })).toBeUndefined();
  });

  it("words activity rows by who did what", () => {
    const row = { itemTitle: "Our plan", byMe: false, byFirstName: "Sam" };
    expect(activityText({ ...row, action: "Shared" })).toBe("Sam shared Our plan");
    expect(activityText({ ...row, action: "AccessChanged" })).toBe(
      "Sam changed access to Our plan",
    );
    expect(activityText({ ...row, action: "StoppedSharing" })).toBe("Sam stopped sharing Our plan");
    expect(activityText({ ...row, byMe: true, action: "Edited" })).toBe("You edited Our plan");
    expect(activityText({ ...row, action: "Something" })).toBe("Sam updated Our plan");
  });

  it("lists a note's versions newest first, by me or the partner", () => {
    const note = toNote({
      id: "n1",
      title: "Questions",
      body: "Now",
      createdAt: "2026-12-01T00:00:00Z",
      createdByMe: true,
      updatedAt: "2026-12-03T00:00:00Z",
      history: [
        {
          id: "v1",
          title: "Q",
          body: "First",
          savedAt: "2026-12-01T00:00:00Z",
          savedByMe: true,
          savedByFirstName: null,
        },
        {
          id: "v2",
          title: "Q",
          body: "Second",
          savedAt: "2026-12-02T00:00:00Z",
          savedByMe: false,
          savedByFirstName: "Sam",
        },
      ],
    });
    expect(note.versions.map((v) => [v.id, v.by])).toEqual([
      ["v2", "partner"],
      ["v1", "me"],
    ]);
  });
});

describe("shared journey summaries and Guide answers", () => {
  const detail = { ...shared, list: null };

  it("reads a journey summary's codes as the onboarding words", () => {
    registerLabels(["Trying to conceive", "IVF", "PCOS", "IVF with my own eggs"]);
    const v = toSharedView({
      ...detail,
      kind: "JourneySummary",
      title: "Sam's journey",
      journey: {
        journeyStages: ["trying_to_conceive"],
        treatments: ["ivf"],
        nextTreatmentDate: "2027-01-12",
        diagnoses: ["pcos"],
        paths: [],
      },
    });
    expect(v).toMatchObject({
      kind: "journey-summary",
      sharedBy: "Sam",
      journey: {
        stages: ["Trying to conceive"],
        treatments: ["IVF"],
        nextDate: "2027-01-12",
        diagnoses: ["PCOS"],
        paths: [],
      },
    });
  });

  it("splits a Guide answer into paragraphs, and says who shared it", () => {
    const v = toSharedView({
      ...detail,
      kind: "GuideAnswer",
      sharedByMe: true,
      guideAnswer: {
        question: "What is AMH?",
        answer: "One.\n\nTwo.",
        askedAt: "2026-12-02T00:00:00Z",
      },
    });
    expect(v).toMatchObject({
      kind: "guide-answer",
      sharedBy: "you",
      answer: { question: "What is AMH?", paragraphs: ["One.", "Two."] },
    });
  });

  it("leaves other kinds to their own pages", () => {
    expect(toSharedView(detail)).toBeUndefined();
  });
});
