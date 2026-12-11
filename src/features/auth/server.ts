/* Server-safe reads for server pages (no client hooks): GET /auth/sign-up-status for the landing
   page's "invite-only" line. A failed read keeps the beta's invite-only wording, the safe default. */

import { env } from "@/config/env";

/** Whether new members need an invite right now (PRD §24 beta). */
export async function isInviteOnly(): Promise<boolean> {
  try {
    const r = await fetch(`${env.apiUrl}/api/v1/auth/sign-up-status`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!r.ok) return true;
    const s = (await r.json()) as { isInviteOnly?: boolean };
    return s.isInviteOnly !== false;
  } catch {
    return true;
  }
}
