import { expect, type Page, test } from "@playwright/test";

import { mockApi } from "../fixtures/api";

// The daily update email's per-category unsubscribe link (api-handoff, Notifications): each
// failure says what the API says, and a passing fault can be retried.

const LINK = "/email-preferences/unsubscribe?token=t-1&category=DirectMessages";

const answer = (page: Page, status: number, body: unknown) =>
  page.route("**/api/v1/notifications/unsubscribe", (route) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }),
  );

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test("a working link turns that kind of email off", async ({ page }) => {
  await answer(page, 200, { category: "DirectMessages" });
  await page.goto(LINK);
  await expect(page.getByRole("heading", { name: "You're unsubscribed" })).toBeVisible();
  await expect(page.getByText("You won't get emails about direct messages.")).toBeVisible();
});

test("an unknown link says it isn't valid, in the API's words", async ({ page }) => {
  await answer(page, 404, {
    title: "Not Found",
    status: 404,
    detail: "This unsubscribe link isn't valid.",
  });
  await page.goto(LINK);
  await expect(page.getByRole("heading", { name: "Link not valid" })).toBeVisible();
  await expect(page.getByText("This unsubscribe link isn't valid.")).toBeVisible();
});

test("too many tries asks to wait a minute and offers Try again", async ({ page }) => {
  await answer(page, 429, { error: "too_many_requests", message: "Slow down", retryAfter: 60 });
  await page.goto(LINK);
  await expect(page.getByText("Try again in a minute.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("a link with no token makes no request", async ({ page }) => {
  let called = false;
  await page.route("**/api/v1/notifications/unsubscribe", (route) => {
    called = true;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/email-preferences/unsubscribe");
  await expect(page.getByRole("heading", { name: "Link not valid" })).toBeVisible();
  expect(called).toBe(false);
});
