import { expect, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";

// Learn, the Grove Guide, credits and the family space (PRD §7a, §16–§18): FG-73 and FG-74.

const { ARTICLE_CARD, APPOINTMENT_LIST, PARTNER_LINKED, SHARED_MINE, FAMILY_NOTE } = fixtures;
const NOW = "2026-11-23T12:00:00Z";

test("an article renders its Markdown and the admins' disclaimer", async ({ page }) => {
  await signIn(page, {
    [`GET /learn/articles/${ARTICLE_CARD.id}`]: {
      ...ARTICLE_CARD,
      isPreview: false,
      joinMessage: null,
      body: "## What it is\n\nA **common** condition. See [the overview](https://example.org/endo).\n\n- Pain\n- Fatigue\n\n## Javascript\n\n[bad](javascript:alert(1))",
      sections: [
        { slug: "what-it-is", heading: "What it is" },
        { slug: "javascript", heading: "Javascript" },
      ],
      journeyStages: [],
      reviewedBy: "Dr. Sample, MD",
      sources: [],
      medicalDisclaimer: "Talk to your own clinician about your care.",
      relatedGroups: [],
      myHelpful: null,
    },
  });
  await page.goto(`/learn/${ARTICLE_CARD.id}`, { waitUntil: "networkidle" });
  const section = page.locator("section#what-it-is");
  await expect(section.locator("strong", { hasText: "common" })).toBeVisible();
  await expect(section.getByRole("link", { name: "the overview" })).toHaveAttribute(
    "href",
    "https://example.org/endo",
  );
  await expect(section.getByRole("listitem")).toHaveCount(2);
  await expect(page.locator("section#javascript").getByRole("link")).toHaveCount(0);
  await expect(page.getByText("Talk to your own clinician about your care.")).toBeVisible();
});

test("Browse by diagnosis opens that diagnosis's articles", async ({ page }) => {
  await signIn(page);
  await page.goto("/learn", { waitUntil: "networkidle" });
  const asked = page.waitForRequest(
    (r) =>
      r.url().includes("/api/v1/learn/articles?") &&
      new URL(r.url()).searchParams.get("diagnosis") === "pcos",
  );
  await page.getByRole("button", { name: "PCOS", exact: true }).click();
  await asked;
  await expect(page.getByRole("heading", { name: "Diagnosis: PCOS" })).toBeVisible();
});

test("deleting one Grove Guide chat asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/guide", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: /^Delete chat / })
    .first()
    .click();
  await expect(page.getByRole("dialog", { name: "Delete this chat?" })).toBeVisible();
});

test("purchase history shows the receipt and the tax included", async ({ page }) => {
  await signIn(page);
  await page.goto("/credits", { waitUntil: "networkidle" });
  await expect(page.getByText("Receipt FG-1001", { exact: false })).toBeVisible();
  await expect(page.getByText("incl. $0.52 tax")).toBeVisible();
});

test("a shared list shows who changed it, and its owner can restore a version", async ({
  page,
}) => {
  await signIn(page, {
    "GET /profile/me/partner": PARTNER_LINKED,
    [`GET /family/shared/${SHARED_MINE.id}`]: {
      ...SHARED_MINE,
      list: {
        appointmentType: "TestResults",
        appointmentDate: null,
        questions: [],
        history: [
          {
            id: "v1",
            savedAt: NOW,
            savedByMe: false,
            savedByFirstName: "Sam",
            restoredFromId: null,
            questions: [{ topic: "Results", text: "What does this mean?" }],
          },
        ],
      },
      journey: null,
      article: null,
      guideAnswer: null,
    },
  });
  await page.goto(`/guide/appointments/${APPOINTMENT_LIST.id}`, { waitUntil: "networkidle" });
  await expect(page.getByText(/Changed by Sam/)).toBeVisible();
  const restored = page.waitForRequest((r) =>
    r.url().endsWith(`/family/shared/${SHARED_MINE.id}/list/history/v1/restore`),
  );
  await page.getByRole("button", { name: "Restore this version" }).click();
  await restored;
});

test("a family note can be deleted after a confirm", async ({ page }) => {
  await signIn(page, { "GET /profile/me/partner": PARTNER_LINKED });
  await page.goto(`/family/notes/${FAMILY_NOTE.id}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const deleted = page.waitForRequest(
    (r) => r.method() === "DELETE" && r.url().endsWith(`/family/notes/${FAMILY_NOTE.id}`),
  );
  await page
    .getByRole("dialog", { name: "Delete this note?" })
    .getByRole("button", { name: "Delete note" })
    .click();
  await deleted;
  await expect(page).toHaveURL(/\/family$/);
});

test("the family activity pages with Show more", async ({ page }) => {
  const row = (i: number) => ({
    id: `a${i}`,
    action: "Shared",
    itemKind: "AppointmentList",
    itemId: APPOINTMENT_LIST.id,
    itemTitle: `List ${i}`,
    occurredAt: NOW,
    byMe: true,
    byFirstName: "Annie",
  });
  await signIn(page, {
    "GET /profile/me/partner": PARTNER_LINKED,
    "GET /family/activity": {
      items: Array.from({ length: 20 }, (_, i) => row(i)),
      page: 1,
      pageSize: 20,
      totalCount: 25,
    },
  });
  await page.goto("/family", { waitUntil: "networkidle" });
  const next = page.waitForRequest(
    (r) =>
      r.url().includes("/family/activity") && new URL(r.url()).searchParams.get("page") === "2",
  );
  await page.getByRole("button", { name: "Show more" }).click();
  await next;
});
