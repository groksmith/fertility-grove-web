/* The API names people in many shapes (an author on a post, the other side of a conversation, a
   match…). Each becomes the domain `Member` the shared components (`Person`, `Avatar`, `Name`) take,
   filling what the API doesn't send with neutral defaults. */

import type { Badge, Hue, Member } from "@/types/domain";
import { treeLevel } from "./enums";
import { labelsOf, listCodes, pronounsText } from "./options";

const HUES: readonly Hue[] = ["green", "coral", "yellow", "blue", "pink", "purple"];

/* -------------------------------------------------------------- Avatars */

/* `avatarCode` is a code from the `avatar` option list (`avatar_01`…), or `null` for none
   (api-handoff "Option lists and codes"). The preset index the screens use is the code's place in
   that list, so the twelve painted avatars line up with the catalogue's order. */

/** The code for preset `preset` (0-based), or `null` for no avatar. */
export function avatarCode(preset: number | undefined): string | null {
  if (preset === undefined || preset < 0) return null;
  return listCodes("avatar")[preset] ?? `avatar_${String(preset + 1).padStart(2, "0")}`;
}

/** The preset index for a code; `undefined` for none or one we can't place. A pre-catalogue
    `"<hue>:<preset>"` code still reads, colour included. */
export function decodeAvatar(code: string | null | undefined): { hue?: Hue; preset?: number } {
  if (!code) return {};
  const at = listCodes("avatar").indexOf(code);
  if (at >= 0) return { preset: at };
  const seeded = /^avatar_(\d+)$/.exec(code);
  if (seeded) return { preset: Number(seeded[1]) - 1 };
  const [hue, preset] = code.split(":");
  if (hue && (HUES as readonly string[]).includes(hue)) {
    const n = preset === undefined ? Number.NaN : Number(preset);
    return { hue: hue as Hue, preset: Number.isInteger(n) && n >= 0 ? n : undefined };
  }
  return {};
}

/* TODO(api): the API has no avatar background colour yet (Jira FG-56). Until it
   does, the member's own choice is kept on this device, and everyone else shows the PRD's default,
   Green. */
const HUE_KEY = "fg.avatarHue";

export function rememberHue(hue: Hue) {
  try {
    localStorage.setItem(HUE_KEY, hue);
  } catch {
    // Storage blocked: the colour lasts for this visit only.
  }
}

export function rememberedHue(): Hue | undefined {
  try {
    const h = localStorage.getItem(HUE_KEY);
    return h && (HUES as readonly string[]).includes(h) ? (h as Hue) : undefined;
  } catch {
    return undefined;
  }
}

/* ---------------------------------------------------------- Display name */

/** "Annie M." → real name shown; "@annie_grows" (or no name) → the handle. */
export function splitDisplayName(displayName: string | null | undefined, handle: string) {
  const name = (displayName ?? "").trim();
  if (!name || name.startsWith("@")) {
    return { showRealName: false, firstName: "", lastInitial: "", handle: handle || name.slice(1) };
  }
  const m = /^(.*\S)\s+(\S)\.$/.exec(name);
  return {
    showRealName: true,
    firstName: m?.[1] ?? name,
    lastInitial: m?.[2] ?? "",
    handle,
  };
}

/** Adds the Verified clinician badge when there are credentials (once). */
export function withClinician(badges: Badge[], credentials: string | null | undefined): Badge[] {
  return credentials && !badges.includes("clinician") ? [...badges, "clinician"] : badges;
}

/** A clinician's line under their name: credentials, then specialty. */
export const clinicianLine = (c: { credentials?: string | null; specialty?: string | null }) =>
  [c.credentials, c.specialty].filter(Boolean).join(" · ") || undefined;

export function badgesOf(...labels: (string | null | undefined | false)[]): Badge[] {
  const out: Badge[] = [];
  for (const label of labels) {
    const l = (label || "").toLowerCase();
    if (l === "founding mentor") out.push("founding-mentor");
    else if (l === "mentor") out.push("mentor");
    else if (l === "clinician") out.push("clinician");
    else if (l === "team") out.push("team");
    else if (l === "partner") out.push("partner");
  }
  return out;
}

export interface MemberRef {
  memberId?: string | null;
  handle?: string | null;
  displayName?: string | null;
  avatarCode?: string | null;
  treeLevel?: string | null;
  pronouns?: string | null;
  badge?: string | null;
  /** A verified clinician's credentials (`authorClinicianCredentials`): they carry the badge. */
  credentials?: string | null;
  isMe?: boolean;
}

/** Someone the API names, as a `Member`. A deleted member (`handle: null`) gets no profile link. */
/** The fields a reference really carries, to merge over a richer cached copy. */
export function memberPatch(ref: MemberRef): Partial<Member> & { id: string } {
  const m = memberFromRef(ref);
  return {
    id: m.id,
    ...(m.apiId ? { apiId: m.apiId } : {}),
    handle: m.handle,
    firstName: m.firstName,
    lastInitial: m.lastInitial,
    showRealName: m.showRealName,
    level: m.level,
    ...(ref.avatarCode !== undefined ? { avatarHue: m.avatarHue, avatar: m.avatar } : {}),
    ...(ref.pronouns !== undefined ? { pronouns: m.pronouns } : {}),
    ...(ref.badge !== undefined ? { badges: m.badges } : {}),
    unavailable: m.unavailable,
  };
}

