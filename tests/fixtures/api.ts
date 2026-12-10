import type { Page, Route } from "@playwright/test";

/**
 * A stand-in for the Fertility Grove API (docs/api/swagger.json) in the browser: every request to
 * `/api/v1/*` is answered here, so E2E runs offline and the same every time. `signIn` also stores a
 * session the way a real sign-in does, so the member app loads as a signed-in member.
 *
 * The data is deliberately small: one member, two groups, one post, one conversation. A spec that
 * needs more passes `overrides` keyed by "METHOD /path" (path without `/api/v1`).
 */

const NOW = "2026-11-23T12:00:00Z";

const GROUP = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Endometriosis",
  description: "For anyone living with endometriosis.",
  type: "Diagnosis",
  isMembersOnly: false,
  isArchived: false,
  memberCount: 120,
  isJoined: true,
  isMuted: false,
  visibleToGuests: true,
  canReadPosts: true,
  membersOnlyNotice: null,
  rules: "Be kind.",
  postsThisWeek: 4,
  posterAvatars: [],
  readingLinks: [],
  communities: ["Women's Community"],
};

const POST = {
  id: "22222222-2222-4222-8222-222222222222",
  groupId: GROUP.id,
  groupName: GROUP.name,
  isSuccessStory: false,
  storyType: null,
  storyDiagnoses: [],
  whatHelped: [],
  type: "Question",
  title: "Excision surgery recovery?",
  body: "How long did recovery take for you?",
  source: "PersonalExperience",
  sourceLink: null,
  topicTags: ["Surgery"],
  isSaved: false,
  allowSharingOutside: true,
  showToVisitors: true,
  status: "Published",
  authorDisplayName: "@maya_m",
  authorHandle: "maya_m",
  authorTreeLevel: "Tree",
  isMine: false,
  score: 3,
  commentCount: 1,
  myVote: null,
  allowsDownvotes: true,
  isCollapsed: false,
  isEdited: false,
  createdAt: NOW,
};

const VISITOR_POST = {
  id: POST.id,
  groupId: GROUP.id,
  groupName: GROUP.name,
  type: "Question",
  title: POST.title,
  body: POST.body,
  source: "PersonalExperience",
  sourceLink: null,
  topicTags: [],
  authorDisplayName: "@maya_m",
  authorTreeLevel: "Tree",
  authorPronouns: "she/her",
  authorBadge: null,
  score: 3,
  replyCount: 1,
  isEdited: false,
  createdAt: NOW,
};

const PROFILE = {
  handle: "annie_grows",
  nextHandleChangeAt: null,
  firstName: "Annie",
  lastName: "Marsh",
  showRealName: false,
  displayName: "@annie_grows",
  avatarCode: "avatar_03",
  aboutMe: "Starting IVF this winter.",
  myStory: null,
  genderIdentity: "female",
  genderSelfDescription: null,
  pronouns: "she_her",
  pronounsSelfDescription: null,
  ageRange: "30_to_34",
  zipCode: "94549",
  hasHealthConsent: true,
  journeyStages: ["pursuing_treatment"],
  treatments: ["ivf"],
  nextTreatmentDate: null,
  diagnoses: ["endometriosis"],
  otherDiagnosis: null,
  paths: ["own_eggs_and_sperm"],
  lookingFor: ["people_in_my_exact_situation"],
  connectPreference: "one_to_one_conversations",
  communityId: "33333333-3333-4333-8333-333333333333",
  suggestMe: true,
  whoCanMessage: "MembersIFollow",
  wantsMentor: true,
  showSuccessStories: true,
  showHealthOnProfile: false,
  notifyCommentsAndReplies: true,
  notifyDirectMessages: true,
  includeFollowsInDailyUpdate: false,
  notifyMentoringUpdates: true,
  notifyPartnerUpdates: true,
  pauseOptionalEmails: false,
  showLinkedPartner: false,
  showProfileCompletionCard: true,
  missingProfileItems: ["story"],
};

const ARTICLE_CARD = {
  id: "44444444-4444-4444-8444-444444444444",
  title: "Endometriosis and fertility",
  summary: "What endometriosis is and how it can affect getting pregnant.",
  // Learn answers in labels, not codes (api-handoff "Option lists and codes").
  diagnoses: ["Endometriosis"],
  topics: ["Surgery"],
  lastReviewedOn: "2026-10-01",
  isSaved: false,
  reason: "Matched on endometriosis",
};

const MODERATOR_ACTION = {
  actionId: "66666666-6666-4666-8666-666666666666",
  action: "Remove",
  guideline: "be_kind",
  note: null,
  contentKind: "Post",
  contentId: POST.id,
  suspendedUntil: null,
  createdAt: NOW,
  appealDeadline: "2026-12-07T12:00:00Z",
  canAppeal: true,
  appeal: null,
};

