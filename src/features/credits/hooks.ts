/* Queries that fill the store's `credits` slice, which the screens and selectors read. */

import { daysSince } from "@/lib/api/enums";
import { useCachedQuery } from "@/lib/api/query";
import type { Purchase } from "@/types/domain";
import { creditsApi, type PurchaseDto } from "./api";

export const creditKeys = {
  all: ["credits"] as const,
  purchases: ["credits", "purchases"] as const,
};

/** The API's purchase status in the screens' words; anything not settled yet is pending. */
export function purchaseStatus(status: string | null | undefined): Purchase["status"] {
  const v = (status ?? "").toLowerCase();
  if (v === "paid" || v === "succeeded" || v === "completed") return "paid";
  if (v === "failed" || v === "expired" || v === "cancelled" || v === "canceled") return "failed";
  return "pending";
}

const toPurchase = (p: PurchaseDto): Purchase => ({
  id: p.id,
  packId: "",
  packName: p.packName ?? undefined,
  credits: p.credits,
  price: p.amount,
  status: purchaseStatus(p.status),
  daysAgo: daysSince(p.paidAt),
  receiptNumber: p.receiptNumber ?? undefined,
  tax: p.tax ?? undefined,
});

/** GET /credits: balance, next refill, costs and packs (all set by admins). */
export function useCredits() {
  return useCachedQuery({
    queryKey: creditKeys.all,
    queryFn: creditsApi.mine,
    apply: (s, d) => ({
      ...s,
      credits: {
        ...s.credits,
        free: d.freeCredits,
        purchased: d.purchasedCredits,
        nextRefillOn: d.nextRefillOn,
        freePerMonth: d.freeCreditsPerMonth,
        questionCost: d.questionCost,
        appointmentListCost: d.appointmentListCost,
        isLow: d.isLow,
        packs: (d.packs ?? []).map((p) => ({
          id: p.id,
          name: p.name ?? "",
          credits: p.credits,
          price: p.price,
        })),
      },
    }),
  });
}

/** GET /credits/purchases: the member's purchase history, newest first. */
export function usePurchases() {
  return useCachedQuery({
    queryKey: creditKeys.purchases,
    queryFn: creditsApi.purchases,
    apply: (s, d) => ({ ...s, credits: { ...s.credits, purchases: d.map(toPurchase) } }),
  });
}
