import { expect, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";

// Onboarding from the API and personalisation (PRD §5, §6, §11, §13): FG-67 and FG-79.

const PARTNERS = "66666666-6666-4666-8666-666666666666";

const onboardingAt = (nextStep: number, extra: Record<string, unknown> = {}) => ({
  "GET /onboarding": {
    ...fixtures.PROFILE,
    status: "InProgress",
    nextStep,
    isLinkedPartner: false,
    preselectedJourneyStages: [],
    preselectedLookingFor: [],
    suggestedCommunityId: null,
    communityId: null,
    ...extra,
  },
});

test("screen 5 preselects the community the API suggests", async ({ page }) => {
  await signIn(page, onboardingAt(5, { suggestedCommunityId: PARTNERS }));
  await page.goto("/onboarding/5", { waitUntil: "networkidle" });
  const partners = page.getByRole("radio", { name: /Partners & Men's Community/ });
  await expect(partners).toBeChecked();
  await expect(page.getByText("Suggested for you")).toHaveCount(1);
});

test("screen 6 leaves a taken handle to the API for a real member", async ({ page }) => {
  await signIn(page, onboardingAt(6));
  await page.goto("/onboarding/6", { waitUntil: "networkidle" });
  await page.getByLabel("Handle", { exact: true }).fill("hopeful_annie");
  await expect(page.getByText("That handle is taken. Try another one.")).toHaveCount(0);
});

test("screen 8 reads first with the API's reasons and its Guide starters, and sends the invite note", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/onboarding/8?preview=1", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Read first" })).toBeVisible();
  const readFirst = page.getByRole("region", { name: "Read first" });
  await expect(readFirst.getByText(/^Matched on endometriosis/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "What does my AMH number mean?" }),
  ).toBeVisible();
  await expect(page.getByLabel("Personal note")).toBeVisible();
});

test("How others see me shows the profile view with the following count", async ({ page }) => {
  await signIn(page);
  await page.goto("/dashboard", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "How others see me" }).click();
  await expect(page.getByText("This is how other members see your profile.")).toBeVisible();
  await expect(page.getByText(/1\s+following/)).toBeVisible();
  // One h1 on the page: the Dashboard's.
  await expect(page.locator("h1")).toHaveCount(1);
});

test("the Replies tab names the group with the PRD's leading In", async ({ page }) => {
  await signIn(page, {
    "GET /profile/me/replies": {
      replies: [
        {
          commentId: "c1",
          postId: fixtures.POST.id,
          postTitle: fixtures.POST.title,
          groupId: fixtures.GROUP.id,
          groupName: "Endometriosis",
          body: "Thinking of you.",
          score: 0,
          isEdited: false,
          status: "Published",
          createdAt: "2026-12-01T10:00:00Z",
          removalActionId: null,
        },
      ],
      page: 1,
      pageSize: 20,
      totalCount: 1,
    },
  });
  await page.goto("/dashboard?tab=replies", { waitUntil: "networkidle" });
  await expect(page.getByText(/In Endometriosis ·/)).toBeVisible();
});
