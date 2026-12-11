/* Derived views the screens read: pure functions of the cached state. */

import type { State } from "@/lib/mock-server";

/** The bell number: the API's unread count once polled, else what the loaded list says. */
export const unreadNotifications = (s: State) =>
  s.unreadNotificationCount ?? s.notifications.filter((n) => !n.read).length;

const PARTNER_ENDED = new Set(["PartnerUnlinked", "PartnerBlockedYou", "PartnerLeft"]);

/** The family space's in-page notice once the link has ended (PRD §7 criterion 9): the newest
    unlink, block or partner-left notification while no partner is linked. The demo sets its own. */
export function partnerEndedNotice(s: State): string | undefined {
  if (s.partner.linked) return undefined;
  return (
    s.partner.notice ?? s.notifications.find((n) => n.source && PARTNER_ENDED.has(n.source))?.text
  );
}
