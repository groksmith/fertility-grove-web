import { expect, type Page, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// The family space on the API (PRD §7a): items each partner shares with View or Edit access,
// family notes with their versions, and the activity list.

const {
  APPOINTMENT_LIST,
  FAMILY_NOTE,
  PARTNER_LINKED,
  SHARED_MINE,
  SHARED_PARTNER,
  SHARED_PARTNER_DETAIL,
} = fixtures;
const LINKED = { "GET /profile/me/partner": PARTNER_LINKED };

const request = (page: Page, method: string, path: string) =>
  page.waitForRequest((r) => r.method() === method && r.url().endsWith(path));

test("the family space shows shared items, notes and activity from the API", async ({ page }) => {
  await signIn(page, LINKED);
  const health = watchPageHealth(page);
  await page.goto("/family", { waitUntil: "networkidle" });
  const shared = page.getByRole("region", { name: "Shared between you" });
  await expect(page.getByRole("link", { name: SHARED_MINE.title })).toBeVisible();
  await expect(page.getByRole("link", { name: SHARED_PARTNER.title })).toHaveAttribute(
    "href",
    `/guide/appointments/${SHARED_PARTNER.itemId}?shared=${SHARED_PARTNER.id}`,
  );
  await expect(page.getByText("shared by Sam · View only · “For Thursday”")).toBeVisible();
  await expect(page.getByRole("link", { name: FAMILY_NOTE.title })).toBeVisible();
  await expect(page.getByText(`Sam shared ${SHARED_PARTNER.title}`).first()).toBeVisible();
  await expect(shared).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("sharing a list, changing its access and stopping go to the API", async ({ page }) => {
  await signIn(page, LINKED);
  await page.goto("/family", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Share something" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("What to share").selectOption({ label: "Test results questions" });
  await dialog.getByText("Edit", { exact: true }).click();
  await dialog.getByLabel("Note").fill("For Friday");
  const shared = request(page, "POST", "/family/shared");
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  expect((await shared).postDataJSON()).toEqual({
    kind: "AppointmentList",
    itemId: APPOINTMENT_LIST.id,
    access: "Edit",
    note: "For Friday",
  });
  await expect(page.getByText("Shared with Sam")).toBeVisible();

  const changed = request(page, "PUT", `/family/shared/${SHARED_MINE.id}`);
  await page.getByLabel("Access").selectOption("edit");
  expect((await changed).postDataJSON()).toMatchObject({ access: "Edit" });

  const stopped = request(page, "DELETE", `/family/shared/${SHARED_MINE.id}`);
  await page.getByRole("button", { name: "Stop sharing" }).click();
  await stopped;
  await expect(page.getByText("Stopped sharing")).toBeVisible();
});

test("a family note is written, edited and restored through the API", async ({ page }) => {
  await signIn(page, {
    ...LINKED,
    "POST /family/notes": { id: FAMILY_NOTE.id },
  });
  await page.goto("/family", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "New family note" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Clinic questions");
  await dialog.getByLabel("Note").fill("Ask about the transfer date.");
  const created = request(page, "POST", "/family/notes");
  await dialog.getByRole("button", { name: "Save note" }).click();
  expect((await created).postDataJSON()).toEqual({
    title: "Clinic questions",
    body: "Ask about the transfer date.",
  });
  await page.waitForURL(`**/family/notes/${FAMILY_NOTE.id}`);
  await expect(page.getByText("Last edited by Sam", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Note").fill("Ask about the transfer date and the meds.");
  const edited = request(page, "PUT", `/family/notes/${FAMILY_NOTE.id}`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await edited).postDataJSON()).toMatchObject({
    title: "Clinic questions",
    body: "Ask about the transfer date and the meds.",
  });

  const version = FAMILY_NOTE.history[0]!;
  const restored = request(
    page,
    "POST",
    `/family/notes/${FAMILY_NOTE.id}/history/${version.id}/restore`,
  );
  await page.getByRole("button", { name: "Restore this version" }).click();
  await restored;
  await expect(page.getByText("Earlier version restored")).toBeVisible();
});

test("a list the partner shares View only opens read-only", async ({ page }) => {
  await signIn(page, LINKED);
  await page.goto(`/guide/appointments/${SHARED_PARTNER.itemId}?shared=${SHARED_PARTNER.id}`, {
    waitUntil: "networkidle",
  });
  await expect(page.getByRole("heading", { name: "Egg retrieval" })).toBeVisible();
  await expect(page.getByText("How long does retrieval take?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  for (const name of [
    "Move up",
    "Edit question",
    "Add a question",
    "Delete list",
    "Share with partner",
  ]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
});

test("a list the partner shares with Edit saves through the share", async ({ page }) => {
  await signIn(page, {
    ...LINKED,
    [`GET /family/shared/${SHARED_PARTNER.id}`]: {
      ...SHARED_PARTNER_DETAIL,
      access: "Edit",
      canEdit: true,
    },
    [`PUT /family/shared/${SHARED_PARTNER.id}/list`]: SHARED_PARTNER_DETAIL.list,
  });
  await page.goto(`/guide/appointments/${SHARED_PARTNER.itemId}?shared=${SHARED_PARTNER.id}`, {
    waitUntil: "networkidle",
  });
  const saved = request(page, "PUT", `/family/shared/${SHARED_PARTNER.id}/list`);
  await page.getByRole("button", { name: "Move down" }).first().click();
  expect((await saved).postDataJSON()).toMatchObject({
    appointmentType: "EggRetrieval",
    appointmentDate: "2027-01-20",
    questions: [
      { topic: "After", text: "When will we hear how many eggs?" },
      { topic: "The day", text: "How long does retrieval take?" },
    ],
  });
  await expect(page.getByRole("button", { name: "Delete list" })).toHaveCount(0);
});
