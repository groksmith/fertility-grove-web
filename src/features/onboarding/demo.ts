/* The offline demo (the /demo personas): this feature's prototype behaviour on the local store,
   restored from before the backend was connected. The service routes here while `isDemo()`; a real
   session never does. */

import { get, type Me, notify, type Result, set } from "@/lib/mock-server";
import { MSG, TAKEN_HANDLES } from "@/lib/rules/validation";

/* ------------------------------------------------------------- Onboarding */

export const demo = {
  save(step: number, patch: Partial<Me>, skipped?: string[]): Result | undefined {
    // The demo's members hold these handles; a real member hears it from the API.
    if (patch.handle && TAKEN_HANDLES.has(patch.handle))
      return { ok: false, error: MSG.handleTaken, errs: { handle: MSG.handleTaken } };
    set((s) => ({
      ...s,
      me: {
        ...s.me,
        ...patch,
        skipped: Array.from(
          new Set([
            ...s.me.skipped.filter((k) => !Object.keys(patch).includes(k)),
            ...(skipped ?? []),
          ]),
        ),
      },
      step: Math.max(s.step, step + 1),
    }));
    return undefined;
  },

  complete() {
    set((s) =>
      notify(
        { ...s, step: 9, me: { ...s.me, level: "Seed", joinedDaysAgo: 0 }, pendingLevelUp: "Seed" },
        {
          kind: "level",
          text: "You planted your Seed. Your tree grows as you help others.",
          href: "/dashboard",
        },
      ),
    );
  },
  /** POST /api/v1/onboarding/complete. Safe to call twice. TODO(api): exists. */
  completeOnboarding() {
    if (get().step < 9) demo.complete();
  },
};
