/* The member's own Dashboard reads: tab counts (GET /profile/me/dashboard) and "How others see me"
   (GET /profile/me/preview), which applies the same visibility rules other members get. */

import { useQuery } from "@tanstack/react-query";
import { type MySunlight, meAsMember, sunlightHistory } from "@/features/auth";
import { type MemberProfileDto, memberFromProfile } from "@/lib/api/members";
import { PAGE_SIZE, type Paged, useCachedPages } from "@/lib/api/query";
import { httpClient } from "@/lib/http";
import { useStore } from "@/lib/mock-server";
import type { Member } from "@/types/domain";

export interface DashboardCounts {
  posts: number;
  replies: number;
  groups: number;
  saved: number;
}

export interface DashboardView {
  counts: DashboardCounts;
  recentActivity: {
    kind: "Post" | "Reply";
    postId: string;
    commentId: string | null;
    groupId: string | null;
    groupName: string | null;
    isSuccessStory: boolean;
    postTitle: string | null;
    score: number;
    replyCount: number;
    replyText: string | null;
    status: "Published" | "HiddenForReview" | "Removed";
    createdAt: string;
  }[];
  mentoring: {
    mentorshipId: string;
    iAmMentor: boolean;
    roleText: string | null;
    otherMemberHandle: string | null;
    otherMemberDisplayName: string | null;
    otherMemberAvatarCode: string | null;
    otherMemberTreeLevel: string;
    status: string;
    statusText: string | null;
  }[];
}

/** GET /profile/me/dashboard: tab counts, Recent activity (4) and the Mentoring card (up to 4),
    ordered and filtered by the server as PRD §6 sets out. */
export function useDashboard() {
  const ready = useStore((s) => s.session === "ready");
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => httpClient.get<DashboardView>("/profile/me/dashboard"),
    enabled: ready,
  });
}

/** The tab counts ("Posts N", "Replies N"…) from the dashboard read. */
export function useDashboardCounts() {
  const q = useDashboard();
  return { ...q, data: q.data?.counts };
}

/** GET /profile/me/preview: my profile exactly as another member sees it, as a `Member`. */
export function useProfilePreview(enabled: boolean, me: Member) {
  const ready = useStore((s) => s.session === "ready");
  return useQuery({
    queryKey: ["profile", "preview"],
    queryFn: async (): Promise<Member> => {
      // The same view model as GET /members/{handle}, with the rules others get applied.
      const d = await httpClient.get<MemberProfileDto>("/profile/me/preview");
      return { ...memberFromProfile(d, me), id: "me", sunlight: me.sunlight };
    },
    enabled: ready && enabled,
  });
}

/** Whether the signed-in member is a verified clinician (PRD §9): only they may mark a post,
    comment or story "Clinician input". GET /profile/me/preview is the one place the API says so;
    the demo member isn't one. */
export function useIsClinician(): boolean {
  const s = useStore();
  const preview = useProfilePreview(!s.demo, meAsMember(s));
  return !s.demo && !!preview.data?.badges.includes("clinician");
}

/** GET /profile/me/sunlight, page by page: the Dashboard's Sunlight history (newest first). */
export function useSunlightHistory() {
  return useCachedPages({
    queryKey: ["profile", "sunlight"],
    fetchPage: (page) =>
      httpClient.get<MySunlight & Paged>("/profile/me/sunlight", {
        query: { page, pageSize: PAGE_SIZE },
      }),
    apply: (s, d, page) => {
      const events = sunlightHistory(d);
      return {
        ...s,
        me: {
          ...s.me,
          sunlight: d.sunlight,
          history: page === 1 ? events : [...s.me.history, ...events],
        },
      };
    },
  });
}
