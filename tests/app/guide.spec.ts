import { expect, type Page, type Route, test } from "@playwright/test";

import { fixtures, signIn } from "../fixtures/api";
import { watchPageHealth } from "../fixtures/page-health";

// The Grove Guide on the API (PRD §17): answers stream in as server-sent events, chats and
// appointment lists are the member's own, and every charge comes back as the new balance.

const { GUIDE_CHAT, GUIDE_EXCHANGE, GUIDE_STARTERS, APPOINTMENT_LIST, ARTICLE_CARD, GROUP } =
  fixtures;
const NEW_CHAT = "77777777-7777-4777-8777-000000000099";
const NEW_LIST = "77777777-7777-4777-8777-000000000098";

const done = (over: Record<string, unknown> = {}) => ({
  chatId: GUIDE_CHAT.id,
  exchangeId: "77777777-7777-4777-8777-000000000003",
  outcome: "Answered",
  answer: "An endometrioma is a cyst on the ovary.\n\nAsk your doctor how it affects retrieval.",
  showCrisisResources: false,
  articles: [{ id: ARTICLE_CARD.id, title: ARTICLE_CARD.title }],
  groups: [{ id: GROUP.id, name: GROUP.name }],
  creditsUsed: 1,
  balance: 48,
  isLow: false,
  label: "AI, not a doctor. Check with your doctor before acting on this.",
  ...over,
});

const sse = (events: [string, unknown][]) =>
  events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("");

/** Answer the stream endpoint; returns the request bodies it saw. */
async function streamAnswers(page: Page, answer: (route: Route) => Promise<void>) {
  const bodies: Record<string, unknown>[] = [];
  await page.route(/\/api\/v1\/guide\/questions\/stream$/, async (route) => {
    bodies.push(route.request().postDataJSON());
    await answer(route);
  });
  return bodies;
}

const ask = async (page: Page, question: string) => {
  await page.getByLabel("Your question").fill(question);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
};

