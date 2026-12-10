/* Moderation's shapes (PRD §19), shared by the features that show them: reports (social), removed
   posts and replies (posts) and the suspension screen (auth, settings). The swagger is the source;
   api-handoff has no written section for them yet (Jira FG-61). */

import type { ReportReason } from "@/types/domain";

/** What a report is about; the API's `ReportTargetKind`. */
export type ReportKind = "post" | "comment" | "profile" | "conversation";

export interface ReportBody {
  reasonCode: string;
  details: string | null;
  alsoBlock: boolean;
}

/** GET /moderation-actions/{actionId}: a moderator's decision about the member or their content. */
export interface ModeratorActionDto {
  actionId: string;
  action: string | null;
  guideline: string | null;
  note: string | null;
  contentKind: string | null;
  contentId: string | null;
  suspendedUntil: string | null;
  createdAt: string;
  appealDeadline: string;
  canAppeal: boolean;
  appeal: {
    status: "Open" | "DecisionStands" | "Reversed" | null;
    reason: string | null;
    createdAt: string;
    decidedAt: string | null;
    decisionNote: string | null;
  } | null;
}

/** GET /account/suspension. */
export interface SuspensionDto {
  isSuspended: boolean;
  suspendedUntil: string | null;
  isPermanent: boolean;
  guideline: string | null;
  note: string | null;
  actionId: string | null;
  isDeletionPending: boolean;
}

/** GET /community-guidelines (public). */
export interface GuidelinesDto {
  text: string | null;
  rules: { code: string; label: string }[] | null;
  version: string | null;
  mustAccept: boolean;
}

/* The report reasons as the community guidelines' codes (GET /community-guidelines), which is
   what the API checks a report against; "Other" breaks no single rule. To replace with the
   API's reportReason codes: Jira FG-61. */
const REASON_CODE: Record<ReportReason, string> = {
  "Self-harm or crisis concern": "safe_messaging",
  "Medical misinformation": "medical_information",
  "Harassment or bullying": "be_kind",
  "Hate or discrimination": "no_hate",
  "Sexual content": "no_sexual_content",
  "Pretending to be someone else": "be_yourself",
  "Spam or selling": "no_selling",
  "Sharing someone's private information": "privacy",
  "Pregnancy news outside Success stories": "pregnancy_news",
  "Off topic": "on_topic",
  Other: "other",
};
export const reportReasonCode = (reason: ReportReason) => REASON_CODE[reason];
