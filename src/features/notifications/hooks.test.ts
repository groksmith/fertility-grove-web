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
  it("open the Dashboard tab that lists the item the decision is about", () => {
    expect(toNotification({ ...base, postId: "p", commentId: "c" }).href).toBe(
      "/dashboard?tab=replies",
    );
    expect(toNotification({ ...base, postId: "p" }).href).toBe("/dashboard?tab=posts");
    expect(toNotification(base).href).toBe("/dashboard");
  });

  it("use the PRD's moderation wording", () => {
    expect(toNotification(base).text).toBe("About your activity on Fertility Grove");
    expect(toNotification({ ...base, kind: "AppealDecided" }).text).toBe("We reviewed your appeal");
    expect(toNotification(base).kind).toBe("safety");
  });
});
