import { expect, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";

// Groups, posts, matching and mentors (PRD §8–§12): FG-69 and FG-70.

const { GROUP, POST } = fixtures;
const OTHER_GROUP = "33333333-3333-4333-8333-333333333333";

const guidelines = (mustAccept: boolean) => ({
  "GET /community-guidelines": {
    text: "Fertility Grove is a safe, kind place.",
    rules: [{ code: "be_kind", label: "Be kind. No harassment or bullying" }],
    version: "2026-11-01",
    mustAccept,
  },
});

test("a first post shows the admins' guidelines and the group's rules and notice", async ({
  page,
}) => {
  await signIn(page, {
    ...guidelines(true),
    [`GET /groups/${GROUP.id}`]: {
      ...GROUP,
      rules: "Keep medical details general.",
      membersOnlyNotice: "Only members of this group can read what you post here.",
    },
  });
  await page.goto("/posts/new", { waitUntil: "networkidle" });
  await page.getByLabel("Post in").selectOption(GROUP.id);
  await expect(page.getByText("Be kind. No harassment or bullying")).toBeVisible();
  await expect(page.getByText("Keep medical details general.")).toBeVisible();
  await expect(
    page.getByText("Only members of this group can read what you post here."),
  ).toBeVisible();
});

test("a member who has accepted the guidelines isn't asked again", async ({ page }) => {
  await signIn(page, guidelines(false));
  await page.goto(`/posts/new?group=${GROUP.id}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Before your first post" })).toHaveCount(0);
});

test("a first story asks for the guidelines before it's sent", async ({ page }) => {
  await signIn(page, guidelines(true));
  await page.goto("/stories/new", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Before your first post" })).toBeVisible();
  await page
    .getByRole("button", { name: /^(Publish|Share|Post)/ })
    .first()
    .click();
  await expect(page.getByText("Please accept the community guidelines to post.")).toBeVisible();
});

test("a Members-only group you haven't joined shows only its name and description", async ({
  page,
}) => {
  await signIn(page, {
    [`GET /groups/${GROUP.id}`]: {
      ...GROUP,
      isMembersOnly: true,
      isJoined: false,
      canReadPosts: false,
    },
  });
  await page.goto(`/groups/${GROUP.id}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: GROUP.name, level: 1 })).toBeVisible();
  await expect(page.getByText(/120\s+members/)).toHaveCount(0);
});

test("a Just sharing post opens its comments in the API's order", async ({ page }) => {
  const post = { ...POST, type: "JustSharing" };
  await signIn(page, {
    [`GET /posts/${POST.id}`]: { post, commentSort: "Newest", comments: [] },
  });
  const first = page.waitForRequest((r) => r.url().includes(`/api/v1/posts/${POST.id}`));
  await page.goto(`/posts/${POST.id}`, { waitUntil: "networkidle" });
  expect(new URL((await first).url()).searchParams.get("commentSort")).toBeNull();
  await expect(page.getByRole("radio", { name: "Newest" })).toBeChecked();
});

test("a success story in GET /feed shows in the For you feed", async ({ page }) => {
  const story = {
    ...POST,
    id: "99999999-9999-4999-8999-999999999999",
    groupId: null,
    groupName: null,
    isSuccessStory: true,
    storyType: "Pregnancy",
    type: "JustSharing",
    title: "Our rainbow baby arrived",
  };
  await signIn(page, {
    "GET /feed": { posts: [POST, story], totalCount: 2, page: 1, pageSize: 20 },
  });
  await page.goto("/feed", { waitUntil: "networkidle" });
  await expect(page.getByText("Our rainbow baby arrived")).toBeVisible();
});

