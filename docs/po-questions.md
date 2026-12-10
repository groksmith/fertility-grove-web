# Questions for the Product Owner

**For:** the Product Owner. Every question is written in everyday words: what happens, what the spec
says, what the app does today, and the choices. There are no codes or technical references. Those
belong in `docs/backend-tasks.md`. Rules: `.claude/skills/handoff-docs/SKILL.md`.

The product spec answers almost everything. The questions below are the few places where it
doesn't, where it says two different things, or where the app already behaves differently from what
it says. Each one says what happens today and what we need decided.

Once a question is answered **and** the app has been updated to match, it is removed from this list.
When an answer needs backend work first, that work is tracked in `docs/backend-tasks.md` and the
question is removed here.

The next new question is **Q2**.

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