test("an answer streams in with its articles, groups and cost", async ({ page }) => {
  await signIn(page);
  const health = watchPageHealth(page);
  // The saved chat grows by the new exchange once the answer is done.
  const exchanges: unknown[] = [GUIDE_EXCHANGE];
  await page.route(new RegExp(`/api/v1/guide/chats/${GUIDE_CHAT.id}$`), (route) =>
    route.fulfill({ json: { ...GUIDE_CHAT, exchanges } }),
  );
  const answer = done();
  const bodies = await streamAnswers(page, async (route) => {
    exchanges.push({
      ...answer,
      id: answer.exchangeId,
      question: "What is an endometrioma?",
      rating: null,
      ratingReason: null,
      askedAt: GUIDE_EXCHANGE.askedAt,
    });
    await route.fulfill({
      contentType: "text/event-stream",
      body: sse([
        ["delta", { text: "An endometrioma " }],
        ["delta", { text: "is a cyst on the ovary." }],
        ["done", answer],
      ]),
    });
  });
  await page.goto("/guide", { waitUntil: "networkidle" });
  // The most recent chat opens with its saved exchange.
  await expect(page.getByText("Your doctor weighs it with you.")).toBeVisible();

  await ask(page, "What is an endometrioma?");
  await expect(page.getByText("Ask your doctor how it affects retrieval.")).toBeVisible();
  expect(bodies[0]).toEqual({
    question: "What is an endometrioma?",
    chatId: GUIDE_CHAT.id,
    useProfileAnswers: true,
  });
  const turn = page.getByRole("listitem").filter({ hasText: "What is an endometrioma?" });
  await expect(turn.getByRole("link", { name: ARTICLE_CARD.title })).toHaveAttribute(
    "href",
    `/learn/${ARTICLE_CARD.id}`,
  );
  await expect(turn.getByRole("link", { name: GROUP.name, exact: true })).toBeVisible();
  await expect(turn.getByText(/1 credit used · \d+ left/)).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("a crisis question shows the crisis resources, free, with no dialog on top", async ({
  page,
}) => {
  const crisis = done({
    chatId: NEW_CHAT,
    outcome: "Crisis",
    answer: null,
    showCrisisResources: true,
    articles: [],
    groups: [],
    creditsUsed: 0,
    balance: 49,
    label: null,
  });
  await signIn(page, {
    "GET /guide/chats": [
      {
        id: NEW_CHAT,
        title: "I can't go on",
        createdAt: GUIDE_CHAT.createdAt,
        updatedAt: GUIDE_CHAT.createdAt,
      },
    ],
    [`GET /guide/chats/${NEW_CHAT}`]: {
      id: NEW_CHAT,
      title: "I can't go on",
      createdAt: GUIDE_CHAT.createdAt,
      exchanges: [
        {
          ...crisis,
          id: crisis.exchangeId,
          question: "I can't go on",
          rating: null,
          ratingReason: null,
          askedAt: GUIDE_CHAT.createdAt,
        },
      ],
    },
  });
  await streamAnswers(page, (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      headers: { "X-Show-Crisis-Resources": "true" },
      body: sse([["done", crisis]]),
    }),
  );
  await page.goto("/guide", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "New chat" }).click();
  await ask(page, "I can't go on");
  await expect(page.getByText("I'm really glad you told me.", { exact: false })).toBeVisible();
  await expect(page.getByText("No credits used. This chat stays private.")).toBeVisible();
  await expect(page.getByText(/credit used ·/)).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("out of credits opens the buy-credits notice and keeps the question", async ({ page }) => {
  await signIn(page);
  await streamAnswers(page, (route) =>
    route.fulfill({
      status: 402,
      contentType: "application/problem+json",
      body: JSON.stringify({
        title: "OUT_OF_CREDITS",
        status: 402,
        detail: "You're out of credits",
        nextRefillOn: "2027-01-08",
      }),
    }),
  );
  await page.goto("/guide", { waitUntil: "networkidle" });
  await ask(page, "What is an endometrioma?");
  await expect(page.getByText("You're out of credits.")).toBeVisible();
  await expect(page.getByLabel("Your question")).toHaveValue("What is an endometrioma?");
});

test("the API's starter questions fill a new chat", async ({ page }) => {
  await signIn(page);
  await page.goto("/guide", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "New chat" }).click();
  for (const q of GUIDE_STARTERS) await expect(page.getByRole("button", { name: q })).toBeVisible();
});

test("a low balance shows the Guide's warning, and a normal one doesn't", async ({ page }) => {
  await signIn(page, {
    "GET /credits": {
      ...fixtures.CREDITS_ME,
      freeCredits: 2,
      purchasedCredits: 0,
      balance: 2,
      isLow: true,
    },
  });
  await page.goto("/guide", { waitUntil: "networkidle" });
  const notice = page.getByText("You have 2 Grove Guide credits left.");
  await expect(notice).toBeVisible();
  await expect(
    page.getByText("Free credits refill on January 8", { exact: false }).first(),
  ).toBeVisible();

  await page.goto("/guide/appointments", { waitUntil: "networkidle" });
  await expect(page.getByText("You have 2 Grove Guide credits left.")).toBeVisible();
});

test("no low-balance warning while the API says the balance is fine", async ({ page }) => {
  await signIn(page);
  await page.goto("/guide", { waitUntil: "networkidle" });
  await expect(page.getByText(/Grove Guide credits? left\./)).toHaveCount(0);
});

test("rating an answer and deleting a chat go to the API", async ({ page }) => {
  await signIn(page);
  await page.goto("/guide", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Not helpful" }).click();
  await page.getByLabel("Tell us why").fill("Too vague");
  const rated = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith(`/guide/answers/${GUIDE_EXCHANGE.id}/rating`),
  );
  await page.getByRole("button", { name: "Send" }).click();
  expect((await rated).postDataJSON()).toEqual({ rating: "NotHelpful", reason: "Too vague" });
  await expect(page.getByText("Thanks, that helps us improve")).toBeVisible();

  const deleted = page.waitForRequest(
    (r) => r.method() === "DELETE" && r.url().endsWith(`/guide/chats/${GUIDE_CHAT.id}`),
  );
  await page.getByRole("button", { name: `Delete chat ${GUIDE_CHAT.title}` }).click();
  // Permanent, so it asks first (PRD §17 criterion 9).
  await page
    .getByRole("dialog", { name: "Delete this chat?" })
    .getByRole("button", { name: "Delete chat" })
    .click();
  await deleted;
  await expect(page.getByText("Chat deleted")).toBeVisible();
});

test("an answer can be shared with a linked partner, View only", async ({ page }) => {
  await signIn(page, { "GET /profile/me/partner": fixtures.PARTNER_LINKED });
  await page.goto("/guide", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Share with partner" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("They can read it in your family space.")).toBeVisible();
  const shared = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/family/shared"),
  );
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  expect((await shared).postDataJSON()).toEqual({
    kind: "GuideAnswer",
    itemId: GUIDE_EXCHANGE.id,
    access: "View",
    note: null,
  });
  await expect(page.getByText("Shared with Sam")).toBeVisible();
});

test("a crisis reply can't be shared", async ({ page }) => {
  await signIn(page, {
    "GET /profile/me/partner": fixtures.PARTNER_LINKED,
    [`GET /guide/chats/${GUIDE_CHAT.id}`]: {
      ...GUIDE_CHAT,
      exchanges: [{ ...GUIDE_EXCHANGE, outcome: "Crisis", showCrisisResources: true }],
    },
  });
  await page.goto("/guide", { waitUntil: "networkidle" });
  await expect(page.getByText(GUIDE_EXCHANGE.question).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Share with partner" })).toHaveCount(0);
});

test("making a list asks the Guide, saves it, and opens it", async ({ page }) => {
  const list = { ...APPOINTMENT_LIST, id: NEW_LIST, appointmentType: "EggRetrieval" };
  await signIn(page, {
    "POST /guide/appointment-questions": {
      list: { ...list, isSaved: false },
      showCrisisResources: false,
      balance: 47,
      isLow: false,
    },
    [`PUT /guide/appointment-questions/${NEW_LIST}`]: list,
    [`GET /guide/appointment-questions/${NEW_LIST}`]: list,
  });
  const health = watchPageHealth(page);
  await page.goto("/guide/appointments", { waitUntil: "networkidle" });
  await expect(page.getByText("This list uses 2 credits.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: /Test results/ })).toContainText("3 questions");

  await page.getByLabel("Appointment type").selectOption("Egg retrieval");
  const suggested = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/guide/appointment-questions"),
  );
  const saved = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith(`/guide/appointment-questions/${NEW_LIST}`),
  );
  await page.getByRole("button", { name: "Make my list" }).click();
  expect((await suggested).postDataJSON()).toMatchObject({
    appointmentType: "EggRetrieval",
    appointmentDate: null,
  });
  expect((await saved).postDataJSON().questions).toHaveLength(3);
  await expect(page).toHaveURL(new RegExp(`/guide/appointments/${NEW_LIST}$`));
  await expect(page.getByRole("heading", { name: "Egg retrieval" })).toBeVisible();
  expect(health.problems).toEqual([]);
});

test("reordering a question saves the list in the new order", async ({ page }) => {
  await signIn(page);
  await page.goto(`/guide/appointments/${APPOINTMENT_LIST.id}`, { waitUntil: "networkidle" });
  await expect(page.getByText("What do my numbers mean?")).toBeVisible();
  const saved = page.waitForRequest(
    (r) =>
      r.method() === "PUT" &&
      r.url().endsWith(`/guide/appointment-questions/${APPOINTMENT_LIST.id}`),
  );
  await page.getByRole("button", { name: "Move down" }).first().click();
  expect((await saved).postDataJSON()).toEqual({
    appointmentType: "TestResults",
    appointmentDate: "2027-01-14",
    questions: [
      { topic: "Results", text: "How do they compare with last time?" },
      { topic: "Results", text: "What do my numbers mean?" },
      { topic: "Next steps", text: "What happens next?" },
    ],
  });
});
