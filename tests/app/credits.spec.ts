import { expect, type Page, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// AI credits on the API (PRD §18): balance, packs and history from GET /credits, and buying a pack
// through Stripe's hosted checkout, confirmed when Stripe sends the member back.

const { CREDITS_ME, PURCHASE } = fixtures;
const MEADOW = CREDITS_ME.packs[1]!;
const STRIPE = "https://checkout.stripe.test/c/pay/cs_test_1";

const confirmCall = (page: Page) =>
  page.waitForRequest(
    (r) => r.method() === "POST" && /\/credits\/purchases\/[^/]+\/confirm$/.test(r.url()),
  );

test("the credits page shows the API's balance, packs and history", async ({ page }) => {
  await signIn(page);
  const health = watchPageHealth(page);
  await page.goto("/credits", { waitUntil: "networkidle" });
  await expect(page.getByText("49 credits left", { exact: false })).toBeVisible();
  await expect(page.getByText("January 8", { exact: false }).first()).toBeVisible();
  for (const pack of CREDITS_ME.packs) {
    await expect(page.getByRole("link", { name: `Choose ${pack.name}` })).toBeVisible();
  }
  await expect(page.getByText(`${PURCHASE.packName} · ${PURCHASE.credits} credits`)).toBeVisible();
  await expect(page.getByText("Sample prices", { exact: false })).toHaveCount(0);
  expect(health.problems).toEqual([]);
});

test("Pay opens Stripe's checkout for the chosen pack, with no demo parts", async ({ page }) => {
  await signIn(page, {
    "POST /credits/checkout": { purchaseId: PURCHASE.id, checkoutUrl: STRIPE },
  });
  await page.route("https://checkout.stripe.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Stripe test checkout</h1>" }),
  );
  await page.goto(`/credits/checkout?pack=${MEADOW.id}`, { waitUntil: "networkidle" });
  await expect(page.getByText("Demo checkout", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Simulate a failed payment" })).toHaveCount(0);
  await expect(page.getByLabel("Email for receipt")).toHaveCount(0);
  const checkout = page.waitForRequest((r) => r.url().endsWith("/api/v1/credits/checkout"));
  await page.getByRole("button", { name: `Pay $${MEADOW.price}` }).click();
  expect((await checkout).postDataJSON()).toEqual({ packId: MEADOW.id });
  await expect(page).toHaveURL(STRIPE);
});

test("back from Stripe, a paid purchase shows the credits added", async ({ page }) => {
  await signIn(page, {
    [`POST /credits/purchases/${PURCHASE.id}/confirm`]: {
      purchaseId: PURCHASE.id,
      status: "Paid",
      credits: 40,
      balance: 89,
      message: null,
    },
  });
  const confirm = confirmCall(page);
  await page.goto(`/credits/checkout?purchase=${PURCHASE.id}`);
  await confirm;
  await expect(page.getByRole("heading", { name: "40 credits added" })).toBeVisible();
  await expect(page.getByText("You now have 89 credits", { exact: false })).toBeVisible();
});

test("back from Stripe, a failed payment says so and adds nothing", async ({ page }) => {
  await signIn(page, {
    [`POST /credits/purchases/${PURCHASE.id}/confirm`]: {
      purchaseId: PURCHASE.id,
      status: "Failed",
      credits: 0,
      balance: 49,
      message: null,
    },
  });
  await page.goto(`/credits/checkout?purchase=${PURCHASE.id}`);
  await expect(page.getByText("Your payment didn't go through", { exact: false })).toBeVisible();
});

test("Stripe's cancel link lands on checkout, confirms nothing and says so", async ({ page }) => {
  await signIn(page);
  let confirmed = false;
  page.on("request", (r) => {
    if (/\/credits\/purchases\/[^/]+\/confirm$/.test(r.url())) confirmed = true;
  });
  await page.goto(`/settings/credits?purchase=${PURCHASE.id}&checkout=cancelled`, {
    waitUntil: "networkidle",
  });
  await expect(page).toHaveURL(/\/credits\/checkout\?/);
  await expect(page.getByText("You cancelled the payment", { exact: false })).toBeVisible();
  expect(confirmed).toBe(false);
});

test("the data-ready email link opens the Data section of Settings", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings/data");
  await expect(page).toHaveURL(/\/settings#data$/);
});

test("the daily pack limit shows the API's message", async ({ page }) => {
  await signIn(page);
  const limit = "You've reached today's limit of 5 credit packs. Try again tomorrow.";
  await page.route("**/api/v1/credits/checkout", (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/problem+json",
      body: JSON.stringify({ title: "Too Many Requests", status: 429, detail: limit }),
    }),
  );
  await page.goto("/credits/checkout", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page.getByText(limit)).toBeVisible();
});
