import { describe, expect, it } from "vitest";
import { REPORT_REASONS } from "@/config/options";
import { appealOutcome, decisionText, reportReasonCode } from "./moderation";

describe("report reason codes", () => {
  it("gives every report reason a distinct code", () => {
    const codes = REPORT_REASONS.map(reportReasonCode);
    expect(codes.every((c) => /^[a-z_]+$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(REPORT_REASONS.length);
  });
});

describe("decisionText", () => {
  it("names a removed comment or post in the email's words", () => {
    expect(decisionText({ action: "Remove", contentKind: "Comment" }).what).toBe(
      "Our team removed one of your comments because it didn't follow our community guidelines.",
    );
    expect(decisionText({ action: "Remove", contentKind: "Post" }).what).toContain(
      "one of your posts",
    );
  });

  it("dates a suspension, and says when it is permanent", () => {
    expect(decisionText({ action: "Suspend", contentKind: null }, "March 3, 2027")).toEqual({
      title: "Your account is paused until March 3, 2027",
      what: "Our team has paused your Fertility Grove account until March 3, 2027.",
    });
    expect(decisionText({ action: "Suspend", contentKind: null }).what).toContain("permanently");
  });

  it("falls back to the warning for a warning or an unknown action", () => {
    const warn = decisionText({ action: "Warn", contentKind: null });
    expect(warn.title).toBe("About your activity on Fertility Grove");
    expect(decisionText({ action: null, contentKind: null })).toEqual(warn);
  });
});

describe("appealOutcome", () => {
  it("says whether the decision stands, was reversed or is still waiting", () => {
    expect(appealOutcome("Reversed")).toContain("reversed");
    expect(appealOutcome("DecisionStands")).toContain("stands");
    expect(appealOutcome("Open")).toContain("We have your appeal");
    expect(appealOutcome(null)).toBe(appealOutcome("Open"));
  });
});
