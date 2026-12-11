/* Domain types for the PRD v2.0 prototype. Names follow the PRD's own words
   (Sunlight, tree level, success story, family space) so screens and data read
   the same way the spec does. */

export type TreeLevel = "Seed" | "Bush" | "Tree" | "Blossom Tree" | "Orange Tree";

export type CommunityId = "womens" | "partners";

export type Hue = "green" | "coral" | "yellow" | "blue" | "pink" | "purple";

export type AccountStatus = "unconfirmed" | "active" | "suspended" | "deletion-pending";

export type MessagePolicy = "anyone" | "following" | "no-one";

export type Badge = "mentor" | "founding-mentor" | "clinician" | "team" | "partner";

/** Someone other than the signed-in member. */
export interface Member {
  /** Prototype sample shown while the API has none (lib/api/samples.ts); read-only. */
  sample?: true;
  /** The handle (the API names members by handle); "me" for the signed-in member. */
  id: string;
  /** The API's member id, where one was sent (unblock takes it). */
  apiId?: string;
  handle: string;
  firstName: string;
  lastInitial: string;
  showRealName: boolean;
  pronouns?: string;
  avatarHue: Hue;
  /** A grove avatar (index into AVATARS); unset shows one chosen from the id. */
  avatar?: number;
  /** Undefined when the API doesn't say (other members' profiles and lists don't, yet). */
  sunlight?: number;
  level: TreeLevel;
  badges: Badge[];
  community: CommunityId;
  aboutMe?: string;
  myStory?: string;
  /** Only shown when the member opted in. */
  shareJourney: boolean;
  diagnoses: string[];
  stages: string[];
  paths: string[];
  followers: number;
  /** How many members they follow (GET /members/{handle} `followingCount`), when known. */
  followingCount?: number;
  messagePolicy: MessagePolicy;
  suggestMe: boolean;
  /** Only for clinicians. */
  credentials?: string;
  mentor?: MentorProfile;
  /** Members this member follows, used to decide DM vs message request. */
  follows: string[];
  joinedDaysAgo: number;
  unavailable?: "suspended" | "deleting";
  /** Members this member blocked. Only "me" matters in the prototype. */
  blocks?: string[];
  /** The API's answer to "may I message them?" (GET /members/{handle}). */
  canMessage?: boolean;
  /** The API's answer to "may I ask them to mentor me?". */
  canRequestMentor?: boolean;
}

export interface MentorProfile {
  bio: string;
  helpsWith: string[];
  capacity: number;
  activeMentees: number;
  waiting: number;
  paused: boolean;
  /** True when the API only says whether they take requests, not how many places are left. */
  placesUnknown?: boolean;
}

export type GroupType = "Diagnosis" | "Stage" | "Topic";

export interface Group {
  /** Prototype sample shown while the API has none (lib/api/samples.ts); read-only. */
  sample?: true;
  id: string;
  name: string;
  description: string;
  whoFor: string;
  type: GroupType;
  tags: string[];
  readAccess: "any" | "members-only";
  rules?: string;
  status: "active" | "archived" | "draft";
  /** PRD §8: guests may browse this group and its posts shown to visitors.
      Never true while readAccess is "members-only". */
  visibleToGuests: boolean;
  community: CommunityId | "both";
  members: number;
  /** Undefined when the answer didn't say (the groups list has no count). */
  postsThisWeek?: number;
  /** Up to 5 recent posters' avatars, decoration only (GET /groups/{id}). */
  posterAvatars?: { hue: Hue; preset?: number }[];
  /** "From the library" links (GET /groups/{id}). */
  readingLinks?: {
    articleId: string;
    articleTitle: string | null;
    sectionSlug: string | null;
    label: string | null;
  }[];
  /** False for a Members-only group the viewer hasn't joined. */
  canReadPosts?: boolean;
  membersOnlyNotice?: string | null;
}

export type PostType =
  | "Question"
  | "Seeking input"
  | "Support needed"
  | "Just venting"
  | "Just sharing";

export type StoryType = "Success story" | "Pregnancy update" | "Advice from the other side";

export type Source =
  | "Personal experience"
  | "Opinion"
  | "From my doctor"
  | "From research or guidelines"
  | "Clinician input";

export type Vote = 1 | -1 | 0;

export type ContentStatus = "published" | "held" | "removed" | "deleted";

