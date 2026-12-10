import { describe, expect, it } from "vitest";
import { CREDITS } from "@/config/options";
import { signedOut } from "@/lib/mock-server";
import { purchaseStatus } from "./hooks";
import { creditSettings, creditsLow } from "./selectors";

describe("credit settings", () => {
  it("use the prototype's sample values until GET /credits answers", () => {
    const c = creditSettings(signedOut());
    expect(c.packs.map((p) => p.id)).toEqual(CREDITS.packs.map((p) => p.id));
    expect(c.questionCost).toBe(CREDITS.questionCost);
    expect(c.appointmentListCost).toBe(CREDITS.appointmentListCost);
    expect(c.freePerMonth).toBe(CREDITS.freePerMonth);
  });

  it("prefer what the API sends, and read its refill date as a local day", () => {
    const s = signedOut();
    const c = creditSettings({
      ...s,
      credits: {
        ...s.credits,
        nextRefillOn: "2027-01-01",
        freePerMonth: 30,
        questionCost: 2,
        appointmentListCost: 4,
        packs: [{ id: "p1", name: "Seedling", credits: 10, price: 2.99 }],
      },
    });
    expect(c.packs).toEqual([{ id: "p1", name: "Seedling", credits: 10, price: 2.99 }]);
    expect([c.freePerMonth, c.questionCost, c.appointmentListCost]).toEqual([30, 2, 4]);
    expect([c.refill.getFullYear(), c.refill.getMonth(), c.refill.getDate()]).toEqual([2027, 0, 1]);
  });
});

describe("low credits", () => {
  const withCredits = (credits: Partial<ReturnType<typeof signedOut>["credits"]>, demo = false) => {
    const s = signedOut();
    return { ...s, demo, credits: { ...s.credits, ...credits } };
  };

  it("follows the API's flag", () => {
    expect(creditsLow(withCredits({ free: 2, purchased: 0, isLow: true }))).toBe(true);
    expect(creditsLow(withCredits({ free: 2, purchased: 0, isLow: false }))).toBe(false);
  });

  it("uses the prototype's warning level in the demo", () => {
    expect(creditsLow(withCredits({ free: CREDITS.lowWarning, purchased: 0 }, true))).toBe(true);
    expect(creditsLow(withCredits({ free: CREDITS.lowWarning + 1, purchased: 0 }, true))).toBe(
      false,
    );
  });

  it("gives way to the out-of-credits notice at zero", () => {
    expect(creditsLow(withCredits({ free: 0, purchased: 0, isLow: true }))).toBe(false);
  });
});

describe("purchase status", () => {
  it("maps the API's words, and anything unsettled to pending", () => {
    expect(purchaseStatus("Paid")).toBe("paid");
    expect(purchaseStatus("Failed")).toBe("failed");
    expect(purchaseStatus("Expired")).toBe("failed");
    expect(purchaseStatus("Pending")).toBe("pending");
    expect(purchaseStatus(null)).toBe("pending");
  });
});
