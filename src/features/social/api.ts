/* Follows, blocks, member search and profiles (PRD §6, §10), and people matches (§11). */

import type { MemberProfileDto } from "@/lib/api/members";
import type { ReportBody, ReportKind } from "@/lib/api/moderation";
import { httpClient } from "@/lib/http";

export type { MemberProfileDto };

export interface MemberItemDto {
  memberId: string;
  handle: string | null;
  displayName: string | null;
  avatarCode: string | null;
  treeLevel: string;
}

export interface PeerMatchDto extends MemberItemDto {
  isFollowing: boolean;
  reason: string | null;
}

const at = (handle: string) => `/members/${encodeURIComponent(handle)}`;

export const socialApi = {
  member: (handle: string) => httpClient.get<MemberProfileDto>(at(handle)),
  search: (q: string) => httpClient.get<{ members: MemberItemDto[] }>("/members", { query: { q } }),
  follow: (handle: string) => httpClient.post(`${at(handle)}/follow`),
  unfollow: (handle: string) => httpClient.delete(`${at(handle)}/follow`),
  removeFollower: (handle: string) =>
    httpClient.delete(`/profile/me/followers/${encodeURIComponent(handle)}`),
  block: (handle: string) => httpClient.post(`${at(handle)}/block`),
  unblock: (memberId: string) => httpClient.delete(`/profile/me/blocked/${memberId}`),
  peers: () => httpClient.get<{ peers: PeerMatchDto[] }>("/matches/peers"),
  notForMe: (kind: "Peer" | "Mentor", memberId: string) =>
    httpClient.post(`/matches/${kind}/${memberId}/not-for-me`),
  /** POST /{posts|comments|members|conversations}/{id}/reports → 201 { message }. */
  report: (kind: ReportKind, target: string, body: ReportBody) =>
    httpClient.post<{ message: string | null }>(`${REPORT_PATH[kind](target)}/reports`, body),
};

const REPORT_PATH: Record<ReportKind, (target: string) => string> = {
  post: (id) => `/posts/${id}`,
  comment: (id) => `/comments/${id}`,
  profile: (handle) => at(handle),
  conversation: (id) => `/conversations/${id}`,
};
