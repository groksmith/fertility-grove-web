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

/** A decision page's heading and first line, in the words of the backend's emails for the same
    decision (EmailTemplates.cs, TellMemberOfModeratorActionHandler), so the page and the email
    match. `until` is the suspension's end, already formatted. */
export function decisionText(
  d: Pick<ModeratorActionDto, "action" | "contentKind">,
  until?: string,
): { title: string; what: string } {
  const comment = d.contentKind === "Comment";
  const thing = comment ? "comments" : "posts";
  const activity = "About your activity on Fertility Grove";
  switch (d.action) {
    case "Suspend":
      return until
        ? {
            title: `Your account is paused until ${until}`,
            what: `Our team has paused your Fertility Grove account until ${until}.`,
          }
        : {
            title: "Your account is paused",
            what: "Our team has paused your Fertility Grove account permanently.",
          };
    case "RemoveMentorBadge":
      return {
        title: "Your mentor badge was removed",
        what: "Our team has removed your mentor badge, so you can no longer mentor on Fertility Grove. Your mentoring connections and waiting requests have ended.",
      };
    case "Remove":
      return {
        title: activity,
        what: `Our team removed one of your ${thing} because it didn't follow our community guidelines.`,
      };
    case "HideWhileReviewing":
      return {
        title: activity,
        what: `Our team has hidden one of your ${thing} while we review it.`,
      };
    case "MoveToSuccessStories":
      return {
        title: activity,
        what: "Our team moved one of your posts to Success stories, where news like this belongs.",
      };
    case "Dismiss":
      return { title: activity, what: "Our team reviewed a report and took no action." };
    case "ReachOut":
      return {
        title: activity,
        what: "Our team sent you a private message from the Support account.",
      };
    default:
      return {
        title: activity,
        what: "Our team is sending you a warning about something you wrote on Fertility Grove.",
      };
  }
}

/** Where an appeal stands, in the appeal-decision email's words (PRD §15a, §19). */
export function appealOutcome(status: "Open" | "DecisionStands" | "Reversed" | null | undefined) {
  if (status === "Reversed") return "We looked again and reversed our decision.";
  if (status === "DecisionStands") return "We looked again, and our decision stands.";
  return "We have your appeal. A person on our team will review it, and we'll tell you the decision here and by email.";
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
