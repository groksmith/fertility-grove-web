import { describe, expect, it } from "vitest";
import { signedOut } from "@/lib/mock-server";
import type { Notification } from "@/types/domain";
import { partnerEndedNotice } from "./selectors";

const row = (source: string, text: string): Notification => ({
  id: source,
  kind: "partner",
  text,
  href: "/family",
  minutesAgo: 1,
  read: false,
  source,
});

describe("partnerEndedNotice", () => {
  it("shows the newest unlink, block or partner-left notification while unlinked", () => {
    const s = {
      ...signedOut(),
      notifications: [row("FollowedYou", "x"), row("PartnerLeft", "Your partner has left")],
    };
    expect(partnerEndedNotice(s)).toBe("Your partner has left");
  });

  it("says nothing while linked, or with no such notification", () => {
    const linked = {
      ...signedOut(),
      partner: { linked: true, firstName: "Sam", showsBadge: false },
      notifications: [row("PartnerUnlinked", "Sam unlinked your accounts")],
    };
    expect(partnerEndedNotice(linked)).toBeUndefined();
    expect(partnerEndedNotice(signedOut())).toBeUndefined();
  });
});
