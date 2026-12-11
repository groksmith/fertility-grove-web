"use client";

/* The crisis card with the admins' crisis list from the API (PRD §19: crisis resources are
   managed by admins). Every screen that shows crisis resources uses this one. */

import { CrisisCard } from "@/components/shared";
import { useCrisisResources } from "@/features/support";

export function Crisis(props: { intro?: string; tone?: "card" | "inline" }) {
  return <CrisisCard {...props} resources={useCrisisResources()} />;
}
