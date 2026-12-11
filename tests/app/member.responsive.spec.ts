import { expect, type Page, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";

// Responsive smoke for the member app — runs on the mobile / tablet / desktop projects. Covers the
// screens whose layout changed with the backend: the feed's side cards, the change-email row,
// mentor cards, a group page with its prototype values, and a page while it loads.

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  // Allow 1px for sub-pixel rounding.
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const route of ["/feed", "/settings", "/mentors", `/groups/${fixtures.GROUP.id}`]) {
  test(`${route} has no horizontal overflow`, async ({ page }) => {
    await signIn(page);
    await page.goto(route, { waitUntil: "networkidle" });
    await expect(page.locator("main h1").first()).toBeVisible();
    await noOverflow(page);
  });
}

test("People on your path offers Follow, Message and View on one row", async ({ page }) => {
  await signIn(page);
  await page.goto("/feed", { waitUntil: "networkidle" });
  const card = page.locator("#people");
  const message = card.getByRole("link", { name: "Message" }).first();
  await expect(message).toBeVisible();
  const follow = card.getByRole("button", { name: "Follow" }).first();
  const view = card.getByRole("link", { name: "View" }).first();
  const [f, m, v] = await Promise.all([follow, message, view].map((x) => x.boundingBox()));
  expect(f && m && v).toBeTruthy();
  // Same row: their tops line up.
  expect(Math.abs((f?.y ?? 0) - (m?.y ?? 0))).toBeLessThanOrEqual(2);
  expect(Math.abs((m?.y ?? 0) - (v?.y ?? 0))).toBeLessThanOrEqual(2);
});

test("a page shows its skeleton, not a blank screen, while it loads", async ({ page }) => {
  await signIn(page);
  // Hold every group read back so the page stays pending: the group lists (joined groups,
  // matches) would otherwise bring this group into the store first, and the page would render.
  await page.route(/\/api\/v1\/groups(\/|\?|$)/, () => {});
  await page.goto(`/groups/${fixtures.GROUP.id}`);
  await expect(page.locator("main [aria-busy='true']")).toBeVisible();
  await noOverflow(page);
});