export interface Comment {
  /** The post's group, as the member's own replies list names it (GET /profile/me/replies). */
  groupName?: string;
  id: string;
  postId: string;
  authorId: string;
  /** One level deep: replies to a reply attach to the same top comment. */
  parentId?: string;
  mention?: string;
  body: string;
  source?: Source;
  minutesAgo: number;
  up: number;
  down: number;
  myVote: Vote;
  edited?: boolean;
  status: ContentStatus;
  /** The author appealed a moderator's removal (PRD §19). */
  appealed?: boolean;
  /** The appeal's outcome once decided, and the moderator's note. */
  appealStatus?: AppealStatus;
  decisionNote?: string;
  /** The moderator's decision behind a removal: what an appeal is filed against. */
  removalActionId?: string;
  /** False once the 14 days to appeal have passed (or the decision can't be appealed). */
  canAppeal?: boolean;
}

/** An appeal against a moderator's decision (PRD §19): waiting, or decided either way. */
export type AppealStatus = "Open" | "DecisionStands" | "Reversed";

export interface Post {
  /** A question a verified clinician answered (GET posts `isClinicianAnswered`); unset in the
      demo, which works it out from the comments. */
  clinicianAnswered?: boolean;
  /** Prototype sample shown while the API has none (lib/api/samples.ts); read-only. */
  sample?: true;
  id: string;
  groupId: string;
  authorId: string;
  type: PostType;
  title: string;
  body: string;
  /** Optional: a member may post without naming where it comes from. */
  source?: Source;
  sourceLink?: string;
  tags: string[];
  allowSharing: boolean;
  /** PRD §10 Guest browsing: guests and search engines may read it, only in a
      group with visibleToGuests. While on, allowSharing stays on too. */
  showToVisitors: boolean;
  /** Crisis words waiting in the Priority queue: never shown to guests. */
  crisisPending?: boolean;
  appealed?: boolean;
  /** The appeal's outcome once decided, and the moderator's note. */
  appealStatus?: AppealStatus;
  decisionNote?: string;
  /** The moderator's decision behind a removal: what an appeal is filed against. */
  removalActionId?: string;
  /** False once the 14 days to appeal have passed (or the decision can't be appealed). */
  canAppeal?: boolean;
  minutesAgo: number;
  up: number;
  down: number;
  myVote: Vote;
  saved: boolean;
  edited?: boolean;
  status: ContentStatus;
  /** The API's own reply count (the cache may hold none of the comments). */
  commentCount?: number;
}

export interface Story {
  /** Prototype sample shown while the API has none (lib/api/samples.ts); read-only. */
  sample?: true;
  id: string;
  authorId: string;
  type: StoryType;
  title: string;
  body: string;
  diagnoses: string[];
  whatHelped: string[];
  source: Source;
  minutesAgo: number;
  up: number;
  myVote: Vote;
  comments: number;
  saved: boolean;
}

export interface Article {
  /** Prototype sample shown while the API has none (lib/api/samples.ts); read-only. */
  sample?: true;
  slug: string;
  title: string;
  summary: string;
  diagnosis: string;
  diagnoses: string[];
  stages: string[];
  topics: string[];
  reviewedBy: string;
  lastReviewed: string;
  nextReview: string;
  readMinutes: number;
  /** Each section's plain paragraphs (search, reading time) and, from the API, its Markdown and
      anchor (`sections[].slug`). */
  sections: { heading: string; body: string[]; markdown?: string; slug?: string }[];
  sources: { label: string; url: string }[];
  relatedGroups: string[];
  hue: Hue;
  /** The admins' medical disclaimer (GET /learn/articles/{id} `medicalDisclaimer`). */
  disclaimer?: string;
  /** Unset means published. */
  status?: "published" | "draft";
}

export type ConversationKind = "dm" | "mentoring" | "support";

export interface Message {
  id: string;
  from: "me" | "them";
  body: string;
  minutesAgo: number;
  edited?: boolean;
  deleted?: boolean;
  attachedPostId?: string;
  /** The API's answer: still in the 15-minute edit and delete window (PRD §14). Unset in the
      demo, which keeps its own clock. */
  canEdit?: boolean;
}

export interface Conversation {
  id: string;
  memberId: string;
  kind: ConversationKind;
  /** A first message waiting on the recipient. `incoming`: someone asked me. */
  request?: "incoming" | "outgoing";
  muted: boolean;
  unread: boolean;
  messages: Message[];
  crisisFlagged?: boolean;
  /** The API's answer to "may I reply?" (false once they've set "No one", say). Unset in the demo. */
  canReply?: boolean;
}

export type MentorRequestStatus = "waiting" | "accepted" | "declined" | "expired" | "ended";

