# Questions for the Product Owner

**For:** the Product Owner. Every question is written in everyday words: what happens, what the spec
says, what the app does today, and the choices. There are no codes or technical references. Those
belong in the backend's Jira tasks. Rules: `.claude/skills/handoff-docs/SKILL.md`.

The product spec answers almost everything. The questions below are the few places where it
doesn't, where it says two different things, or where the app already behaves differently from what
it says. Each one says what happens today and what we need decided.

Once a question is answered **and** the app has been updated to match, it is removed from this list.
When an answer needs backend work first, that work is tracked in the backend's Jira task and the
question is removed here.

The next new question is **Q5**.

---

## Q1 — What a member sees when their card payment is still going through

**The situation:** a member buys a credit pack. They pay on the payment provider's secure page and
are sent back to Fertility Grove. Usually the payment has already gone through, and they see
"40 credits added". Sometimes the provider takes a few more seconds, or longer, to confirm it.

**What the spec says:** credits are added straight after a successful payment, and a failed payment
shows a message to try again. Nothing covers a payment that hasn't finished yet.

**What the app does today:** it waits about ten seconds, showing a loading placeholder with no words.
If the payment still hasn't gone through, it opens the AI credits page, where the purchase is listed
as "Pending" until it does.

**What we need you to decide:**
1. Keep it as it is: a short wait, then the AI credits page with the purchase marked "Pending".
2. Show a message while waiting, for example "We're confirming your payment. This can take a
   minute.", then the same AI credits page.
3. Show that message and keep waiting on the same page until the payment is confirmed or fails.

We suggest 2: the member knows something is happening, and isn't left on a blank screen.

## Q2 — The words for three credit and sharing messages

**The situation:** the spec lists three messages but doesn't say what they should say:
- the notification when your partner shares something with you in the family space;
- the notification when your Grove Guide credits are running low;
- the warning in the Grove Guide when your credits are running low.

**What the spec says:** the notifications list has "Something was shared with me in the family space"
and "AI credits running low". The credits section says the low balance warning "shows a warning in
the Guide and sends a notification". None of them has its wording.

**What the app does today**, with wording we wrote so nothing is left blank:
- Shared with you: "Sam shared something with you in your family space". Tapping it opens the
  family space.
- Running low (notification): "Your Grove Guide credits are running low". Tapping it opens the AI
  credits page. It can't say how many are left: the notification doesn't carry the number.
- Running low (in the Grove Guide, above the question box and on the appointment questions page):
  "You have 2 Grove Guide credits left. Free credits refill on January 8." with a "Buy credits"
  button.

**What we need you to decide:**
1. Keep these words.
2. Give us your own words for any of the three.

We suggest 1 unless you'd like a warmer tone: the words are short and say what to do next.

## Q3 — Undoing a partner's change to a shared question list

**The situation:** a member shares an appointment question list with their partner and lets them
edit it. The partner changes, reorders or removes some questions.

**What the spec says:** every change by someone other than the owner shows who made it and when, and
the owner can restore an earlier version. This is one of the checks the family space must pass.

**What the app does today:** the partner's changes are saved and the owner sees the new list, but
there is no way to see who changed it, when, or to go back to an earlier version. Family notes
already have this: a "Versions" panel beside the note, with "Restore this version".

**What we need you to decide:**
1. Add a "Versions" panel beside the question list, the same as family notes have.
2. Add a "See earlier versions" link under the list that opens the versions in a pop-up.
3. Leave it until after launch.

We suggest 1: it matches family notes, so members already know how it works.

## Q4 — Sharing a Grove Guide answer with your partner

**The situation:** the spec lets a member share single Grove Guide answers with their partner, and
lets partners see each other's journey summary. Until now the app couldn't share an answer, and a
shared answer or journey summary showed in the family space as a title that didn't open.

**What the spec says:** "Single Grove Guide answers the member picks" and "Journey summary" can be
shared with a partner, View only. It doesn't say where the member picks an answer, or what the
partner sees when they open one.

**What the app does now:**
- Under each Grove Guide answer, next to "Helpful" and "Not helpful", there is a "Share with
  partner" button. It asks "Share this answer with Sam? They can read it in your family space.
  They can't see the rest of this chat." Answers that showed crisis resources can't be shared:
  those chats stay private.
- In the family space, a shared answer or journey summary now opens a simple read-only page: the
  question and the answer, or the stage, treatments, next treatment date, diagnosis and path.
- The line under the chat list, "Your chats stay private. Nobody else, including your partner,
  sees them.", now ends "…unless you share an answer."

**What we need you to decide:**
1. Keep it as it is.
2. Move "Share with partner" somewhere else, for example into a "…" menu on the answer.
3. Change the wording of the share question or the privacy line.

We suggest 1: the button sits with the other things you can do with an answer, and the privacy line
stays true.

