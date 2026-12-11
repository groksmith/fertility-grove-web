import { loadSession } from "@/features/auth";
import { type ReportKind, reportReasonCode } from "@/lib/api/moderation";
import { refresh } from "@/lib/api/query-client";
import { fail, failure, ok, type Result } from "@/lib/api/result";
import { isApiId, sampleOnly } from "@/lib/api/samples";
import { demoResult, get, isDemo, type State, set } from "@/lib/mock-server";
import { notice } from "@/lib/notice";
import { MSG } from "@/lib/rules/validation";
import type { ReportReason } from "@/types/domain";
import { socialApi } from "./api";
import { demo } from "./demo";

/* ---------------------------------------------------------------- Social */

const memberOf = (id: string) => get().members.find((m) => m.id === id);
/** A prototype sample member (lib/api/samples.ts): nothing about them goes to the API. */
const isSample = (id: string) => !!memberOf(id)?.sample;
const handleOf = (id: string) => memberOf(id)?.handle || id;

/** Show a change now; put it back with a toast if the API refuses. */
async function optimistic(change: (s: State) => State, run: () => Promise<unknown>) {
  const before = get();
  set(change);
  try {
    await run();
    void refresh(["members"], ["matches"], ["posts", "following"]);
    return ok();
  } catch (error) {
    set((s) => ({
      ...s,
      following: before.following,
      followers: before.followers,
      blocked: before.blocked,
      notForMe: before.notForMe,
      members: before.members,
    }));
    const f = failure(error);
    if (!f.ok) notice(f.error);
    return f;
  }
}

export const socialService = {
  /** POST / DELETE /members/{handle}/follow. */
  toggleFollow(id: string): Promise<Result> {
    if (isDemo()) return Promise.resolve(demoResult(demo.toggleFollow(id)));
    if (isSample(id)) return Promise.resolve(sampleOnly("member"));
    const on = get().following.includes(id);
    return optimistic(
      (s) => ({
        ...s,
        following: on ? s.following.filter((x) => x !== id) : [...s.following, id],
        matchedPeers: s.matchedPeers?.filter((p) => p.id !== id),
        members: s.members.map((m) =>
          m.id === id ? { ...m, followers: Math.max(0, m.followers + (on ? -1 : 1)) } : m,
        ),
      }),
      () => (on ? socialApi.unfollow(handleOf(id)) : socialApi.follow(handleOf(id))),
    );
  },
  /** DELETE /profile/me/followers/{handle}. */
  removeFollower(id: string): Promise<Result> {
    if (isDemo()) return Promise.resolve(demoResult(demo.removeFollower(id)));
    return optimistic(
      (s) => ({ ...s, followers: s.followers.filter((x) => x !== id) }),
      () => socialApi.removeFollower(handleOf(id)),
    );
  },
  /** POST /members/{handle}/block: follows end both ways, mentoring ends, and so does a partner link. */
  block(id: string): Promise<Result> {
    if (isDemo()) return Promise.resolve(demoResult(demo.block(id)));
    if (isSample(id)) return Promise.resolve(sampleOnly("member"));
    return optimistic(
      (s) => ({
        ...s,
        blocked: Array.from(new Set([...s.blocked, id])),
        following: s.following.filter((x) => x !== id),
        followers: s.followers.filter((x) => x !== id),
        conversations: s.conversations.filter((c) => c.memberId !== id || c.kind === "support"),
        mentorRequests: s.mentorRequests.map((r) =>
          (r.mentorId === id || r.menteeId === id) &&
          (r.status === "accepted" || r.status === "waiting")
            ? { ...r, status: "ended", feedbackGiven: true }
            : r,
        ),
      }),
      async () => {
        await socialApi.block(handleOf(id));
        await loadSession();
        // The block ended any mentoring between them (PRD §12 criterion 14).
        void refresh(["mentorships"], ["conversations"]);
      },
    );
  },
  /** DELETE /profile/me/blocked/{memberId}. */
  unblock(id: string): Promise<Result> {
    if (isDemo()) return Promise.resolve(demoResult(demo.unblock(id)));
    const apiId = memberOf(id)?.apiId;
    return optimistic(
      (s) => ({ ...s, blocked: s.blocked.filter((x) => x !== id) }),
      () => (apiId ? socialApi.unblock(apiId) : Promise.reject(new Error("unknown member"))),
    );
  },
  /** POST /matches/Peer/{memberId}/not-for-me. */
  notForMe(id: string): Promise<Result> {
    if (isDemo()) return Promise.resolve(demoResult(demo.notForMe(id)));
    const apiId = memberOf(id)?.apiId;
    return optimistic(
      (s) => ({
        ...s,
        notForMe: [...s.notForMe, id],
        matchedPeers: s.matchedPeers?.filter((p) => p.id !== id),
        matchedMentors: s.matchedMentors?.filter((p) => p.id !== id),
      }),
      () => (apiId ? socialApi.notForMe("Peer", apiId) : Promise.resolve()),
    );
  },
  /** POST /{posts|comments|members|conversations}/{id}/reports. Anonymous to the person reported;
      "Also block" rides in the report, so the API blocks too. The API keeps the 20-an-hour limit. */
  async report(
    kind: ReportKind,
    target: string,
    reason: ReportReason | "",
    details: string,
    alsoBlock?: string,
  ): Promise<Result> {
    if (isDemo()) return demoResult(demo.report(target, reason, details, alsoBlock));
    if (!reason) return fail("Choose a reason.");
    if (reason === "Other" && !details.trim()) return fail(MSG.reportDetails);
    const thanks =
      reason === "Self-harm or crisis concern" ? MSG.reportCrisisThanks : MSG.reportThanks;
    if (kind === "profile" ? isSample(target) : !isApiId(target)) {
      // The Fertility Grove Support conversation has no report endpoint: it is our own team.
      if (kind === "conversation") return ok({ note: thanks });
      return sampleOnly(kind === "profile" ? "member" : "post");
    }
    try {
      const sent = await socialApi.report(kind, kind === "profile" ? handleOf(target) : target, {
        reasonCode: reportReasonCode(reason),
        details: details.trim() || null,
        alsoBlock: !!alsoBlock,
      });
      if (alsoBlock) {
        set((s) => ({
          ...s,
          blocked: Array.from(new Set([...s.blocked, alsoBlock])),
          following: s.following.filter((x) => x !== alsoBlock),
          followers: s.followers.filter((x) => x !== alsoBlock),
        }));
        await loadSession();
        void refresh(["members"], ["matches"], ["posts", "following"], ["conversations"]);
      }
      return ok({ note: sent?.message || thanks });
    } catch (error) {
      return failure(error);
    }
  },
};