const GUIDELINES = {
  text: "Fertility Grove is a safe, kind place for people going through infertility.",
  rules: [
    { code: "be_kind", label: "Be kind. No harassment or bullying" },
    { code: "no_hate", label: "No hate or discrimination" },
  ],
  version: "2026-11-01",
  mustAccept: false,
};

// Help answers set by admins (PRD §4).
const HELP = {
  crisisResources: ["Call or text 988"],
  answers: [
    {
      id: "h2",
      question: "Is Fertility Grove free?",
      answer: "Yes, the community is free.",
      sortOrder: 2,
    },
    {
      id: "h1",
      question: "Who runs Fertility Grove?",
      answer: "A small team who went through infertility themselves.",
      sortOrder: 1,
    },
  ],
};

// AI credits (PRD §18): deliberately not the prototype's sample values (config CREDITS).
const CREDITS_ME = {
  freeCredits: 9,
  purchasedCredits: 40,
  balance: 49,
  nextRefillOn: "2027-01-08",
  freeCreditsPerMonth: 30,
  questionCost: 1,
  appointmentListCost: 2,
  isLow: false,
  packs: [
    { id: "88888888-8888-4888-8888-000000000001", name: "Seedling", credits: 10, price: 2.99 },
    { id: "88888888-8888-4888-8888-000000000002", name: "Meadow", credits: 40, price: 7.99 },
    { id: "88888888-8888-4888-8888-000000000003", name: "Forest", credits: 100, price: 15.99 },
  ],
};

const PURCHASE = {
  id: "99999999-9999-4999-8999-999999999999",
  packName: "Meadow",
  credits: 40,
  amount: 7.99,
  tax: 0.52,
  receiptNumber: "FG-1001",
  status: "Paid",
  paidAt: NOW,
};

// Grove Guide (PRD §17): one saved chat and one saved appointment list.
const GUIDE_CHAT_ID = "77777777-7777-4777-8777-000000000001";
const GUIDE_EXCHANGE = {
  id: "77777777-7777-4777-8777-000000000002",
  question: "Should I have surgery before IVF?",
  outcome: "Answered",
  answer: "Some people have endometriosis surgery before IVF.\n\nYour doctor weighs it with you.",
  showCrisisResources: false,
  articles: [{ id: ARTICLE_CARD.id, title: ARTICLE_CARD.title }],
  groups: [{ id: GROUP.id, name: GROUP.name }],
  creditsUsed: 1,
  rating: null,
  ratingReason: null,
  askedAt: NOW,
  label: "AI, not a doctor. Check with your doctor before acting on this.",
};
const GUIDE_CHAT = {
  id: GUIDE_CHAT_ID,
  title: "Should I have surgery before IVF?",
  createdAt: NOW,
  exchanges: [GUIDE_EXCHANGE],
};
const GUIDE_STARTERS = [
  "What does my AMH number mean?",
  "What should I ask at my first IVF consultation?",
];
const APPOINTMENT_LIST = {
  id: "77777777-7777-4777-8777-000000000010",
  appointmentType: "TestResults",
  appointmentTypeLabel: "Test results",
  appointmentDate: "2027-01-14",
  onYourMind: null,
  isSaved: true,
  creditsUsed: 2,
  questions: [
    { topic: "Results", text: "What do my numbers mean?" },
    { topic: "Results", text: "How do they compare with last time?" },
    { topic: "Next steps", text: "What happens next?" },
  ],
  label: "AI, not a doctor. Check with your doctor before acting on this.",
  createdAt: NOW,
  updatedAt: NOW,
};

