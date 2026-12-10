/* Derived views the screens read: pure functions of the store's state. */

import { CREDITS } from "@/config/options";
import type { State } from "@/lib/mock-server";
import { nextRefill, total } from "@/lib/rules/credits";
import type { CreditPack } from "@/types/domain";

export const creditTotal = (s: State) => total(s.credits);

/** The Guide's low-balance warning (PRD §18): what GET /credits says (`isLow`, at the admins'
    warning level); in the demo, the prototype's sample level. None at 0: the out-of-credits notice
    takes over. */
export function creditsLow(s: State): boolean {
  const left = creditTotal(s);
  if (left <= 0) return false;
  return s.credits.isLow ?? (s.demo === true && left <= CREDITS.lowWarning);
}

/** A YYYY-MM-DD date as a local day (not UTC midnight, which is the day before in the US). */
function localDay(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** What credits cost and come in, and the next refill: GET /credits once it has answered, the
    prototype's sample values (`CREDITS`) in the demo and before then. */
export function creditSettings(s: State): {
  packs: CreditPack[];
  freePerMonth: number;
  questionCost: number;
  appointmentListCost: number;
  refill: Date;
} {
  const c = s.credits;
  return {
    packs: c.packs?.length ? c.packs : CREDITS.packs.map((p) => ({ ...p })),
    freePerMonth: c.freePerMonth ?? CREDITS.freePerMonth,
    questionCost: c.questionCost ?? CREDITS.questionCost,
    appointmentListCost: c.appointmentListCost ?? CREDITS.appointmentListCost,
    refill: (c.nextRefillOn && localDay(c.nextRefillOn)) || nextRefill(s.me.signupDay),
  };
}