test("a link-only share falls back to the post's own fields", async ({ page }) => {
  await signIn(page, {
    [`GET /public/posts/${POST.id}`]: {
      id: POST.id,
      shownToVisitors: false,
      visitor: null,
      groupName: GROUP.name,
      title: "Shared by link only",
      body: "The body of a link-only share.",
      type: "Question",
      authorDisplayName: "@maya_m",
      score: 2,
      isEdited: false,
      createdAt: "2026-12-01T10:00:00Z",
    },
  });
  await page.goto(`/p/${POST.id}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Shared by link only")).toBeVisible();
});

test("Not for me on a suggested group tells the API and drops it", async ({ page }) => {
  await signIn(page, {
    "GET /matches/groups": {
      groups: [
        {
          groupId: OTHER_GROUP,
          name: "PCOS",
          description: "For anyone with PCOS.",
          isMembersOnly: false,
          memberCount: 40,
          reason: "Matched on PCOS",
        },
      ],
    },
    "GET /groups": {
      groups: [
        GROUP,
        { ...GROUP, id: OTHER_GROUP, name: "PCOS", isJoined: false, description: "For PCOS." },
      ],
    },
  });
  await page.goto("/groups", { waitUntil: "networkidle" });
  const sent = page.waitForRequest((r) =>
    r.url().endsWith(`/matches/Group/${OTHER_GROUP}/not-for-me`),
  );
  await page.getByRole("button", { name: "Not for me" }).first().click();
  await sent;
  await expect(page.getByText("Matched on PCOS")).toHaveCount(0);
});

const MENTORING = {
  canMentor: true,
  unavailableReason: null,
  isMentoring: true,
  isFoundingMentor: false,
  isPaused: false,
  bio: "Two rounds of IVF.",
  diagnoses: [],
  journeyStages: [],
  paths: [],
  capacity: 3,
  hasAcceptedGuidelines: true,
  openConnections: 2,
  canFillFromProfile: false,
  profileDiagnoses: [],
  profileJourneyStages: [],
  profilePaths: [],
};

const mentorship = (extra: Record<string, unknown>) => ({
  id: "ms1",
  iAmMentor: true,
  otherMemberHandle: "sam_t",
  otherMemberDisplayName: "@sam_t",
  otherMemberAvatarCode: null,
  otherMemberTreeLevel: "Seed",
  otherMemberIsAway: false,
  status: "Requested",
  message: "Could you help me prepare for my first IVF round?",
  helpWith: [],
  responseNote: null,
  statusMessage: null,
  offerOtherMentors: false,
  conversationId: null,
  endedBy: "Nobody",
  thankYouNote: null,
  canLeaveFeedback: false,
  createdAt: "2026-12-01T10:00:00Z",
  answeredAt: null,
  endedAt: null,
  ...extra,
});

test("accepting a mentoring request opens the chat; places count waiting requests", async ({
  page,
}) => {
  await signIn(page, {
    "GET /profile/me/mentoring": MENTORING,
    "GET /mentorships": { mentorships: [mentorship({})] },
    "POST /mentorships/ms1/answer": { conversationId: "conv-9" },
  });
  await page.goto("/mentors", { waitUntil: "networkidle" });
  await expect(page.getByText("2 of 3 places in use")).toBeVisible();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page).toHaveURL(/\/messages\/conv-9$/);
});

test("a mentor sees their mentees and the thank-you note", async ({ page }) => {
  await signIn(page, {
    "GET /profile/me/mentoring": MENTORING,
    "GET /mentorships": {
      mentorships: [mentorship({ status: "Ended", endedBy: "Them", thankYouNote: "Thank you!" })],
    },
  });
  await page.goto("/mentors", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Your mentees" })).toBeVisible();
  await expect(page.getByText("“Thank you!”")).toBeVisible();
});

test("turning mentoring off asks first", async ({ page }) => {
  await signIn(page, { "GET /profile/me/mentoring": MENTORING });
  await page.goto("/mentors", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Turn off mentoring" }).click();
  await expect(page.getByRole("dialog", { name: "Turn off mentoring?" })).toBeVisible();
});

test("a removed mentor badge says why setup is closed", async ({ page }) => {
  await signIn(page, {
    "GET /profile/me/mentoring": {
      ...MENTORING,
      isMentoring: false,
      canMentor: false,
      isFoundingMentor: true,
      unavailableReason: "Your mentor badge was removed. Only an admin can give it back.",
    },
  });
  await page.goto("/mentors/setup", { waitUntil: "networkidle" });
  await expect(
    page.getByText("Your mentor badge was removed. Only an admin can give it back."),
  ).toBeVisible();
});

test("the Guide's stand-in starter questions are marked Sample when the admins set none", async ({
  page,
}) => {
  await signIn(page, {
    "GET /guide/starter-questions": [],
    "GET /guide/chats": { chats: [], page: 1, pageSize: 20, totalCount: 0 },
  });
  await page.goto("/guide", { waitUntil: "networkidle" });
  await expect(page.getByText("Sample", { exact: true }).first()).toBeVisible();
});