// Family space (PRD §7a): Annie shares her list; Sam (the partner) shares one View only.
const PARTNER_LINKED = {
  isLinked: true,
  partnerFirstName: "Sam",
  linkedAt: NOW,
  showLinkedPartner: false,
  invites: [],
};
const SHARED_MINE = {
  id: "66666666-6666-4666-8666-000000000001",
  kind: "AppointmentList",
  itemId: APPOINTMENT_LIST.id,
  title: "Test results questions",
  access: "View",
  note: null,
  sharedAt: NOW,
  updatedAt: NOW,
  sharedByMe: true,
  ownerFirstName: "Annie",
  canEdit: true,
};
const SHARED_PARTNER = {
  id: "66666666-6666-4666-8666-000000000002",
  kind: "AppointmentList",
  itemId: "66666666-6666-4666-8666-000000000020",
  title: "Egg retrieval questions",
  access: "View",
  note: "For Thursday",
  sharedAt: NOW,
  updatedAt: NOW,
  sharedByMe: false,
  ownerFirstName: "Sam",
  canEdit: false,
};
const SHARED_PARTNER_DETAIL = {
  ...SHARED_PARTNER,
  list: {
    appointmentType: "EggRetrieval",
    appointmentDate: "2027-01-20",
    questions: [
      { topic: "The day", text: "How long does retrieval take?" },
      { topic: "After", text: "When will we hear how many eggs?" },
    ],
    history: [],
  },
  journey: null,
  article: null,
  guideAnswer: null,
};
const FAMILY_NOTE = {
  id: "66666666-6666-4666-8666-000000000010",
  title: "Clinic questions",
  body: "Ask about the transfer date.",
  createdAt: NOW,
  createdByMe: true,
  createdByFirstName: "Annie",
  updatedAt: NOW,
  history: [
    {
      id: "66666666-6666-4666-8666-000000000011",
      title: "Clinic questions",
      body: "Ask about timing.",
      savedAt: NOW,
      savedByMe: false,
      savedByFirstName: "Sam",
      restoredFromId: null,
    },
  ],
};
const FAMILY_ACTIVITY = {
  items: [
    {
      id: "66666666-6666-4666-8666-000000000030",
      action: "Shared",
      itemKind: "AppointmentList",
      itemId: SHARED_PARTNER.itemId,
      itemTitle: SHARED_PARTNER.title,
      occurredAt: NOW,
      byMe: false,
      byFirstName: "Sam",
    },
  ],
  page: 1,
  pageSize: 20,
  totalCount: 1,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
};

const MEMBER_PROFILE = {
  handle: "maya_m",
  displayName: "@maya_m",
  pronouns: "she/her",
  avatarCode: null,
  aboutMe: "Two years into this.",
  myStory: null,
  journeyStages: [],
  diagnoses: [],
  paths: [],
  followerCount: 12,
  followingCount: 8,
  isFollowing: false,
  treeLevel: "Tree",
  isMe: false,
  canMessage: true,
  mentor: null,
  showsPartnerBadge: false,
};

const empty = (key: string) => ({ [key]: [], totalCount: 0, page: 1, pageSize: 20 });

