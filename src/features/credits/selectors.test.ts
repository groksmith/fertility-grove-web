import { describe, expect, it } from "vitest";
import { CREDITS } from "@/config/options";
import { signedOut } from "@/lib/mock-server";
import { purchaseStatus } from "./hooks";
import { creditSettings } from "./selectors";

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

describe("purchase status", () => {
  it("maps the API's words, and anything unsettled to pending", () => {
    expect(purchaseStatus("Paid")).toBe("paid");
    expect(purchaseStatus("Failed")).toBe("failed");
    expect(purchaseStatus("Expired")).toBe("failed");
    expect(purchaseStatus("Pending")).toBe("pending");
    expect(purchaseStatus(null)).toBe("pending");
  });
});