export function memberFromRef(ref: MemberRef): Member {
  const handle = ref.handle ?? "";
  const name = splitDisplayName(
    ref.displayName ?? (handle ? `@${handle}` : "Deleted member"),
    handle,
  );
  const avatar = decodeAvatar(ref.avatarCode);
  return {
    id: ref.isMe ? "me" : handle || `gone:${ref.memberId ?? ref.displayName ?? ""}`,
    apiId: ref.memberId ?? undefined,
    handle: name.handle,
    firstName: name.showRealName ? name.firstName : ref.displayName || name.handle,
    lastInitial: name.lastInitial,
    showRealName: name.showRealName || !handle,
    pronouns: ref.pronouns || undefined,
    avatarHue: (ref.isMe ? rememberedHue() : undefined) ?? avatar.hue ?? "green",
    avatar: avatar.preset,
    sunlight: undefined,
    level: treeLevel(ref.treeLevel),
    badges: withClinician(badgesOf(ref.badge), ref.credentials),
    ...(ref.credentials ? { credentials: ref.credentials } : {}),
    community: "womens",
    shareJourney: false,
    diagnoses: [],
    stages: [],
    paths: [],
    followers: 0,
    messagePolicy: "following",
    suggestMe: true,
    follows: [],
    joinedDaysAgo: 0,
    unavailable: handle ? undefined : "deleting",
  };
}

/** Merge references into a member cache: new people are added whole, known ones refreshed. */
export function mergeMembers(cache: Member[], refs: MemberRef[]): Member[] {
  const byId = new Map(cache.map((m) => [m.id, m]));
  for (const ref of refs) {
    if (ref.isMe) continue;
    const patch = memberPatch(ref);
    const had = byId.get(patch.id);
    const merged = had ? { ...had, ...patch } : memberFromRef(ref);
    // Credentials on a post or comment say they're a verified clinician (PRD §9, §20).
    if (ref.credentials !== undefined) {
      merged.credentials = ref.credentials || undefined;
      merged.badges = withClinician(
        merged.badges.filter((b) => b !== "clinician"),
        ref.credentials,
      );
    }
    byId.set(patch.id, merged);
  }
  return [...byId.values()];
}

/* -------------------------------------------------------------- Profiles */

/** A member's profile as GET /members/{handle} and GET /profile/me/preview answer it (the same
    view model: the preview is what others see). */
export interface MemberProfileDto {
  handle: string | null;
  displayName: string | null;
  pronouns: string | null;
  avatarCode: string | null;
  aboutMe: string | null;
  myStory: string | null;
  journeyStages: string[];
  diagnoses: string[];
  paths: string[];
  followerCount: number;
  followingCount: number;
  isFollowing: boolean;
  treeLevel: string;
  isMe: boolean;
  canMessage: boolean;
  mentor: {
    badge: string | null;
    bio: string | null;
    helpsWith: string[];
    isTakingRequests: boolean;
    canRequest: boolean;
  } | null;
  showsPartnerBadge: boolean;
  /** Set only on the Fertility Grove Support account (PRD §6, the team badge). */
  teamBadge?: string | null;
  /** Set when they're a verified clinician (PRD §9). */
  clinician?: { badge: string | null; credentials: string | null; specialty: string | null } | null;
}

/** The profile as the screens' `Member`, over what the cache already knew of them (`had`). */
export function memberFromProfile(d: MemberProfileDto, had?: Member): Member {
  const base = memberFromRef({
    handle: d.handle ?? "",
    displayName: d.displayName,
    avatarCode: d.avatarCode,
    treeLevel: d.treeLevel,
    pronouns: pronounsText(d.pronouns),
  });
  const stages = labelsOf(d.journeyStages);
  const diagnoses = labelsOf(d.diagnoses);
  const paths = labelsOf(d.paths);
  return {
    ...(had ?? base),
    ...base,
    apiId: had?.apiId,
    aboutMe: d.aboutMe ?? undefined,
    myStory: d.myStory ?? undefined,
    stages,
    diagnoses,
    paths,
    shareJourney: stages.length + diagnoses.length + paths.length > 0,
    followers: d.followerCount,
    followingCount: d.followingCount,
    badges: [
      ...(d.teamBadge ? (["team"] as const) : []),
      ...(d.clinician ? (["clinician"] as const) : []),
      ...badgesOf(d.mentor?.badge),
      ...(d.showsPartnerBadge ? (["partner"] as const) : []),
    ],
    credentials: d.clinician ? clinicianLine(d.clinician) : undefined,
    canMessage: d.canMessage,
    canRequestMentor: d.mentor?.canRequest,
    mentor: d.mentor
      ? {
          bio: d.mentor.bio ?? "",
          helpsWith: labelsOf(d.mentor.helpsWith),
          // The API only says whether they take requests; full or paused reads as not.
          capacity: 1,
          activeMentees: d.mentor.isTakingRequests ? 0 : 1,
          waiting: 0,
          paused: !d.mentor.isTakingRequests,
          placesUnknown: true,
        }
      : undefined,
  };
}