/** Answers by "METHOD /path" (the path after /api/v1). Regex keys match path patterns. */
const GETS: [RegExp, unknown][] = [
  [
    /^\/auth\/me$/,
    {
      id: "55555555-5555-4555-8555-555555555555",
      email: "annie.m@grove.test",
      pendingEmail: null,
      isEmailConfirmed: true,
      createdAt: "2026-10-08T09:00:00Z",
      mustAcceptTerms: false,
      termsVersion: "2026-11-01",
      isSuspended: false,
    },
  ],
  // Moderation (PRD §19): not suspended; any decision asked about is open to appeal.
  [
    /^\/account\/suspension$/,
    {
      isSuspended: false,
      suspendedUntil: null,
      isPermanent: false,
      guideline: null,
      note: null,
      actionId: null,
      isDeletionPending: false,
    },
  ],
  [/^\/moderation-actions\/[^/]+$/, MODERATOR_ACTION],
  [/^\/community-guidelines$/, GUIDELINES],
  [/^\/help$/, HELP],
  [/^\/credits$/, CREDITS_ME],
  [/^\/credits\/purchases$/, [PURCHASE]],
  [
    /^\/guide\/chats$/,
    [{ id: GUIDE_CHAT_ID, title: GUIDE_CHAT.title, createdAt: NOW, updatedAt: NOW }],
  ],
  [/^\/guide\/chats\/[^/]+$/, GUIDE_CHAT],
  [/^\/guide\/starter-questions$/, GUIDE_STARTERS],
  [
    /^\/guide\/appointment-questions$/,
    [
      {
        id: APPOINTMENT_LIST.id,
        appointmentType: APPOINTMENT_LIST.appointmentType,
        appointmentTypeLabel: APPOINTMENT_LIST.appointmentTypeLabel,
        appointmentDate: APPOINTMENT_LIST.appointmentDate,
        questionCount: APPOINTMENT_LIST.questions.length,
        updatedAt: NOW,
      },
    ],
  ],
  [/^\/guide\/appointment-questions\/[^/]+$/, APPOINTMENT_LIST],
  [/^\/family\/shared$/, [SHARED_MINE, SHARED_PARTNER]],
  [/^\/family\/shared\/[^/]+$/, SHARED_PARTNER_DETAIL],
  [
    /^\/family\/notes$/,
    [
      {
        id: FAMILY_NOTE.id,
        title: FAMILY_NOTE.title,
        updatedAt: NOW,
        updatedByMe: true,
        updatedByFirstName: "Annie",
      },
    ],
  ],
  [/^\/family\/notes\/[^/]+$/, FAMILY_NOTE],
  [/^\/family\/past-notes$/, []],
  [/^\/family\/activity$/, FAMILY_ACTIVITY],
  [
    /^\/auth\/sign-up-status$/,
    { isPaused: false, isInviteOnly: true, isInviteValid: false, canSignUp: false },
  ],
  [
    /^\/onboarding\/options$/,
    {
      lists: {
        avatar: Array.from({ length: 12 }, (_, i) => ({
          code: `avatar_${String(i + 1).padStart(2, "0")}`,
          label: `Avatar ${i + 1}`,
        })),
        pronouns: [{ code: "she_her", label: "she/her" }],
      },
      communities: [
        { id: PROFILE.communityId, name: "Women's Community", description: "" },
        {
          id: "66666666-6666-4666-8666-666666666666",
          name: "Partners & Men's Community",
          description: "",
        },
      ],
    },
  ],
  [
    /^\/onboarding$/,
    {
      ...PROFILE,
      status: "Complete",
      nextStep: 9,
      isLinkedPartner: false,
      preselectedJourneyStages: [],
      preselectedLookingFor: [],
      suggestedCommunityId: null,
    },
  ],
  [/^\/profile\/me$/, PROFILE],
  [
    /^\/profile\/me\/preview$/,
    {
      handle: PROFILE.handle,
      displayName: PROFILE.displayName,
      pronouns: "she/her",
      avatarCode: "avatar_03",
      aboutMe: PROFILE.aboutMe,
      myStory: null,
      journeyStages: [],
      diagnoses: [],
      paths: [],
      followerCount: 2,
      followingCount: 1,
      isFollowing: false,
      treeLevel: "Bush",
      isMe: true,
      canMessage: false,
      mentor: null,
      showsPartnerBadge: false,
    },
  ],
  [
    /^\/profile\/me\/sunlight$/,
    {
      level: "Bush",
      sunlight: 140,
      nextLevel: "Tree",
      sunlightForNextLevel: 250,
      progressToNextLevel: 0.4,
      history: [{ reason: "Upvote", points: 10, isReversed: false, createdAt: NOW }],
      totalCount: 1,
      page: 1,
      pageSize: 50,
    },
  ],
  [/^\/profile\/me\/(followers|following|blocked)$/, { members: [] }],
  [
    /^\/profile\/me\/groups$/,
    {
      groups: [
        {
          id: GROUP.id,
          name: GROUP.name,
          memberCount: 120,
          postsThisWeek: 4,
          myPostCount: 0,
          isMuted: false,
          isArchived: false,
        },
      ],
    },
  ],
  [
    /^\/profile\/me\/mentoring$/,
    {
      canMentor: false,
      unavailableReason: "Mentoring opens at Blossom Tree.",
      isMentoring: false,
      isFoundingMentor: false,
      isPaused: false,
      bio: "",
      diagnoses: [],
      journeyStages: [],
      paths: [],
      capacity: 3,
      hasAcceptedGuidelines: false,
      openConnections: 0,
      canFillFromProfile: true,
      profileDiagnoses: [],
      profileJourneyStages: [],
      profilePaths: [],
    },
  ],
  [
    /^\/profile\/me\/partner$/,
    {
      isLinked: false,
      partnerFirstName: null,
      linkedAt: null,
      showLinkedPartner: false,
      invites: [],
    },
  ],
  [/^\/invites\/mine$/, { code: "GRV7K2QX", url: "https://fertilitygrove.com/join/GRV7K2QX" }],
  [
    /^\/profile\/me\/dashboard$/,
    { counts: { posts: 0, replies: 0, groups: 1, saved: 0 }, recentActivity: [], mentoring: [] },
  ],
  [/^\/profile\/me\/(posts|stories|saved)$/, empty("posts")],
  [/^\/profile\/me\/replies$/, empty("replies")],
  [/^\/profile\/me\/saved\/(articles|suggestions)$/, empty("articles")],
  [
    /^\/profile\/me\/data-exports\/latest$/,
    { id: null, status: null, requestedAt: null, readyAt: null, expiresAt: null },
  ],
  [
    /^\/(feed|feed\/following|success-stories)$/,
    { posts: [POST], totalCount: 1, page: 1, pageSize: 50 },
  ],
  [/^\/groups$/, { groups: [GROUP] }],
  [/^\/groups\/[^/]+$/, GROUP],
  [/^\/groups\/[^/]+\/posts$/, { posts: [POST], totalCount: 1, page: 1, pageSize: 50 }],
  [/^\/posts\/[^/]+$/, { post: POST, commentSort: "Top", comments: [] }],
  [/^\/matches\/groups$/, { groups: [] }],
  [/^\/matches\/peers$/, { peers: [] }],
  [/^\/matches\/posts$/, { posts: [] }],
  [/^\/matches\/mentors$/, { wantsMentor: true, mentors: [] }],
  [/^\/members$/, { members: [] }],
  [/^\/mentorships$/, { mentorships: [] }],
  [
    /^\/conversations$/,
    { conversations: [], totalCount: 0, requestCount: 0, page: 1, pageSize: 100 },
  ],
  [
    /^\/notifications$/,
    { notifications: [], totalCount: 0, unreadCount: 0, page: 1, pageSize: 50 },
  ],
  [/^\/notifications\/unread-count$/, { unreadCount: 0 }],
  [/^\/learn\/articles$/, { articles: [ARTICLE_CARD], totalCount: 1, page: 1, pageSize: 50 }],
  [/^\/learn\/recommended$/, { isPersonal: true, articles: [ARTICLE_CARD] }],
  [
    /^\/learn\/articles\/[^/]+$/,
    {
      ...ARTICLE_CARD,
      isPreview: false,
      joinMessage: null,
      body: "## What it is\n\nA common condition.",
      sections: [{ slug: "what-it-is", heading: "What it is" }],
      journeyStages: [],
      reviewedBy: "Dr. Sample, MD",
      sources: [],
      medicalDisclaimer: "",
      relatedGroups: [],
      myHelpful: null,
    },
  ],
  [/^\/crisis-resources$/, { resources: ["988 Suicide and Crisis Lifeline: call or text 988"] }],
  [/^\/public\/feed$/, { posts: [VISITOR_POST], totalCount: 1, page: 1, pageSize: 50 }],
  [/^\/public\/groups$/, { groups: [GROUP] }],
  [/^\/public\/groups\/[^/]+$/, GROUP],
  [
    /^\/public\/posts\/[^/]+$/,
    {
      id: POST.id,
      groupName: GROUP.name,
      isSuccessStory: false,
      type: "Question",
      storyType: null,
      title: POST.title,
      body: POST.body,
      authorDisplayName: "@maya_m",
      score: 3,
      isEdited: false,
      createdAt: NOW,
      shownToVisitors: true,
      visitor: VISITOR_POST,
    },
  ],
];

