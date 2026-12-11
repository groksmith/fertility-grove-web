import { expect, type Request, test } from "@playwright/test";

import { mockApi } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// The /demo personas run offline on the prototype's sample data: no account, no API calls for
// anything a member does, and every flow works as it did before the backend was connected.

function memberCalls(page: import("@playwright/test").Page) {
  const calls: Request[] = [];
  page.on("request", (r) => {
    const url = r.url();
    // Visitor reads (the public library and feed) may still go out; nothing member-only may.
    if (url.includes("/api/v1/") && !/\/api\/v1\/(public|learn\/articles|auth\/sign-up-status)/.test(url)) {
      calls.push(r);
    }
  });
  return calls;
}

test("Annie's demo is filled and saves without the API", async ({ page, isMobile }) => {
  const health = watchPageHealth(page);
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Annie, six weeks in/ }).click();
  await page.waitForURL("**/feed");
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByText("People on your path")).toBeVisible();

  await page.goto("/learn", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Recommended for you" })).toBeVisible();
  await expect(page.getByText("Sample", { exact: true })).toHaveCount(0);

  await page.goto("/settings#looking", { waitUntil: "networkidle" });
  await page.getByText("A safe place to vent", { exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Saved\. Your suggestions will refresh/)).toBeVisible();
  // The section list sits beside the open section on wider screens; a phone shows one or the other.
  if (!isMobile) await expect(page.getByRole("link", { name: /Prototype tools/ })).toBeVisible();

  expect(calls.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
  expect(health.problems).toEqual([]);
});

test("the invited partner sees Annie's invite, not an expired one", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /An invited partner/ }).click();
  await page.waitForURL("**/partner-invite/demo");
  await expect(page.getByRole("heading", { name: "Annie invited you" })).toBeVisible();
  expect(calls.map((r) => r.url())).toEqual([]);
});

test("a new member signs up and starts onboarding without an account", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /A new member/ }).click();
  await page.waitForURL("**/signup");
  await page.getByLabel("Email").fill("new.member@grove.test");
  await page.getByLabel("Password", { exact: true }).fill("sunlight-demo-1");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: /Create account|Sign up/ }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL("**/onboarding/1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(calls.map((r) => r.url())).toEqual([]);
});

test("in the demo, reports, appeals and the suspension screen stay offline", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Annie, six weeks in/ }).click();
  await page.waitForURL("**/feed");

  // Report the first post in the feed.
  await page.getByRole("article").first().getByRole("button", { name: /options/i }).click();
  await page.getByRole("menuitem", { name: "Report post" }).click();
  await page.getByText("Off topic").click();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();

  // Appeal Annie's removed reply.
  await page.goto("/dashboard?tab=replies", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Appeal", exact: true }).first().click();
  await page.getByLabel("Why this should be reviewed again").fill("It was meant to help.");
  await page.getByRole("button", { name: "Send appeal" }).click();
  await expect(page.getByText("Appeal sent.", { exact: false }).first()).toBeVisible();

  // Simulate a suspension, then appeal it.
  await page.goto("/settings#prototype", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Simulate a suspension" }).click();
  await page.waitForURL("**/suspended");
  await page.getByLabel("Why this should be reviewed again").fill("Please look again.");
  await page.getByRole("button", { name: "Send appeal" }).click();
  await expect(page.getByText("We have your appeal.", { exact: false })).toBeVisible();

  expect(calls.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
});

test("the demo checkout is the prototype's stand-in and buys offline", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Annie, six weeks in/ }).click();
  await page.waitForURL("**/feed");
  await page.goto("/credits/checkout?pack=sprout", { waitUntil: "networkidle" });
  await expect(page.getByText("Demo checkout. No card is charged.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Simulate a failed payment" })).toBeVisible();
  await page.getByRole("button", { name: /^Pay / }).click();
  await expect(page.getByRole("heading", { name: "25 credits added" })).toBeVisible();
  expect(calls.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
});

test("in the demo, the Grove Guide answers and makes lists offline", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Annie, six weeks in/ }).click();
  await page.waitForURL("**/feed");

  await page.goto("/guide", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "New chat" }).click();
  await page.getByLabel("Your question").fill("What should I ask about an endometrioma?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText(/credit used · \d+ left/).first()).toBeVisible();

  await page.goto("/guide/appointments", { waitUntil: "networkidle" });
  await page.getByLabel("Appointment type").selectOption("Test results");
  await page.getByRole("button", { name: "Make my list" }).click();
  await page.waitForURL(/\/guide\/appointments\/al-/);
  await expect(page.getByRole("heading", { name: "Test results" })).toBeVisible();
  expect(calls.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
});

test("in the demo, the family space shares and keeps notes offline", async ({ page }) => {
  await mockApi(page);
  const calls = memberCalls(page);
  await page.goto("/demo", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Annie, six weeks in/ }).click();
  await page.waitForURL("**/feed");
  await page.goto("/family", { waitUntil: "networkidle" });
  // The demo's partner: invite, then the prototype's stand-in acceptance.
  await page.getByLabel("Partner's email").fill("sam@grove.test");
  await page.getByRole("button", { name: "Send invite" }).click();
  await page.getByRole("button", { name: "Simulate acceptance" }).click();
  await page.getByRole("button", { name: "New family note" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Our plan");
  await dialog.getByLabel("Note").fill("Call the clinic on Monday.");
  await dialog.getByRole("button", { name: "Save note" }).click();
  await page.waitForURL(/\/family\/notes\/fn-/);
  await expect(page.getByRole("heading", { name: "Our plan" })).toBeVisible();
  expect(calls.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
});
