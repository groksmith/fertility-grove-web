import { expect, type Page, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// Moderation on the API (PRD §19): reports, appeals of a removal, and the suspension screen.

const ACTION = fixtures.MODERATOR_ACTION;
const ACTION_ID = ACTION.actionId;

const ME = {
  id: "55555555-5555-4555-8555-555555555555",
  email: "annie.m@grove.test",
  pendingEmail: null,
  isEmailConfirmed: true,
  createdAt: "2026-10-08T09:00:00Z",
  mustAcceptTerms: false,
  termsVersion: "2026-11-01",
};

const writeTo = (page: Page, path: string) =>
  page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith(`/api/v1${path}`));

test("reporting a post sends the reason as its guideline code", async ({ page }) => {
  await signIn(page);
  const health = watchPageHealth(page);
  await page.goto(`/posts/${fixtures.POST.id}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Post options" }).click();
  await page.getByRole("menuitem", { name: "Report post" }).click();
  await page.getByText("Harassment or bullying").click();
  const report = writeTo(page, `/posts/${fixtures.POST.id}/reports`);
  await page.getByRole("button", { name: "Send report" }).click();
  expect((await report).postDataJSON()).toMatchObject({ reasonCode: "be_kind", alsoBlock: false });
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("reporting a profile with Also block blocks them in the same request", async ({ page }) => {
  const handle = fixtures.MEMBER_PROFILE.handle;
  let blocked = false;
  await signIn(page, { [`GET /members/${handle}`]: fixtures.MEMBER_PROFILE });
  // After the report, the API lists them as blocked.
  await page.route("**/api/v1/profile/me/blocked", (route) =>
    route.fulfill({
      json: {
        members: blocked
          ? [
              {
                memberId: "77777777-7777-4777-8777-777777777777",
                handle,
                displayName: `@${handle}`,
                avatarCode: null,
                treeLevel: "Tree",
              },
            ]
          : [],
      },
    }),
  );
  await page.goto(`/u/${handle}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Profile options" }).click();
  await page.getByRole("menuitem", { name: "Report profile" }).click();
  await page.getByText("Spam or selling").click();
  await page.getByText("Also block this member").click();
  const report = writeTo(page, `/members/${handle}/reports`);
  blocked = true;
  await page.getByRole("button", { name: "Send report" }).click();
  expect((await report).postDataJSON()).toMatchObject({
    reasonCode: "no_selling",
    alsoBlock: true,
  });
  // The block lands: the profile closes behind the report (as in the prototype), and stays closed
  // once the session reloads the blocked list.
  await expect(page.getByRole("button", { name: "Follow" })).toBeHidden();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Follow" })).toBeHidden();
});

test("a removed post is appealed against its moderator decision", async ({ page }) => {
  await signIn(page, {
    "GET /profile/me/posts": {
      posts: [{ ...fixtures.POST, isMine: true, status: "Removed", removalActionId: ACTION_ID }],
      totalCount: 1,
      page: 1,
      pageSize: 20,
    },
  });
  await page.goto("/dashboard?tab=posts", { waitUntil: "networkidle" });
  await expect(page.getByText("Removed by a moderator")).toBeVisible();
  await page.getByRole("button", { name: "Appeal", exact: true }).click();
  await page.getByLabel("Why this should be reviewed again").fill("It was a kind question.");
  const appeal = writeTo(page, `/moderation-actions/${ACTION_ID}/appeal`);
  await page.getByRole("button", { name: "Send appeal" }).click();
  expect((await appeal).postDataJSON()).toMatchObject({ reason: "It was a kind question." });
  await expect(page.getByText("Appeal sent.", { exact: false }).first()).toBeVisible();
});

test("a suspended member sees only the suspension screen, and can appeal", async ({ page }) => {
  await signIn(page, {
    "GET /auth/me": { ...ME, isSuspended: true },
    "GET /account/suspension": {
      isSuspended: true,
      suspendedUntil: "2026-12-30T12:00:00Z",
      isPermanent: false,
      guideline: "be_kind",
      note: null,
      actionId: ACTION_ID,
      isDeletionPending: false,
    },
    [`GET /moderation-actions/${ACTION_ID}`]: { ...ACTION, action: "Suspend", contentKind: null },
  });
  await page.goto("/feed", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/suspended$/);
  await expect(page.getByText("Be kind. No harassment or bullying")).toBeVisible();
  await expect(page.getByText("December 30, 2026")).toBeVisible();
  await page.getByLabel("Why this should be reviewed again").fill("Please look again.");
  const appeal = writeTo(page, `/moderation-actions/${ACTION_ID}/appeal`);
  await page.getByRole("button", { name: "Send appeal" }).click();
  expect((await appeal).postDataJSON()).toMatchObject({ reason: "Please look again." });
  await expect(page.getByText("We have your appeal.", { exact: false })).toBeVisible();
});

// The decision page every decision email and notification opens (PRD §15a, §19).
const DECISION = `/moderation-actions/${ACTION_ID}`;

test("the decision page says what happened, the guideline, and takes an appeal", async ({
  page,
}) => {
  await signIn(page);
  let appealed = false;
  await page.route(`**/api/v1${DECISION}`, (route) =>
    route.fulfill({
      json: appealed
        ? {
            ...ACTION,
            canAppeal: false,
            appeal: {
              status: "Open",
              reason: "It was a kind question.",
              createdAt: ACTION.createdAt,
              decidedAt: null,
              decisionNote: null,
            },
          }
        : ACTION,
    }),
  );
  const health = watchPageHealth(page);
  await page.goto(DECISION, { waitUntil: "networkidle" });
  await expect(
    page.getByText("Our team removed one of your posts", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("Be kind. No harassment or bullying")).toBeVisible();
  await page.getByLabel("Why this should be reviewed again").fill("It was a kind question.");
  const appeal = writeTo(page, `${DECISION}/appeal`);
  appealed = true;
  await page.getByRole("button", { name: "Send appeal" }).click();
  expect((await appeal).postDataJSON()).toMatchObject({ reason: "It was a kind question." });
  await expect(page.getByText("We have your appeal.", { exact: false })).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("a decided appeal shows the outcome and the team's note", async ({ page }) => {
  await signIn(page, {
    [`GET ${DECISION}`]: {
      ...ACTION,
      canAppeal: false,
      appeal: {
        status: "Reversed",
        reason: "Please look again.",
        createdAt: ACTION.createdAt,
        decidedAt: ACTION.createdAt,
        decisionNote: "Thanks for explaining. Your post is back.",
      },
    },
  });
  await page.goto(DECISION, { waitUntil: "networkidle" });
  await expect(page.getByText("We looked again and reversed our decision.")).toBeVisible();
  await expect(page.getByText("Thanks for explaining. Your post is back.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send appeal" })).toHaveCount(0);
});

test("past the 14 days, the decision page says it can no longer be appealed", async ({ page }) => {
  await signIn(page, { [`GET ${DECISION}`]: { ...ACTION, canAppeal: false } });
  await page.goto(DECISION, { waitUntil: "networkidle" });
  await expect(
    page.getByText("Appeals can be sent within 14 days of a decision.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Send appeal" })).toHaveCount(0);
});

test("a decision that isn't the member's shows the API's message", async ({ page }) => {
  await signIn(page);
  await page.route(`**/api/v1${DECISION}`, (route) =>
    route.fulfill({
      status: 404,
      contentType: "application/problem+json",
      body: JSON.stringify({
        title: "Not Found",
        status: 404,
        detail: "This decision isn't available.",
      }),
    }),
  );
  await page.goto(DECISION, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "This decision isn't available" })).toBeVisible();
});

test("a suspended member can open their decision page", async ({ page }) => {
  await signIn(page, {
    "GET /auth/me": { ...ME, isSuspended: true },
    "GET /account/suspension": {
      isSuspended: true,
      suspendedUntil: null,
      isPermanent: true,
      guideline: "be_kind",
      note: null,
      actionId: ACTION_ID,
      isDeletionPending: false,
    },
    [`GET ${DECISION}`]: { ...ACTION, action: "Suspend", contentKind: null },
  });
  await page.goto("/suspended", { waitUntil: "networkidle" });
  await expect(page.getByText("paused your account permanently", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "See the decision" }).click();
  await expect(page).toHaveURL(new RegExp(`${DECISION}$`));
  await expect(page.getByRole("heading", { name: "Your account is paused" })).toBeVisible();
});
