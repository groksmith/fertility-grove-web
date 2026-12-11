import { expect, test } from "@playwright/test";

import { fixtures, mockApi, signIn } from "../fixtures/api";

// Profiles, partner linking and messages (PRD §6, §7, §9, §14): FG-68 and FG-72.

const PARTNER = (extra: Record<string, unknown>) => ({
  "GET /profile/me/partner": {
    isLinked: false,
    partnerFirstName: null,
    linkedAt: null,
    showLinkedPartner: false,
    invites: [],
    ...extra,
  },
});

const invite = (id: string, email: string) => ({
  id,
  email,
  status: "Pending",
  resendsLeft: 3,
  lastSentAt: "2026-12-01T10:00:00Z",
});

test("a verified clinician's profile carries the badge and credentials", async ({ page }) => {
  await signIn(page);
  const P = {
    ...fixtures.MEMBER_PROFILE,
    clinician: { badge: "Clinician", credentials: "MD", specialty: "Reproductive endocrinology" },
  };
  await page.route(`**/api/v1/members/${P.handle}`, (r) => r.fulfill({ json: P }));
  await page.goto(`/u/${P.handle}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Verified clinician").first()).toBeVisible();
  await expect(page.getByText("MD · Reproductive endocrinology")).toBeVisible();
});

test("a question the API marks clinician-answered says so", async ({ page }) => {
  const POST = { ...fixtures.POST, type: "Question", isClinicianAnswered: true };
  await signIn(page, {
    [`GET /posts/${POST.id}`]: { post: POST, commentSort: "Top", comments: [] },
  });
  await page.goto(`/posts/${POST.id}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Clinician answered")).toBeVisible();
});

test("Sign in to accept keeps the invite and says why it couldn't be accepted", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.addInitScript(() => window.sessionStorage.clear());
  await mockApi(page, {
    "GET /partner-invites/tok": { inviterFirstName: "Annie", note: null, expiresAt: null },
  });
  await page.route(/\/api\/v1\/partner-invites\/tok\/accept$/, (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/problem+json",
      body: JSON.stringify({
        title: "Conflict",
        status: 409,
        detail: "You're already linked to a partner.",
      }),
    }),
  );
  await page.goto("/partner-invite/tok", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Sign in to accept" }).click();
  await page.getByLabel("Email").fill("annie.m@grove.test");
  await page.getByLabel("Password", { exact: true }).fill("a long passphrase");
  const accept = page.waitForRequest((r) => r.url().endsWith("/partner-invites/tok/accept"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await accept;
  await expect(page.getByText("You're already linked to a partner.")).toBeVisible();
});

test("Settings lists every pending invite, each with its own Resend", async ({ page }) => {
  await signIn(
    page,
    PARTNER({ invites: [invite("i1", "sam@grove.test"), invite("i2", "alex@grove.test")] }),
  );
  await page.goto("/settings#partner", { waitUntil: "networkidle" });
  const section = page.locator("#partner");
  await expect(section.getByText("sam@grove.test")).toBeVisible();
  await expect(section.getByText("alex@grove.test")).toBeVisible();
  const resend = page.waitForRequest((r) => r.url().endsWith("/partner/invites/i2/resend"));
  await section.getByRole("button", { name: "Resend" }).nth(1).click();
  await resend;
});

test("Settings unlinks a partner after asking", async ({ page }) => {
  await signIn(page, PARTNER({ isLinked: true, partnerFirstName: "Sam" }));
  await page.goto("/settings#partner", { waitUntil: "networkidle" });
  await page.locator("#partner").getByRole("button", { name: "Unlink" }).click();
  const dialog = page.getByRole("dialog", { name: "Unlink from Sam?" });
  await expect(dialog).toBeVisible();
  const unlink = page.waitForRequest(
    (r) => r.method() === "DELETE" && r.url().endsWith("/profile/me/partner"),
  );
  await dialog.getByRole("button", { name: "Unlink" }).click();
  await unlink;
});

test("the family space says the link ended, and shows no demo controls", async ({ page }) => {
  await signIn(page, {
    ...PARTNER({ invites: [invite("i1", "sam@grove.test")] }),
    "GET /notifications": {
      notifications: [
        {
          id: "n1",
          kind: "PartnerLeft",
          actorDisplayName: null,
          actorHandle: null,
          level: null,
          postId: null,
          postTitle: null,
          commentId: null,
          conversationId: null,
          isRead: false,
          createdAt: "2026-12-01T10:00:00Z",
        },
      ],
      totalCount: 1,
      unreadCount: 1,
      page: 1,
      pageSize: 50,
    },
  });
  await page.goto("/family", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("status").filter({ hasText: "Your partner has left Fertility Grove" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Simulate acceptance" })).toHaveCount(0);
});

test("a thread follows canReply and canEdit", async ({ page }) => {
  const thread = {
    id: "c1",
    otherMemberHandle: "maya_m",
    otherMemberDisplayName: "@maya_m",
    otherMemberAvatarCode: null,
    otherMemberTreeLevel: "Tree",
    isMuted: false,
    isMentoring: false,
    isRequest: false,
    awaitingAcceptance: false,
    canReply: false,
    messages: [
      {
        id: "m1",
        isMine: true,
        body: "Just checking in.",
        isDeleted: false,
        post: null,
        createdAt: new Date(Date.now() - 2 * 60_000).toISOString(),
        editedAt: null,
        canEdit: false,
      },
    ],
    page: 1,
    pageSize: 50,
    totalCount: 1,
  };
  await signIn(page, {
    "GET /conversations": {
      conversations: [
        {
          id: "c1",
          otherMemberHandle: "maya_m",
          otherMemberDisplayName: "@maya_m",
          otherMemberAvatarCode: null,
          otherMemberTreeLevel: "Tree",
          lastMessagePreview: "Just checking in.",
          lastMessageIsMine: true,
          lastMessageHasPost: false,
          lastMessageAt: new Date().toISOString(),
          hasUnread: false,
          isMuted: false,
          isMentoring: false,
          isRequest: false,
          awaitingAcceptance: false,
        },
      ],
      totalCount: 1,
      requestCount: 0,
      page: 1,
      pageSize: 100,
    },
    "GET /conversations/c1/messages": thread,
  });
  await page.goto("/messages/c1", { waitUntil: "networkidle" });
  await expect(page.getByText("@maya_m isn't taking messages.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Edit/ })).toHaveCount(0);
});

test("the Dashboard and family space list every pending invite", async ({ page }) => {
  await signIn(
    page,
    PARTNER({ invites: [invite("i1", "sam@grove.test"), invite("i2", "alex@grove.test")] }),
  );
  for (const route of ["/dashboard", "/family"]) {
    await page.goto(route, { waitUntil: "networkidle" });
    await expect(page.getByText("sam@grove.test")).toBeVisible();
    await expect(page.getByText("alex@grove.test")).toBeVisible();
    await expect(page.getByRole("button", { name: "Resend" })).toHaveCount(2);
  }
});
