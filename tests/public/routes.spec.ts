import { expect, test } from "@playwright/test";

import { mockApi } from "../fixtures/api";
import { axeViolations } from "../fixtures/axe";
import { watchPageHealth } from "../fixtures/page-health";

// Every signed-out page renders, with no console error, CSP violation, uncaught exception or missing
// asset. This is the cheap net under the restructure-sensitive parts of the app: route groups, the
// public/assets/ paths and the security headers in next.config.ts.

const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/confirm-email",
  "/help",
  "/terms",
  "/privacy",
  "/community",
  "/library",
  "/accept-terms",
  "/demo",
  "/art",
];

// The API is answered by the fixtures (tests/fixtures/api.ts): the guest pages read it too.
test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

for (const route of PUBLIC_ROUTES) {
  test(`${route} renders cleanly`, async ({ page }) => {
    const health = watchPageHealth(page);
    const response = await page.goto(route, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(health.problems).toEqual([]);
  });

  // WCAG 2.2 AA on every signed-out page (PRD §21 criterion 8).
  test(`${route} passes the accessibility checks`, async ({ page }) => {
    await page.goto(route, { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("security headers are set", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("old links redirect", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/feed$/);
});

// The links the backend's emails and Stripe build (EmailTemplates.cs, StartCheckoutCommandHandler)
// land on real pages, with their query strings.
const EMAIL_LINKS: [from: string, to: string][] = [
  ["/verify-email?token=abc", "/confirm-email?token=abc"],
  ["/sign-up", "/signup"],
  ["/guidelines", "/help#guidelines"],
  ["/settings/credits", "/credits"],
  [
    "/settings/credits?purchase=p-1&checkout=done",
    "/credits/checkout?purchase=p-1&checkout=done",
  ],
  [
    "/settings/credits?purchase=p-1&checkout=cancelled",
    "/credits/checkout?purchase=p-1&checkout=cancelled",
  ],
];

for (const [from, to] of EMAIL_LINKS) {
  test(`email link ${from} lands on ${to}`, async ({ request }) => {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(to);
  });
}