export const fixtures = {
  GROUP,
  POST,
  PROFILE,
  ARTICLE_CARD,
  MODERATOR_ACTION,
  GUIDELINES,
  HELP,
  MEMBER_PROFILE,
  CREDITS_ME,
  PURCHASE,
  GUIDE_CHAT,
  GUIDE_EXCHANGE,
  GUIDE_STARTERS,
  APPOINTMENT_LIST,
  PARTNER_LINKED,
  SHARED_MINE,
  SHARED_PARTNER,
  SHARED_PARTNER_DETAIL,
  FAMILY_NOTE,
};

/** Answer every API request from the fixtures. Unknown reads get 404; writes succeed with 204. */
export async function mockApi(page: Page, overrides: Record<string, unknown> = {}) {
  await page.route(/\/api\/v1\//, async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/api\/v1/, "");
    const key = `${request.method()} ${path}`;
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (key in overrides) return json(overrides[key]);
    if (request.method() === "GET") {
      const hit = GETS.find(([pattern]) => pattern.test(path));
      return hit ? json(hit[1]) : json({ title: "Not Found", status: 404 }, 404);
    }
    if (path === "/auth/login" || path === "/auth/refresh-token") {
      return json({
        accountId: "55555555-5555-4555-8555-555555555555",
        email: "annie.m@grove.test",
        isEmailConfirmed: true,
        keepSignedIn: false,
        sessionExpiresAt: NOW,
        accessToken: "e2e-access",
        refreshToken: "e2e-refresh",
        wasRestored: false,
        deviceToken: "e2e",
        mustAcceptTerms: false,
        termsVersion: "2026-11-01",
      });
    }
    return route.fulfill({ status: 204 });
  });
}

/** Mock the API and start the page signed in (a stored session, as after a real sign-in). */
export async function signIn(page: Page, overrides: Record<string, unknown> = {}) {
  await mockApi(page, overrides);
  await page.addInitScript(() => {
    window.sessionStorage.setItem(
      "fg-session",
      JSON.stringify({
        accessToken: "e2e-access",
        refreshToken: "e2e-refresh",
        keepSignedIn: false,
      }),
    );
  });
}
