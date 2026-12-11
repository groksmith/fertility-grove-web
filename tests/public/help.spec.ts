import { expect, test } from "@playwright/test";

import { fixtures, mockApi } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// Help (PRD §4) reads its answers and the community guidelines from the API; the sitemap and
// robots.txt tell search engines what is public.

const { GUIDELINES } = fixtures;

test("Help shows the API's answers in their order, signed out", async ({ page }) => {
  await mockApi(page);
  const health = watchPageHealth(page);
  await page.goto("/help", { waitUntil: "networkidle" });
  const questions = page.locator("#faq-h ~ div summary");
  await expect(questions).toHaveText([/^Who runs Fertility Grove\?/, /^Is Fertility Grove free\?/]);
  await expect(page.getByText("How do I get an invite?")).toHaveCount(0);
  expect(health.problems).toEqual([]);
});

test("with no answers from the API, Help keeps its own, untagged", async ({ page }) => {
  await mockApi(page, { "GET /help": { crisisResources: [], answers: [] } });
  await page.goto("/help", { waitUntil: "networkidle" });
  await expect(page.locator("#faq-h ~ div summary")).toHaveCount(6);
  await expect(page.getByText("How do I get an invite?")).toBeVisible();
  await expect(page.getByText("Sample", { exact: true })).toHaveCount(0);
});

test("the community guidelines link lands on the guidelines section", async ({ page }) => {
  await mockApi(page);
  await page.goto("/help#guidelines", { waitUntil: "networkidle" });
  const section = page.locator("section#guidelines");
  await expect(section.getByRole("heading", { name: "Community guidelines" })).toBeInViewport();
  await expect(section.getByText(GUIDELINES.text)).toBeVisible();
  for (const rule of GUIDELINES.rules) await expect(section.getByText(rule.label)).toBeVisible();
});

test("robots.txt keeps member pages out and points to the sitemap", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /feed");
  expect(body).toContain("Disallow: /settings");
  expect(body).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
});

test("the sitemap lists the public pages", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const body = await response.text();
  expect(body).toMatch(/<loc>https?:\/\/[^<]+\/help<\/loc>/);
  expect(body).toMatch(/<loc>https?:\/\/[^<]+\/community<\/loc>/);
  expect(body).not.toContain("/feed");
});

test("the crisis card lists the admins' crisis resources under the 988 buttons", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/help", { waitUntil: "networkidle" });
  await expect(page.getByText("988 Suicide and Crisis Lifeline: call or text 988")).toBeVisible();
  await expect(page.getByRole("link", { name: "Call 988" })).toBeVisible();
});

test("without the API's list, the crisis card keeps its 988 line", async ({ page }) => {
  await mockApi(page, { "GET /crisis-resources": { resources: [] } });
  await page.goto("/help", { waitUntil: "networkidle" });
  await expect(page.getByText("Phone and text: 988. In an emergency, call 911.")).toBeVisible();
});
