import { describe, expect, it } from "vitest";
import { type NotificationDto, toNotification } from "./hooks";

const base: NotificationDto = {
  id: "n-1",
  kind: "ModeratorAction",
  actorDisplayName: null,
  actorHandle: null,
  level: null,
  postId: null,
  postTitle: null,
  commentId: null,
  conversationId: null,
  moderatorActionId: "a-1",
  isRead: false,
  createdAt: "2026-11-23T12:00:00Z",
};

describe("moderation notifications", () => {
  it("open the decision page, as the decision emails do", () => {
    expect(toNotification(base).href).toBe("/moderation-actions/a-1");
    expect(toNotification({ ...base, kind: "AppealDecided" }).href).toBe("/moderation-actions/a-1");
  });

  it("without a decision id, open the Dashboard tab that lists the item", () => {
    const none = { ...base, moderatorActionId: null };
    expect(toNotification({ ...none, postId: "p", commentId: "c" }).href).toBe(
      "/dashboard?tab=replies",
    );
    expect(toNotification({ ...none, postId: "p" }).href).toBe("/dashboard?tab=posts");
    expect(toNotification(none).href).toBe("/dashboard");
  });

  it("use the PRD's moderation wording", () => {
    expect(toNotification(base).text).toBe("About your activity on Fertility Grove");
    expect(toNotification({ ...base, kind: "AppealDecided" }).text).toBe("We reviewed your appeal");
    expect(toNotification(base).kind).toBe("safety");
  });
});

describe("family and credits notifications", () => {
  it("say what the partner shared and open the family space", () => {
    const n = toNotification({ ...base, kind: "FamilyItemShared", actorDisplayName: "Sam" });
    expect(n).toMatchObject({
      kind: "family",
      text: "Sam shared something with you in your family space",
      href: "/family",
    });
  });

  it("warn about low credits and open the credits page", () => {
    expect(toNotification({ ...base, kind: "CreditsLow" })).toMatchObject({
      kind: "credits",
      text: "Your Grove Guide credits are running low",
      href: "/credits",
    });
  });

  it("still show an unknown kind as a generic row", () => {
    expect(toNotification({ ...base, kind: "SomethingNew" }).text).toBe(
      "Something new in the grove",
    );
  });
});
