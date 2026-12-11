"use client";

/* Mentors. The screen's question: who has been through this and can help me
   now? Matched mentors first; my requests and connections next; and, for
   members who mentor, the requests waiting on them. */

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Spot } from "@/components/art/Scenes";
import { Name, Person } from "@/components/common/Person";
import { useResult } from "@/components/common/Safety";
import { useTurnOffMentoring } from "@/components/common/TurnOffMentoring";
import {
  Avatar,
  BadgeChip,
  EmptyState,
  FormField,
  PageHeader,
  SampleTag,
  SampleValue,
} from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { Choices } from "@/components/ui/choices";
import { Dialog } from "@/components/ui/dialog";
import { Counter, Field } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Toggle } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { displayName, person } from "@/features/auth";
import {
  mentorFeedbackSchema,
  mentorMatches,
  mentorRequestSchema,
  mentorService,
  useMentorMatches,
  useMentorships,
} from "@/features/mentors";
import { settingsService } from "@/features/settings";
import { helpsWithOf, roomOf } from "@/lib/api/prototype-fill";
import { useStore } from "@/lib/mock-server";
import { canMentor } from "@/lib/rules/sunlight";
import { MSG } from "@/lib/rules/validation";
import type { Member, MentorRequest } from "@/types/domain";

const STATUS: Record<MentorRequest["status"], { label: string; cls: string }> = {
  waiting: { label: "Waiting for a reply", cls: "bg-yellow-tint text-yellow-ink" },
  accepted: { label: "Mentoring", cls: "bg-green-tint text-green-ink" },
  declined: { label: "Declined", cls: "bg-raised text-ink-soft" },
  expired: { label: "Expired", cls: "bg-raised text-ink-soft" },
  ended: { label: "Ended", cls: "bg-raised text-ink-soft" },
};

