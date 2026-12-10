"use client";

/* A signed-in member who hasn't finished onboarding goes back to the next unfinished screen
   (PRD §5), on the open pages too: the landing page and what guests can read (community posts,
   the library). Account pages a mid-onboarding member may need (help, terms, privacy, links from
   emails, invites, the suspension and moderation screens) are left alone. Renders nothing. */

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useHydrated, useStore } from "@/lib/mock-server";

/** The open pages that send a mid-onboarding member back to onboarding. */
const GATED = ["/community", "/library", "/p/"];

export const onboardingGated = (path: string) =>
  path === "/" || GATED.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`));

export function OnboardingGate() {
  const hydrated = useHydrated();
  const router = useRouter();
  const path = usePathname();
  const signedIn = useStore((s) => s.signedIn);
  const session = useStore((s) => s.session);
  const step = useStore((s) => s.step);
  const blocked = useStore((s) => !!s.suspension || !!s.deletion || !!s.terms?.mustAccept);
  const target =
    hydrated && session !== "loading" && signedIn && !blocked && step < 9 && onboardingGated(path)
      ? `/onboarding/${step}`
      : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  return null;
}
