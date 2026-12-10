import { describe, expect, it } from "vitest";
import { onboardingGated } from "./OnboardingGate";

describe("onboardingGated", () => {
  it("covers the landing and what guests can read", () => {
    for (const p of ["/", "/community", "/community/g-1", "/library", "/library/ivf", "/p/abc"])
      expect(onboardingGated(p), p).toBe(true);
  });

  it("leaves the account, legal and email-link pages alone", () => {
    for (const p of [
      "/help",
      "/terms",
      "/privacy",
      "/accept-terms",
      "/suspended",
      "/restore",
      "/confirm-email",
      "/email-preferences/unsubscribe",
      "/partner-invite/t",
      "/invite/c",
      "/reset-password",
      "/moderation-actions/1",
      "/login",
      "/signup",
      "/communityx",
    ])
      expect(onboardingGated(p), p).toBe(false);
  });
});
