/* Help content (PRD §4): the Help answers and the community guidelines. Both are site content that
   visitors read signed out, so they are asked anonymously. */

import type { GuidelinesDto } from "@/lib/api/moderation";
import { httpClient } from "@/lib/http";

export interface HelpDto {
  crisisResources: string[] | null;
  answers:
    | { id: string; question: string | null; answer: string | null; sortOrder: number }[]
    | null;
}

const anon = { anonymous: true } as const;

export const helpApi = {
  help: () => httpClient.get<HelpDto>("/help", anon),
  guidelines: () => httpClient.get<GuidelinesDto>("/community-guidelines", anon),
  /** The same, signed in: `mustAccept` says whether this member still has to accept them. */
  myGuidelines: () => httpClient.get<GuidelinesDto>("/community-guidelines"),
  /** GET /crisis-resources: the admins' crisis list, in order, shown as plain text (PRD §19). */
  crisisResources: () => httpClient.get<{ resources: string[] | null }>("/crisis-resources", anon),
};
