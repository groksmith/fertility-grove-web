import { describe, expect, it } from "vitest";
import { REPORT_REASONS } from "@/config/options";
import { reportReasonCode } from "./moderation";

describe("report reason codes", () => {
  it("gives every report reason a distinct code", () => {
    const codes = REPORT_REASONS.map(reportReasonCode);
    expect(codes.every((c) => /^[a-z_]+$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(REPORT_REASONS.length);
  });
});
