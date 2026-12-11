/* The bell: GET /notifications (the list) and /notifications/unread-count (polled badge). */

import { upsert } from "@/lib/api/cache";
import { minutesSince, treeLevel } from "@/lib/api/enums";
import { memberFromRef } from "@/lib/api/members";
import { PAGE_SIZE, type Paged, useCachedPages, useCachedQuery } from "@/lib/api/query";
import { httpClient } from "@/lib/http";
import type { Notification, NotificationKind } from "@/types/domain";

export interface NotificationDto {
  id: string;
  kind: string;
  actorDisplayName: string | null;
  actorHandle: string | null;
  level: string | null;
  postId: string | null;
  postTitle: string | null;
  commentId: string | null;
  conversationId: string | null;
  /** The moderator's decision a ModeratorAction or AppealDecided row is about. */
  moderatorActionId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const notificationKeys = {
  all: ["notifications"] as const,
  list: ["notifications", "list"] as const,
  count: ["notifications", "count"] as const,
};

/** What each kind says and where a tap goes (api-handoff, NotificationKind). */
export function toNotification(n: NotificationDto): Notification {
  const actor = n.actorDisplayName ?? "Someone";
  const title = n.postTitle ?? "your post";
  const post = n.postId ? `/posts/${n.postId}${n.commentId ? `#c-${n.commentId}` : ""}` : "/feed";
  const conv = n.conversationId ? `/messages/${n.conversationId}` : "/messages";
  const profile = n.actorHandle ? `/u/${n.actorHandle}` : "/dashboard";
  // The decision page (`moderatorActionId`), which every decision email links to too. Without
  // the id, the Dashboard tab that lists the reply or post the decision is about.
  const moderated = n.moderatorActionId
    ? `/moderation-actions/${n.moderatorActionId}`
    : n.commentId
      ? "/dashboard?tab=replies"
      : n.postId
        ? "/dashboard?tab=posts"
        : "/dashboard";
  const rows: Record<string, [NotificationKind, string, string]> = {
    Reply: ["reply", `${actor} replied in ${title}`, post],
    NewFollower: ["follow", `${actor} started following you`, profile],
    FollowedMemberPosted: ["follow", `${actor} posted ${title}`, post],
    TreeLevelReached: ["level", `Your tree grew to ${treeLevel(n.level)}`, "/dashboard#sunlight"],
    MentoringAvailable: ["mentor", "You can now become a mentor", "/mentors/setup"],
    NewMessage: ["message", `New message from ${actor}`, conv],
    MessageRequest: ["message-request", `${actor} sent you a message request`, conv],
    MentorRequestReceived: ["mentor", `${actor} asked you to be their mentor`, "/mentors"],
    MentorRequestAccepted: [
      "mentor",
      `${actor} accepted your mentor request`,
      n.conversationId ? conv : "/mentors",
    ],
    MentorRequestDeclined: ["mentor", "Your mentor request wasn't accepted", "/mentors"],
    MentorRequestExpired: ["mentor", "Your mentor request expired", "/mentors"],
    MentoringEnded: [
      "mentor",
      n.actorDisplayName
        ? `Your mentoring connection with ${actor} ended`
        : "A mentoring connection ended",
      "/mentors",
    ],
    FoundingMentorBadgeGiven: ["mentor", "You were given the Founding mentor badge", "/dashboard"],
    NewMatches: ["match", "New matches this week", "/feed#people"],
    PartnerLinked: ["partner", `You're now linked with ${actor}`, "/family"],
    PartnerUnlinked: ["partner", `${actor} unlinked your accounts`, "/settings#partner"],
    PartnerInviteExpired: ["partner", "Your partner invite expired", "/family"],
    PartnerInviteNotPossible: [
      "partner",
      "Your invite couldn't be accepted because this person is already linked to a partner.",
      "/family",
    ],
    PartnerBlockedYou: [
      "partner",
      "Your partner blocked you. Your accounts are no longer linked.",
      "/settings#partner",
    ],
    PartnerLeft: ["partner", "Your partner has left Fertility Grove", "/settings#partner"],
    // PRD §15's table names these two but gives no wording: placeholders until the PO words them
    // (docs/po-questions.md Q2). The partner shows by first name, as in the other partner rows.
    FamilyItemShared: [
      "family",
      `${actor} shared something with you in your family space`,
      "/family",
    ],
    CreditsLow: ["credits", "Your Grove Guide credits are running low", "/credits"],
    // PRD §15a's moderation email subjects. The row opens the decision, with its appeal.
    ModeratorAction: ["safety", "About your activity on Fertility Grove", moderated],
    AppealDecided: ["safety", "We reviewed your appeal", moderated],
  };
  const [kind, text, href] =
    rows[n.kind] ?? (["match", "Something new in the grove", "/feed"] as const);
  return {
    id: n.id,
    kind,
    text,
    href,
    minutesAgo: minutesSince(n.createdAt),
    read: n.isRead,
    actorId: n.actorHandle ?? undefined,
    source: n.kind,
  };
}

/** GET /notifications, newest first, page by page. Loading it marks nothing read. */
export function useNotifications() {
  return useCachedPages({
    queryKey: notificationKeys.list,
    fetchPage: (page) =>
      httpClient.get<{ notifications: NotificationDto[]; unreadCount: number } & Paged>(
        "/notifications",
        { query: { page, pageSize: PAGE_SIZE } },
      ),
    apply: (s, d, page) => {
      const fresh = d.notifications.map(toNotification);
      // The row shows who acted. The API sends no avatar (not in the PRD, no backend ask): someone
      // not cached yet gets the default avatar from their handle and name (never overwriting one).
      const known = new Set(s.members.map((m) => m.id));
      const actors = d.notifications
        .filter((n) => n.actorHandle && !known.has(n.actorHandle))
        .map((n) => memberFromRef({ handle: n.actorHandle, displayName: n.actorDisplayName }));
      return {
        ...s,
        members: [
          ...s.members,
          ...actors.filter((m, i) => actors.findIndex((x) => x.id === m.id) === i),
        ],
        // Page 1 starts the list again; later pages add older ones.
        notifications: page === 1 ? fresh : upsert(s.notifications, fresh),
        unreadNotificationCount: d.unreadCount,
      };
    },
  });
}

/** GET /notifications/unread-count, polled for the bell. */
export function useUnreadCount(refetchInterval = 60_000) {
  return useCachedQuery({
    queryKey: notificationKeys.count,
    queryFn: () => httpClient.get<{ unreadCount: number }>("/notifications/unread-count"),
    apply: (s, d) => ({ ...s, unreadNotificationCount: d.unreadCount }),
    refetchInterval,
  });
}
