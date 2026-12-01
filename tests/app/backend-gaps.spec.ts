import { expect, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// Pieces the backend doesn't send yet show the prototype's value, marked as a sample
// (lib/api/prototype-fill.ts), and what it does send is used as is.

const GROUP_PATH = `GET /groups/${fixtures.GROUP.id}`;

test("a group page fills 'Who it's for' from the prototype and uses what the API sends", async ({
  page,
}) => {
  const health = watchPageHealth(page);
  await signIn(page, {
    [GROUP_PATH]: {
      ...fixtures.GROUP,
      posterAvatars: [{ avatarCode: "avatar_03" }, { avatarCode: null }],
    },
  });
  await page.goto(`/groups/${fixtures.GROUP.id}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Endometriosis", level: 1 })).toBeVisible();
  await expect(page.getByText("4 posts this week")).toBeVisible();
  // The API's weekly count is real: no sample mark on it.
  await expect(page.getByTitle(/^Sample content/).filter({ hasText: "this week" })).toHaveCount(0);
  const whoFor = page.getByRole("complementary").filter({ hasText: "Who it's for" });
  await expect(page.getByRole("heading", { name: "Who it's for" })).toBeVisible();
  await expect(page.getByText("Anyone with diagnosed or suspected endometriosis.")).toBeVisible();
  await expect(whoFor.getByText("Sample", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Group rules" })).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("the groups list shows the prototype's weekly count, marked, when it isn't given", async ({
  page,
}) => {
  const { postsThisWeek: _, ...withoutCount } = fixtures.GROUP;
  await signIn(page, { "GET /groups": { groups: [withoutCount] } });
  await page.goto("/groups", { waitUntil: "networkidle" });
  await expect(page.getByText("120 members").first()).toBeVisible();
  const weekly = page.getByText(/posts? this week/);
  await expect(weekly).toHaveCount(1);
  await expect(weekly).toHaveAttribute("title", /^Sample content/);
});
