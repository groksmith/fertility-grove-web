"use client";

/* A member's profile (PRD §6). What others see: display identity, tree and
   Sunlight, badges, About me, My story, journey only if they opted in, and
   their public posts. Never age, ZIP or gender. */

import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { TreeArt } from "@/components/art/Tree";
import { PostCard } from "@/components/common/PostCard";
import { ReportDialog, useResult } from "@/components/common/Safety";
import {
  Avatar,
  BadgeChip,
  DetailSkeleton,
  EmptyState,
  FormField,
  SampleTag,
  SampleValue,
} from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { Dialog } from "@/components/ui/dialog";
import { Menu } from "@/components/ui/dropdown-menu";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { displayName } from "@/features/auth";
import { groupOf } from "@/features/groups";
import { mentorRequestSchema, mentorService, useMentorships } from "@/features/mentors";
import { messageService } from "@/features/messages";
import { visiblePosts } from "@/features/posts";
import { socialService, useMember } from "@/features/social";
import { sunlightOf } from "@/lib/api/prototype-fill";
import { useStore } from "@/lib/mock-server";
import { MSG } from "@/lib/rules/validation";
import type { Member } from "@/types/domain";

function RequestMentor({
  mentor,
  open,
  onClose,
}: {
  mentor: Member;
  open: boolean;
  onClose: () => void;
}) {
  // One error, kept by the screen as before: set on a refused Send and never cleared, so it stays
  // after a later Send (and while the dialog is closed and reopened). The message's own errors sit
  // under the field, the rest (open request, two mentors) in the line below. Nothing takes focus.
  const [error, setError] = useState<string>();
  const form = useForm({
    resolver: zodResolver(mentorRequestSchema),
    defaultValues: { message: "", helpWith: [] },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const { handle, ui } = useResult();
  return (
    <Dialog open={open} onClose={onClose} title={`Ask ${displayName(mentor)} to mentor you`}>
      <form
        className="space-y-5"
        onSubmit={form.handleSubmit(async ({ message, helpWith }) => {
          if (message.length > 500) return setError("Messages can be up to 500 characters.");
          const r = await mentorService.request(mentor.id, message, helpWith);
          if (!r.ok && r.code !== "unconfirmed") return setError(r.error);
          if (handle(r, "Request sent. We'll let you know when they reply.")) onClose();
        })}
      >
        <FormField
          form={form}
          name="message"
          label="Message to the mentor"
          kind="textarea"
          counterMax={500}
          rows={4}
          placeholder="Where you are, and how you'd like help"
          error={error === MSG.mentorMessage || error?.startsWith("Messages") ? error : undefined}
        />
        {mentor.mentor && mentor.mentor.helpsWith.length > 0 && (
          <div>
            <p className="mb-2 text-[14px] font-semibold">
              I&apos;d like help with <span className="font-normal text-muted">(optional)</span>
            </p>
            <Controller
              control={form.control}
              name="helpWith"
              render={({ field }) => (
                <ChipSelect
                  label="Help with"
                  options={mentor.mentor?.helpsWith ?? []}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        )}
        {error && error !== MSG.mentorMessage && !error.startsWith("Messages") && (
          <p role="alert" className="text-[14px] font-semibold text-danger">
            {error}
          </p>
        )}
        <p className="text-[13px] text-muted">
          Mentors are members, not clinicians. They share experience, never medical advice.
        </p>
        <Button type="submit">Send request</Button>
      </form>
      {ui}
    </Dialog>
  );
}

export default function MemberPage() {
  const { handle } = useParams<{ handle: string }>();
  const router = useRouter();
  const s = useStore();
  const [report, setReport] = useState(false);
  const [asking, setAsking] = useState(false);
  const isMe = handle === s.me.handle;
  // GET /members/{handle}, into the member cache this page reads.
  const query = useMember(isMe ? "" : (handle ?? ""));
  useMentorships();
  const member = s.members.find((m) => m.handle === handle);

  useEffect(() => {
    if (isMe) router.replace("/dashboard");
  }, [isMe, router]);

  if (isMe) return null;
  if (query.isPending && !member?.followers && !member?.sample) return <DetailSkeleton />;
  if (!member || member.unavailable || s.blocked.includes(member.id)) {
    return (
      <EmptyState
        art="lens"
        title="This profile isn't available."
        action={
          <LinkButton href="/feed" variant="secondary">
            Back to your feed
          </LinkButton>
        }
      />
    );
  }

  const following = s.following.includes(member.id);
  const team = member.badges.includes("team");
  const msg = team ? "open" : messageService.canStart(member.id);
  const m = member.mentor;
  const mentorFull = m && m.activeMentees + m.waiting >= m.capacity;
  const myRequest = s.mentorRequests.find(
    (r) => r.mentorId === member.id && (r.status === "waiting" || r.status === "accepted"),
  );
  const posts = visiblePosts(s)
    .filter((p) => p.authorId === member.id)
    .filter((p) => {
      const g = groupOf(s, p.groupId);
      return g?.readAccess === "any" || s.joined.includes(p.groupId);
    });
  const name = displayName(member);
  const sunlight = sunlightOf(member);
  const conv = s.conversations.find((c) => c.memberId === member.id);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <Panel className="p-5 sm:p-7">
          <div className="flex items-start gap-4">
            <Avatar member={member} size={72} />
            <div className="min-w-0 flex-1">
              <h1 className="serif text-[28px] leading-tight [overflow-wrap:anywhere] lg:text-[32px]">
                {name}
              </h1>
              {member.sample && <SampleTag className="mt-1" />}
              <p className="mt-0.5 text-[14px] text-muted">
                {member.showRealName && <>@{member.handle} · </>}
                {member.pronouns && <>{member.pronouns} · </>}
                <span className="tabular">{member.followers.toLocaleString()}</span> followers
              </p>
              {member.badges.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {member.badges.map((b) => (
                    <BadgeChip key={b} badge={b} />
                  ))}
                </div>
              )}
              {member.credentials && (
                <p className="mt-2 text-[14px] text-ink-soft">{member.credentials}</p>
              )}
            </div>
            {!team && (
              <Menu
                label="Profile options"
                trigger={(p) => (
                  <button
                    {...p}
                    type="button"
                    aria-label="Profile options"
                    className="press grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"
                  >
                    <MoreHorizontal size={20} />
                  </button>
                )}
                items={[
                  { label: "Report profile", onSelect: () => setReport(true) },
                  {
                    label: `Block ${name}`,
                    danger: true,
                    onSelect: () => {
                      socialService.block(member.id);
                      toast("Blocked. They can't message you, follow you or see your posts.");
                      router.push("/feed");
                    },
                  },
                ]}
              />
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {!team && (
              <Button
                variant={following ? "quiet" : "primary"}
                aria-pressed={following}
                onClick={() => socialService.toggleFollow(member.id)}
              >
                {following ? "Following" : "Follow"}
              </Button>
            )}
            {conv ? (
              <LinkButton href={`/messages/${conv.id}`} variant="secondary">
                Message
              </LinkButton>
            ) : msg === "open" || msg === "request" ? (
              <LinkButton href={`/messages?to=${member.id}`} variant="secondary">
                {msg === "request" ? "Send a message request" : "Message"}
              </LinkButton>
            ) : null}
            {m &&
              !m.paused &&
              (myRequest ? (
                <span className="inline-flex h-11 items-center rounded-full bg-purple-tint px-4 text-[14px] font-semibold text-purple-ink">
                  {myRequest.status === "accepted" ? "Your mentor" : "Request sent"}
                </span>
              ) : mentorFull ? (
                <span className="inline-flex h-11 items-center rounded-full bg-raised px-4 text-[14px] text-muted">
                  Not taking requests right now
                </span>
              ) : (
                <Button variant="secondary" onClick={() => setAsking(true)}>
                  Request mentoring
                </Button>
              ))}
          </div>
        </Panel>

        {(member.aboutMe || member.myStory) && (
          <Panel className="space-y-5 p-5 sm:p-7">
            {member.aboutMe && (
              <section>
                <h2 className="text-[16px] font-semibold">About me</h2>
                <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line">
                  {member.aboutMe}
                </p>
              </section>
            )}
            {member.myStory && (
              <section>
                <h2 className="text-[16px] font-semibold">My story</h2>
                <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line">
                  {member.myStory}
                </p>
              </section>
            )}
          </Panel>
        )}

        {m && (
          <Panel className="p-5 sm:p-7">
            <h2 className="text-[16px] font-semibold">As a mentor</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed">{m.bio}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {m.helpsWith.map((h) => (
                <span
                  key={h}
                  className="inline-flex h-7 items-center rounded-full bg-purple-tint px-3 text-[13px] font-semibold text-purple-ink"
                >
                  {h}
                </span>
              ))}
            </div>
          </Panel>
        )}

        <section aria-labelledby="posts-h" className="space-y-4">
          <h2 id="posts-h" className="pt-2 text-[18px] font-semibold">
            Posts <span className="tabular font-normal text-muted">{posts.length}</span>
          </h2>
          {posts.length === 0 ? (
            <EmptyState
              art="sprout"
              title={`${name} hasn't posted in groups you can read yet.`}
              compact
            />
          ) : (
            <ul className="space-y-4">
              {posts.map((p) => (
                <li key={p.id}>
                  <PostCard post={p} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        {!team && (
          <Panel className="overflow-hidden">
            <div className="flex justify-center border-b border-line bg-white pt-4">
              <TreeArt level={member.level} size={140} title={member.level} />
            </div>
            <div className="p-5">
              <p className="serif text-[26px] leading-none">{member.level}</p>
              {/* TODO(api): Jira FG-57. A value in their level's range stands in until the API says. */}
              <p className="tabular mt-1 text-[14px] text-muted">
                <SampleValue sample={sunlight.sample}>
                  {sunlight.value.toLocaleString()} Sunlight
                </SampleValue>
              </p>
            </div>
          </Panel>
        )}
        {member.shareJourney &&
          member.diagnoses.length + member.stages.length + member.paths.length > 0 && (
            <Panel className="space-y-3 p-5 text-[14px]">
              <h2 className="text-[16px] font-semibold">Their journey</h2>
              {[
                ["Diagnosis", member.diagnoses],
                ["Stage", member.stages],
                ["Path", member.paths],
              ].map(([label, vals]) =>
                (vals as string[]).length ? (
                  <div key={label as string}>
                    <p className="text-muted">{label}</p>
                    <p className="font-semibold">{(vals as string[]).join(", ")}</p>
                  </div>
                ) : null,
              )}
            </Panel>
          )}
      </aside>

      <ReportDialog
        open={report}
        onClose={() => setReport(false)}
        target={member.id}
        what="profile"
        authorId={member.id}
      />
      {m && <RequestMentor mentor={member} open={asking} onClose={() => setAsking(false)} />}
    </div>
  );
}
