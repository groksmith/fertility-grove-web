/* AI credits (PRD §18). Buying hands off to Stripe's hosted checkout: the API opens a checkout and
   answers with its page; back from Stripe, `confirm` says whether the payment went through. The
   offline demo keeps the prototype's own checkout (`demo.ts`). */

import { refresh } from "@/lib/api/query-client";
import { failure, ok, type Result } from "@/lib/api/result";
import { SERVER_FAULT_MESSAGE } from "@/lib/http";
import { confirmed, demoResult, isDemo } from "@/lib/mock-server";
import type { Purchase } from "@/types/domain";
import { creditsApi } from "./api";
import { demo } from "./demo";
import { creditKeys, purchaseStatus } from "./hooks";

/** The purchase on its way through Stripe, kept for the page Stripe returns to. */
const PENDING_KEY = "fg-checkout";

export const pendingPurchase = {
  get: (): string | null =>
    typeof window === "undefined" ? null : window.sessionStorage.getItem(PENDING_KEY),
  set: (id: string) => window.sessionStorage.setItem(PENDING_KEY, id),
  clear: () => window.sessionStorage.removeItem(PENDING_KEY),
};

export type Confirmation =
  | { ok: true; status: Purchase["status"]; credits: number; balance: number; message?: string }
  | { ok: false; error: string };

export const creditService = {
  /** The demo's stand-in checkout, with the tester choosing the outcome. */
  buyDemo(packId: string, outcome: "paid" | "failed"): Result {
    return demoResult(demo.buy(packId, outcome));
  },

  /** POST /credits/checkout, then on to Stripe's page. Resolves only if it couldn't go. */
  async checkout(packId: string): Promise<Result> {
    if (isDemo()) return demoResult(demo.buy(packId, "paid"));
    const gate = confirmed();
    if (gate) return gate;
    try {
      const r = await creditsApi.checkout(packId);
      if (!r.checkoutUrl) return { ok: false, error: SERVER_FAULT_MESSAGE };
      pendingPurchase.set(r.purchaseId);
      window.location.assign(r.checkoutUrl);
      return ok();
    } catch (error) {
      return failure(error);
    }
  },

  /** POST /credits/purchases/{id}/confirm: back from Stripe, did the payment go through? */
  async confirm(purchaseId: string): Promise<Confirmation> {
    try {
      const r = await creditsApi.confirm(purchaseId);
      const status = purchaseStatus(r.status);
      if (status !== "pending") {
        pendingPurchase.clear();
        void refresh(creditKeys.all);
      }
      return {
        ok: true,
        status,
        credits: r.credits,
        balance: r.balance,
        message: r.message ?? undefined,
      };
    } catch (error) {
      const f = failure(error);
      return { ok: false, error: f.ok ? SERVER_FAULT_MESSAGE : f.error };
    }
  },
};
