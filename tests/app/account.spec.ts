import { expect, test } from "@playwright/test";

import { fixtures, mockApi, signIn } from "../fixtures/api";

// Sign-in, account and unsaved changes (PRD §4, §5): FG-66 and FG-78.

const ME = {
  id: "55555555-5555-4555-8555-555555555555",
  email: "annie.m@grove.test",
  pendingEmail: null,
  isEmailConfirmed: true,
  createdAt: "2026-10-08T09:00:00Z",
  mustAcceptTerms: false,
  termsVersion: "2026-11-01",
  isSuspended: false,
};

const midOnboarding = {
  "GET /onboarding": {
    ...fixtures.PROFILE,
    status: "InProgress",
    nextStep: 3,
    isLinkedPartner: false,
    preselectedJourneyStages: [],
    preselectedLookingFor: [],
    suggestedCommunityId: null,
  },
};

test("a member mid-onboarding is sent back to it from the landing and community pages", async ({
  page,
}) => {
  await signIn(page, midOnboarding);
  await page.goto("/");
  await expect(page).toHaveURL(/\/onboarding\/3$/);
  await page.goto("/community");
  await expect(page).toHaveURL(/\/onboarding\/3$/);
});

test("help stays open to a member mid-onboarding", async ({ page }) => {
  await signIn(page, midOnboarding);
  await page.goto("/help", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/help$/);
});

test("an expired confirmation link asks for the email when nothing knows it", async ({ page }) => {
  await mockApi(page);
  await page.route(/\/api\/v1\/auth\/verify-email$/, (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/problem+json",
      body: JSON.stringify({ title: "Bad Request", status: 400, detail: "This link has expired." }),
    }),
  );
  await page.goto("/confirm-email?token=old");
  await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
  await page.getByRole("button", { name: "Send a new link" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await page.getByLabel("Email").fill("New.Person@Grove.test ");
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/v1/auth/resend-verification"));
  await page.getByRole("button", { name: "Send a new link" }).click();
  expect((await sent).postDataJSON()).toEqual({ email: "new.person@grove.test" });
  await expect(page.getByRole("status")).toContainText(
    "We sent a new link to New.Person@Grove.test",
  );
});

test("Settings shows the email waiting for confirmation and holds the password form", async ({
  page,
}) => {
  await signIn(page, { "GET /auth/me": { ...ME, pendingEmail: "annie.new@grove.test" } });
  await page.goto("/settings", { waitUntil: "networkidle" });
  await expect(page.getByText("Waiting for you to confirm annie.new@grove.test")).toBeVisible();
  await expect(page.getByLabel("New password", { exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Change password" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "reset it by email" })).toHaveAttribute(
    "href",
    "/forgot-password",
  );
});

test("Save and leave waits for the save and stays when the API refuses it", async ({ page }) => {
  await signIn(page);
  let answer = 422;
  await page.route(/\/api\/v1\/auth\/account$/, (route) =>
    answer === 422
      ? route.fulfill({
          status: 422,
          contentType: "application/problem+json",
          body: JSON.stringify({
            title: "One or more validation errors occurred.",
            status: 422,
            errors: { CurrentPassword: ["That password isn't right."] },
          }),
        })
      : route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ email: ME.email, pendingEmail: "annie.new@grove.test" }),
        }),
  );
  await page.goto("/settings", { waitUntil: "networkidle" });
  await page.getByLabel("New email").fill("annie.new@grove.test");
  await page.getByLabel("Current password").first().fill("wrong-password");
  await page.getByRole("link", { name: "Messages" }).first().click();
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(page.getByText("That password isn't right.")).toBeVisible();
  await expect(page).toHaveURL(/\/settings/);

  answer = 200;
  await page.getByRole("link", { name: "Messages" }).first().click();
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(page).toHaveURL(/\/messages/);
});

test("Settings' Sign out asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings", { waitUntil: "networkidle" });
  await page.locator("#account").getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Sign out of Fertility Grove?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/settings/);
});