function RequestDialog({
  mentor,
  open,
  onClose,
}: {
  mentor: Member;
  open: boolean;
  onClose: () => void;
}) {
  // One error, kept by the screen as before: the service's message is set on a refused submit and
  // never cleared, so it stays after a later submit and when the dialog is reopened.
  const [error, setError] = useState<string>();
  const form = useForm({
    resolver: zodResolver(mentorRequestSchema),
    defaultValues: { message: "", helpWith: [] },
    reValidateMode: "onSubmit",
  });
  const { handle, ui } = useResult();
  const name = displayName(mentor);
  return (
    <Dialog open={open} onClose={onClose} title={`Ask ${name} to mentor you`}>
      <form
        className="space-y-5"
        onSubmit={form.handleSubmit(async ({ message, helpWith }) => {
          const r = await mentorService.request(mentor.id, message, helpWith);
          if (!r.ok) {
            if (r.code === "unconfirmed") handle(r);
            else setError(r.error);
            return;
          }
          handle(r, `Request sent to ${name}`);
          onClose();
        })}
      >
        <FormField
          form={form}
          name="message"
          label="Message to the mentor"
          counterMax={500}
          kind="textarea"
          max={500}
          hardStop
          rows={4}
          placeholder="Where you are, and what you'd like help with"
          data-autofocus
          error={error === MSG.mentorMessage ? error : undefined}
        />
        {mentor.mentor && (
          <div>
            <p className="mb-2 text-[14px] font-semibold">
              I&apos;d like help with <span className="font-normal text-muted">(optional)</span>
            </p>
            <Controller
              control={form.control}
              name="helpWith"
              render={({ field }) => (
                <ChipSelect
                  label="I'd like help with"
                  options={helpsWithOf(mentor).value}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        )}
        {error && error !== MSG.mentorMessage && (
          <p
            role="alert"
            className="rounded-[10px] bg-danger-soft p-3 text-[14px] font-semibold text-danger"
          >
            {error}
          </p>
        )}
        <p className="text-[13px] text-muted">
          Mentors share experience, not medical advice. Mentoring is free.
        </p>
        <Button type="submit">Send request</Button>
      </form>
      {ui}
    </Dialog>
  );
}

function MentorCard({ mentor, why }: { mentor: Member; why: string }) {
  const [open, setOpen] = useState(false);
  const existing = useStore((s) =>
    s.mentorRequests.find(
      (r) =>
        r.mentorId === mentor.id &&
        r.menteeId === "me" &&
        (r.status === "accepted" || r.status === "waiting"),
    ),
  );
  const m = mentor.mentor!;
  const room = m.capacity - m.activeMentees - m.waiting;
  // TODO(api): Jira FG-58 (topics). The prototype's topics, and its places (not in the PRD, no
  // ask), stand in.
  const helps = helpsWithOf(mentor);
  const places = roomOf(mentor, m);
  return (
    <Panel as="article" className="flex h-full flex-col p-5">
      <div className="flex items-start gap-3">
        <Avatar member={mentor} size={48} />
        <div className="min-w-0 flex-1">
          <Name member={mentor} />
          <p className="mt-0.5 text-[13px] font-semibold text-green-ink">{why}</p>
          {mentor.sample && <SampleTag className="mt-1.5" />}
        </div>
        {!existing && (
          <button
            type="button"
            onClick={() => void mentorService.notForMe(mentor.id)}
            className="press -mt-1.5 -mr-2 inline-flex h-9 shrink-0 items-center rounded-full px-2.5 text-[13px] text-muted hover:bg-raised hover:text-ink"
          >
            Not for me
          </button>
        )}
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-ink">{m.bio}</p>
      {helps.value.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {helps.value.map((h) => (
            <span
              key={h}
              className="inline-flex h-7 items-center rounded-full bg-raised px-3 text-[13px] font-semibold text-ink-soft"
            >
              {h}
            </span>
          ))}
          {helps.sample && <SampleTag className="h-7" />}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
        {existing ? (
          <span
            className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${STATUS[existing.status].cls}`}
          >
            {existing.status === "accepted" ? "Your mentor" : "Request sent"}
          </span>
        ) : room > 0 ? (
          <>
            <Button onClick={() => setOpen(true)}>Request mentoring</Button>
            <span className="tabular text-[13px] text-muted">
              <SampleValue sample={places.sample}>Room for {places.value} more</SampleValue>
            </span>
          </>
        ) : (
          <span className="text-[14px] text-muted">Not taking requests right now</span>
        )}
        <LinkButton href={`/u/${mentor.handle}`} variant="ghost" size="sm" className="ml-auto">
          View profile
        </LinkButton>
      </div>
      <RequestDialog mentor={mentor} open={open} onClose={() => setOpen(false)} />
    </Panel>
  );
}

function Connection({ r }: { r: MentorRequest }) {
  const s = useStore();
  const mentor = person(s, r.mentorId);
  const [feedback, setFeedback] = useState(false);
  const form = useForm({
    resolver: zodResolver(mentorFeedbackSchema),
    defaultValues: { helpful: [], thanks: "" },
  });
  const [confirmEnd, setConfirmEnd] = useState(false);
  if (!mentor) return null;
  const st = STATUS[r.status];
  const conv = s.conversations.find((c) => c.memberId === r.mentorId && c.kind === "mentoring");
  const name = displayName(mentor);
  return (
    <li className="rounded-[14px] p-3">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar member={mentor} size={40} />
        <div className="min-w-0 flex-1">
          <Name member={mentor} badges={false} />
          <p className="text-[13px] text-muted">
            {r.daysAgo === 0 ? "Sent today" : `Sent ${r.daysAgo} days ago`}
          </p>
        </div>
        <span
          className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${st.cls}`}
        >
          {st.label}
        </span>
      </div>
      <div className="mt-2 pl-[52px] text-[14px] leading-relaxed text-ink-soft">
        {r.otherAway && r.status === "accepted" && <p>Your mentor is away for now.</p>}
        {r.status === "waiting" && (
          <p>Mentors usually reply within 7 days. If they can&apos;t, you can ask someone else.</p>
        )}
        {r.status === "declined" && <p>{r.note}</p>}
        {r.status === "expired" && (
          <p>
            Your request to {name} expired without a reply. This usually means they&apos;re busy.
            You can ask another mentor.
          </p>
        )}
        {r.status === "accepted" && (
          <div className="flex flex-wrap gap-2">
            {conv && (
              <LinkButton href={`/messages/${conv.id}`} size="sm">
                Open conversation
              </LinkButton>
            )}
            <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(true)}>
              End connection
            </Button>
          </div>
        )}
        {r.status === "ended" && r.offerOthers && (
          <p>
            Your mentoring with {name} has ended.{" "}
            <Link href="#find-h" className="font-semibold text-accent hover:underline">
              Here are other mentors on your path.
            </Link>
          </p>
        )}
        {r.status === "ended" && !r.offerOthers && r.endedBy && (
          <p>
            {r.endedBy === "me" ? "You ended this connection." : `${name} ended this connection.`}
          </p>
        )}
        {r.status === "ended" && !r.feedbackGiven && (
          <Button size="sm" variant="secondary" onClick={() => setFeedback(true)}>
            Tell us how it went
          </Button>
        )}
        {r.status === "ended" && r.feedbackGiven && <p>Thanks for your feedback.</p>}
      </div>
      <Dialog
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title={`End mentoring with ${name}?`}
        description={`${name} will be told kindly. Your conversation stays in Messages.`}
      >
        <div className="flex gap-2">
          <Button
            onClick={() => {
              mentorService.end(r.id);
              setConfirmEnd(false);
              setFeedback(true);
            }}
          >
            End connection
          </Button>
          <Button variant="ghost" onClick={() => setConfirmEnd(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
      <Dialog open={feedback} onClose={() => setFeedback(false)} title="How was mentoring?">
        <form
          className="space-y-5"
          onSubmit={form.handleSubmit(({ helpful, thanks }) => {
            // Skipping "Was this helpful" sends nothing for it (PRD §12: optional).
            void mentorService.feedback(r.id, helpful[0] ?? null, thanks);
            setFeedback(false);
            toast("Thank you. Your note was sent.");
          })}
        >
          <Controller
            control={form.control}
            name="helpful"
            render={({ field }) => (
              <Choices
                legend="Was this mentoring helpful?"
                hint="Only the Fertility Grove team sees this."
                options={["Yes", "Somewhat", "No"] as const}
                value={field.value}
                onChange={field.onChange}
                columns={3}
              />
            )}
          />
          <FormField
            form={form}
            name="thanks"
            label={`Thank-you note to ${name}`}
            optional
            counterMax={300}
            kind="textarea"
            max={300}
            hardStop
            rows={3}
          />
          <Button type="submit">Send</Button>
        </form>
      </Dialog>
    </li>
  );
}

function Incoming({ r }: { r: MentorRequest }) {
  const s = useStore();
  const router = useRouter();
  const mentee = person(s, r.menteeId);
  const [note, setNote] = useState("");
  if (!mentee) return null;
  return (
    <li className="rounded-[14px] bg-raised p-4">
      <div className="flex items-center gap-3">
        <Avatar member={mentee} size={40} />
        <div className="min-w-0 flex-1">
          <Name member={mentee} />
          <p className="text-[13px] text-muted">
            {r.daysAgo === 0 ? "Today" : `${r.daysAgo} day${r.daysAgo === 1 ? "" : "s"} ago`} ·
            replies within 7 days keep requests open
          </p>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-ink">{r.message}</p>
      {r.helpWith.length > 0 && (
        <p className="mt-2 text-[13px] text-muted">Help with: {r.helpWith.join(", ")}</p>
      )}
      <Field
        label="Note to the member"
        optional
        className="mt-4"
        counter={<Counter value={note} max={300} />}
      >
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          max={300}
          hardStop
          rows={2}
        />
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          onClick={async () => {
            const res = await mentorService.respond(r.id, true, note);
            if (!res.ok) return;
            toast("Accepted. A Mentoring conversation is open in Messages.");
            // The mentoring chat opens (PRD §12).
            if (res.id) router.push(`/messages/${res.id}`);
          }}
        >
          Accept
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            mentorService.respond(r.id, false, note);
            toast("Declined with a kind note");
          }}
        >
          Decline
        </Button>
      </div>
    </li>
  );
}

/** A member I mentor, now or before (PRD §12): the chat while it's open, and their thank-you. */
function Mentee({ r }: { r: MentorRequest }) {
  const s = useStore();
  const mentee = person(s, r.menteeId);
  if (!mentee) return null;
  const name = displayName(mentee);
  return (
    <li>
      <Person member={mentee} sub={r.status === "accepted" ? "Mentoring now" : "Ended"} size={36} />
      <div className="mt-1.5 space-y-1.5 pl-12 text-[14px] leading-relaxed text-ink-soft">
        {r.otherAway && r.status === "accepted" && <p>{name} is away for now.</p>}
        {r.status === "ended" && r.endedBy && (
          <p>
            {r.endedBy === "me" ? "You ended this connection." : `${name} ended this connection.`}
          </p>
        )}
        {r.thankYouNote && (
          <blockquote className="rounded-[14px] bg-raised px-3 py-2 text-ink">
            “{r.thankYouNote}”
          </blockquote>
        )}
        {r.status === "accepted" && r.conversationId && (
          <LinkButton href={`/messages/${r.conversationId}`} size="sm" variant="secondary">
            Open conversation
          </LinkButton>
        )}
      </div>
    </li>
  );
}

export default function MentorsPage() {
  const s = useStore();
  // GET /mentorships and GET /matches/mentors, into the cache this page reads.
  useMentorships();
  useMentorMatches();
  const me = s.me;
  const matches = mentorMatches(s, 3);
  const mine = s.mentorRequests.filter((r) => r.menteeId === "me");
  const incoming = s.mentorRequests.filter((r) => r.mentorId === "me" && r.status === "waiting");
  // Places in use: active connections and waiting requests (GET /profile/me/mentoring).
  const inUse =
    me.mentoring.openConnections ??
    s.mentorRequests.filter(
      (r) => r.mentorId === "me" && (r.status === "accepted" || r.status === "waiting"),
    ).length;
  // The API decides who may mentor (a removed badge, say); the demo works it out.
  const eligible = me.mentoring.canMentor ?? canMentor(me.level, me.founding);
  const mentees = s.mentorRequests.filter(
    (r) => r.mentorId === "me" && (r.status === "accepted" || r.status === "ended"),
  );
  const turnOff = useTurnOffMentoring();
  const active = mine.filter((r) => r.status === "accepted").length;

  const lede = incoming.length
    ? `${incoming.length} ${incoming.length === 1 ? "member is" : "members are"} waiting for your reply.`
    : active
      ? `You have ${active} active ${active === 1 ? "mentor" : "mentors"}. You can have up to 2.`
      : "Members who have been through it, matched to your path. Mentoring is free.";

  return (
    <>
      <PageHeader
        title="Mentors"
        lede={lede}
        art={<Spot kind="shelter" size={88} className="hidden sm:block" />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {me.mentoring.on && (
            <section aria-labelledby="incoming-h">
              <Panel className="p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="incoming-h" className="text-[18px] font-semibold">
                    Requests to you
                  </h2>
                  <span className="tabular text-[13px] text-muted">
                    {inUse} of {me.mentoring.capacity} places in use
                  </span>
                </div>
                {incoming.length ? (
                  <ul className="mt-4 space-y-3">
                    {incoming.map((r) => (
                      <Incoming key={r.id} r={r} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[14px] text-muted">No requests waiting.</p>
                )}
              </Panel>
            </section>
          )}

          <section aria-labelledby="find-h">
            <h2 id="find-h" className="mb-3 text-[20px] font-semibold">
              Find a mentor
            </h2>
            {!me.wantMentor ? (
              <Panel className="p-6">
                <Toggle
                  checked={false}
                  onChange={(v) => settingsService.update({ wantMentor: v })}
                  label="I'd like a mentor"
                  description="Turn this on to see mentors matched to your path."
                />
              </Panel>
            ) : matches.length ? (
              <ul className={`grid gap-4 ${matches.length > 1 ? "md:grid-cols-2" : ""}`}>
                {matches.map(({ member, why }) => (
                  <li key={member.id}>
                    <MentorCard mentor={member} why={why} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                art="shelter"
                title="No mentors on your path are free right now."
                body="Check back soon, or ask in a group."
                action={
                  <LinkButton href="/groups" variant="secondary">
                    Your groups
                  </LinkButton>
                }
              />
            )}
          </section>

          <section aria-labelledby="how-h">
            <Panel className="grid grid-cols-1 items-center gap-6 p-5 sm:grid-cols-[auto_1fr] sm:p-6">
              <Spot kind="shelter" size={200} className="mx-auto" />
              <div>
                <h2 id="how-h" className="text-[18px] font-semibold">
                  How mentoring works
                </h2>
                <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink-soft">
                  <li>
                    Mentors are members who have been through it. Mentoring is free, and
                    there&apos;s no application.
                  </li>
                  <li>
                    You can have one open request and two mentors at a time. A mentor replies within
                    7 days, or the request expires kindly.
                  </li>
                  <li>
                    Once they accept, a Mentoring conversation opens in Messages. Either of you can
                    end it at any time.
                  </li>
                  <li>
                    Mentors share experience, not medical advice. Your own doctor knows your case
                    best.
                  </li>
                </ul>
              </div>
            </Panel>
          </section>
        </div>

        <aside className="space-y-4">
          <Panel className="p-5">
            <h2 className="text-[16px] font-semibold">My requests and connections</h2>
            {mine.length ? (
              <ul className="mt-2 -mx-3">
                {mine.map((r) => (
                  <Connection key={r.id} r={r} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                You haven&apos;t asked anyone yet. You can have 1 open request and 2 mentors at a
                time.
              </p>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="text-[16px] font-semibold">Mentoring others</h2>
            {me.mentoring.on ? (
              <div className="mt-3 space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  <BadgeChip badge={me.founding ? "founding-mentor" : "mentor"} />
                </div>
                <Toggle
                  checked={me.mentoring.paused}
                  onChange={(v) => mentorService.setPaused(v)}
                  label="Pause new requests"
                  description="Current conversations carry on."
                />
                <div className="flex flex-wrap gap-2">
                  <LinkButton href="/mentors/setup" variant="secondary" size="sm">
                    Edit mentor profile
                  </LinkButton>
                  <Button variant="ghost" size="sm" onClick={turnOff.ask}>
                    Turn off mentoring
                  </Button>
                </div>
              </div>
            ) : eligible ? (
              <div className="mt-2">
                <p className="text-[14px] text-muted">
                  You&apos;ve grown into a {me.level}. Share what you&apos;ve learned with someone
                  newer.
                </p>
                <LinkButton href="/mentors/setup" className="mt-3" size="sm">
                  Set up mentoring
                </LinkButton>
              </div>
            ) : me.mentoring.unavailableReason && (me.founding || canMentor(me.level, false)) ? (
              <p className="mt-2 text-[14px] text-muted">{me.mentoring.unavailableReason}</p>
            ) : (
              <p className="mt-2 text-[14px] text-muted">
                Mentoring opens at Blossom Tree, 750 Sunlight. You have{" "}
                <span className="tabular">{me.sunlight.toLocaleString()}</span>.{" "}
                <Link href="/dashboard#sunlight" className="font-semibold text-accent">
                  How Sunlight works
                </Link>
              </p>
            )}
          </Panel>

          {mentees.length > 0 && (
            <Panel className="p-5">
              <h2 className="text-[16px] font-semibold">Your mentees</h2>
              <ul className="mt-3 space-y-4">
                {mentees.map((r) => (
                  <Mentee key={r.id} r={r} />
                ))}
              </ul>
            </Panel>
          )}
          {turnOff.ui}
        </aside>
      </div>
    </>
  );
}