export interface MentorRequest {
  id: string;
  mentorId: string;
  /** "me" when I asked; otherwise the member who asked me. */
  menteeId: string;
  message: string;
  helpWith: string[];
  status: MentorRequestStatus;
  note?: string;
  daysAgo: number;
  feedbackGiven?: boolean;
  /** The other member is away for now (GET /mentorships `otherMemberIsAway`). */
  otherAway?: boolean;
  /** Ended by the mentor leaving or losing the badge: point to other mentors on the path. */
  offerOthers?: boolean;
  /** Who ended it, from my side. */
  endedBy?: "me" | "them";
  /** The mentee's thank-you note, shown to the mentor. */
  thankYouNote?: string;
  /** The mentoring conversation. */
  conversationId?: string;
}

export type NotificationKind =
  | "reply"
  | "message"
  | "message-request"
  | "mentor"
  | "follow"
  | "level"
  | "match"
  | "partner"
  | "family"
  | "safety"
  | "credits";

export interface Notification {
  id: string;
  kind: NotificationKind;
  text: string;
  href: string;
  minutesAgo: number;
  read: boolean;
  actorId?: string;
  /** The API's notification kind (`PartnerUnlinked`…), for screens that react to one. */
  source?: string;
}

export interface SunlightEvent {
  id: string;
  label: string;
  amount: number;
  daysAgo: number;
}

export interface GuideCitation {
  slug: string;
  title: string;
}

export type GuideReplyKind =
  | "answer"
  | "no-coverage"
  | "diagnosis"
  | "dosing"
  | "emergency"
  | "crisis"
  | "emotional"
  | "off-topic";

export interface GuideTurn {
  id: string;
  question: string;
  kind: GuideReplyKind;
  answer: string[];
  citations: GuideCitation[];
  groups: string[];
  cost: number;
  rating?: "helpful" | "not-helpful";
  ratingReason?: string;
  /** The answer is still arriving (streamed): no cost, rating or label yet. */
  streaming?: boolean;
  /** The AI label the API sends with the answer. */
  label?: string;
  /** The linked groups' names, for groups not cached yet. */
  groupNames?: Record<string, string>;
}

export interface GuideChat {
  id: string;
  title: string;
  turns: GuideTurn[];
  daysAgo: number;
  /** Listed by the API; its turns load when it opens. */
  remote?: boolean;
}

export interface AppointmentQuestion {
  id: string;
  topic: string;
  text: string;
}

export interface AppointmentList {
  id: string;
  type: string;
  date?: string;
  onMind?: string;
  questions: AppointmentQuestion[];
  sharedWithPartner?: "view" | "edit";
  daysAgo: number;
  /** From the API's list summaries, which carry no questions until the list opens. */
  questionCount?: number;
}

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price: number;
}

export interface Purchase {
  id: string;
  packId: string;
  /** The pack's name as the API sends it (packs are set by admins). */
  packName?: string;
  credits: number;
  price: number;
  status: "paid" | "failed" | "pending";
  daysAgo: number;
  /** The receipt (PRD §18), and the sales tax included in the price. */
  receiptNumber?: string;
  tax?: number;
}

export type InviteStatus = "pending" | "accepted" | "expired" | "cancelled";

export interface PartnerInvite {
  /** The API's invite id (resend / cancel). */
  id?: string;
  email: string;
  note?: string;
  status: InviteStatus;
  resends: number;
  daysAgo: number;
}

export type FamilyItemKind =
  | "appointment-list"
  | "journey-summary"
  | "article"
  | "guide-answer"
  | "note";

export interface FamilyItem {
  id: string;
  kind: FamilyItemKind;
  refId: string;
  title: string;
  owner: "me" | "partner";
  access: "view" | "edit";
  note?: string;
  daysAgo: number;
  /** The share's own id on the API (the item's is `refId`). */
  sharedId?: string;
  /** The API says this member may edit the item. */
  canEdit?: boolean;
}

export interface NoteVersion {
  id: string;
  body: string;
  title: string;
  by: "me" | "partner";
  minutesAgo: number;
}

export interface FamilyNote {
  id: string;
  title: string;
  body: string;
  versions: NoteVersion[];
  past?: boolean;
}

export interface FamilyActivity {
  id: string;
  text: string;
  minutesAgo: number;
}

export type ReportReason =
  | "Self-harm or crisis concern"
  | "Medical misinformation"
  | "Harassment or bullying"
  | "Hate or discrimination"
  | "Sexual content"
  | "Pretending to be someone else"
  | "Spam or selling"
  | "Sharing someone's private information"
  | "Pregnancy news outside Success stories"
  | "Off topic"
  | "Other";

export interface Report {
  id: string;
  target: string;
  reason: ReportReason;
  details?: string;
  minutesAgo: number;
}
