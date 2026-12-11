"use client";

/* Feed. The screen's question: who replied, or who needs a reply from me?
   The finding sits under the title; the feed takes two thirds, and the right
   third is your tree, people on your path and groups matched to you. */

import { PenLine, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GroupCover } from "@/components/art/Brand";
import { TreeArt } from "@/components/art/Tree";
import { Person } from "@/components/common/Person";
import { PostCard } from "@/components/common/PostCard";
import { StoryCard } from "@/components/common/StoryCard";
import { AVATARS, AvatarPicker, EmptyState, MoreOnScroll, SampleTag } from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { Dialog } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { POST_TYPES } from "@/config/options";
import { displayName, meAsMember } from "@/features/auth";
import { groupMatches, groupService, useGroupMatches, useGroups } from "@/features/groups";
import { useNotifications } from "@/features/notifications";
import { feed, feedStories, useFeed, useFollowingFeed } from "@/features/posts";
import { profileCompletion, settingsService } from "@/features/settings";
import { peopleMatches, socialService, usePeerMatches } from "@/features/social";
import { codeOf, codesOf, listCodes } from "@/lib/api/options";
import { type State, useStore } from "@/lib/mock-server";
import { blockOrder } from "@/lib/rules/personalise";
import { towardNext } from "@/lib/rules/sunlight";

type Sort = "newest" | "top" | "discussed";

function finding(s: State) {
  const replies = s.notifications.filter((n) => !n.read && n.kind === "reply").length;
  const dms = s.conversations.filter((c) => c.unread && !c.request).length;
  const requests =
    s.conversationRequests ?? s.conversations.filter((c) => c.request === "incoming").length;
  const parts = [
    replies && `${replies} new ${replies === 1 ? "reply" : "replies"} on your posts`,
    dms && `${dms} unread ${dms === 1 ? "message" : "messages"}`,
    requests && `${requests} message ${requests === 1 ? "request" : "requests"} waiting`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "You're all caught up.";
}

function TreeCard() {
  const me = useStore((s) => s.me);
  // GET /profile/me/sunlight's thresholds when known (an admin may change them).
  const next = towardNext(me.level, me.sunlight, me.nextLevel);
  const pct = Math.round((next?.progress ?? 1) * 100);
  return (
    <Panel className="overflow-hidden">
      <div className="flex items-end gap-4 border-b border-line bg-white px-5 pt-4">
        <TreeArt level={me.level} size={112} title={me.level} />
        <div className="pb-4">
          <p className="text-[13px] text-green-ink">Your tree</p>
          <p className="serif text-[28px] leading-none text-ink">{me.level}</p>
        </div>
      </div>
      <div className="p-5">
        <p className="flex items-baseline justify-between text-[14px]">
          <span className="tabular text-[24px] font-semibold text-ink">
            {me.sunlight.toLocaleString()}
          </span>
          <span className="text-muted">Sunlight</span>
        </p>
        {next ? (
          <>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-raised"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progress to ${next.level}`}
            >
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-muted">
              <span className="tabular">{Math.max(0, next.at - me.sunlight).toLocaleString()}</span>{" "}
              more to {next.level}
              {next.level === "Blossom Tree" && ", when mentoring opens"}
            </p>
          </>
        ) : (
          <p className="mt-2 text-[13px] text-muted">The top of the grove.</p>
        )}
        <Link
          href="/dashboard#sunlight"
          className="mt-3 inline-block text-[14px] font-semibold text-accent hover:underline"
        >
          How you earned it
        </Link>
      </div>
    </Panel>
  );
}

function PeopleLikeYou() {
  const s = useStore();
  // GET /matches/peers.
  usePeerMatches();
  // Up to five (PRD §11).
  const people = peopleMatches(s, 5);
  return (
    <Panel className="p-5" id="people" aria-labelledby="people-h">
      <h2 id="people-h" className="text-[16px] font-semibold">
        People on your path
      </h2>
      {people.length === 0 ? (
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          We&apos;re still finding people on your path. Check back soon.{" "}
          <Link href="/groups" className="font-semibold text-accent">
            Popular groups
          </Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-4">
          {people.map(({ member, why }) => (
            <li key={member.id}>
              {/* Who and why, with the quiet dismissal beside them; the three actions get
                  their own row so they fit the side column without wrapping. */}
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Person member={member} sub={why} size={36} />
                  {member.sample && <SampleTag className="mt-1.5 ml-12" />}
                </div>
                <button
                  type="button"
                  onClick={() => socialService.notForMe(member.id)}
                  className="press -mt-1 -mr-2 inline-flex h-9 shrink-0 items-center rounded-full px-2.5 text-[13px] text-muted hover:bg-raised hover:text-ink"
                >
                  Not for me
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 pl-12">
                <Button
                  size="sm"
                  variant={s.following.includes(member.id) ? "quiet" : "secondary"}
                  aria-pressed={s.following.includes(member.id)}
                  onClick={() => {
                    const was = s.following.includes(member.id);
                    socialService.toggleFollow(member.id);
                    if (!member.sample && !was) toast(`Following ${displayName(member)}`);
                  }}
                >
                  {s.following.includes(member.id) ? "Following" : "Follow"}
                </Button>
                <LinkButton
                  size="sm"
                  variant="ghost"
                  href={`/messages?to=${encodeURIComponent(member.id)}`}
                >
                  Message
                </LinkButton>
                <LinkButton size="sm" variant="ghost" href={`/u/${member.handle}`}>
                  View
                </LinkButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function GroupsForYou({ limit = 5 }: { limit?: number }) {
  const s = useStore();
  const matches = groupMatches(s, 5)
    .filter((m) => !s.joined.includes(m.group.id))
    .slice(0, limit);
  if (!matches.length) return null;
  return (
    <Panel className="p-5" aria-labelledby="gfy-h">
      <h2 id="gfy-h" className="text-[16px] font-semibold">
        Groups for you
      </h2>
      <ul className="mt-3 space-y-3">
        {matches.map(({ group, why }) => (
          <li key={group.id} className="flex items-center gap-3">
            <GroupCover group={group} size={40} />
            <div className="min-w-0 flex-1">
              <Link
                href={`/groups/${group.id}`}
                className="block truncate text-[14px] font-semibold hover:underline"
              >
                {group.name}
              </Link>
              <p className="truncate text-[12.5px] text-muted">{why}</p>
              {/* Turning a suggestion down (PRD §11), kept under the reason so names keep room. */}
              <button
                type="button"
                onClick={() => groupService.notForMe(group.id)}
                className="-ml-1 inline-flex min-h-8 items-center rounded-full px-1 text-[12.5px] text-muted hover:text-ink hover:underline max-md:min-h-11"
              >
                Not for me
              </button>
            </div>
            <div className="flex shrink-0 items-center">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  groupService.toggleJoin(group.id);
                  if (!group.sample) toast(`Joined ${group.name}`);
                }}
              >
                Join
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/* What each of the API's missingProfileItems keys asks for. The card returns
   30 days after "Hide for 30 days" if anything is still missing. */
const GAP: Record<string, { label: string; href: string }> = {
  diagnosis: { label: "Add a diagnosis", href: "/settings#journey" },
  path: { label: "Add your path to parenthood", href: "/settings#journey" },
  photo: { label: "Choose a photo or avatar", href: "/dashboard?edit=1" },
  aboutMe: { label: "Write a line about you", href: "/dashboard?edit=1" },
  story: { label: "Share your story", href: "/dashboard?edit=1" },
};

function ProfileCard() {
  const s = useStore();
  // Whether the card shows is the API's (GET /profile/me showProfileCompletionCard, read by the
  // session, so "Hide for 30 days" holds on every device); the items come from the local rules,
  // which also offer "Share your story".
  const { showProfileCompletionCard, missingProfileItems } = profileCompletion(s);
  if (!showProfileCompletionCard) return null;
  const gaps = missingProfileItems.flatMap((key) => (GAP[key] ? [{ key, ...GAP[key] }] : []));
  // No avatar yet: offer the first six right here, one tap to wear one.
  const needsAvatar = gaps.some((g) => g.key === "photo");
  // The avatars the admins offer (GET /onboarding/options `avatar`), at most the ones we have art for.
  const avatarCount = Math.min(listCodes("avatar").length || AVATARS.length, AVATARS.length);
  return (
    <Panel className="flex flex-wrap items-center gap-4 p-5">
      <div className="min-w-0 flex-1">
        <h2 className="text-[16px] font-semibold">Complete your profile</h2>
        <p className="mt-0.5 text-[14px] text-muted">
          A fuller profile helps the right people find you.
        </p>
        {needsAvatar && (
          <fieldset className="mt-4">
            <legend className="mb-2 text-[14px] font-semibold text-ink">Pick a grove avatar</legend>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <AvatarPicker
                member={meAsMember(s)}
                value={-1}
                count={6}
                size={44}
                name="home-avatar"
                onChange={(i) => {
                  settingsService.update({ avatarPreset: i });
                  toast("Avatar saved. Change it any time on your profile.");
                }}
              />
              <Link
                href="/dashboard?edit=1"
                className="text-[14px] font-semibold text-accent underline underline-offset-2"
              >
                See all {avatarCount}
              </Link>
            </div>
          </fieldset>
        )}
        {gaps.some((g) => g.key !== "photo") && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {gaps
              .filter((g) => g.key !== "photo")
              .map((g) => (
                <li key={g.key}>
                  <Link
                    href={g.href}
                    className="press inline-flex h-9 items-center rounded-full border border-line-strong bg-white px-3.5 text-[14px] font-semibold text-ink hover:border-ink"
                  >
                    {g.label}
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        aria-label="Hide for 30 days"
        title="Hide for 30 days"
        onClick={() => settingsService.dismissProfileCard()}
        className="press grid h-10 w-10 place-items-center self-start rounded-full text-muted hover:bg-raised"
      >
        <X size={18} />
      </button>
    </Panel>
  );
}

/** The feed's posts in their order, with each story placed before the first post it outranks. */
function mergeByRank<P extends { rank: number }, S extends { rank: number }>(
  posts: P[],
  stories: S[],
): (P | S)[] {
  const out: (P | S)[] = [];
  let i = 0;
  for (const post of posts) {
    while (i < stories.length && (stories[i]?.rank ?? 0) > post.rank) out.push(stories[i++] as S);
    out.push(post);
  }
  return [...out, ...stories.slice(i)];
}

export default function HomePage() {
  const s = useStore();
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [sort, setSort] = useState<Sort>("newest");
  const [groups, setGroups] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [filters, setFilters] = useState(false);
  // GET /feed (+ matched posts) or GET /feed/following, into the cache `feed` reads.
  const forYou = useFeed(sort, { groups, types });
  const following = useFollowingFeed(tab === "following");
  useGroupMatches("HomeFeed");
  // The header line counts unread replies (GET /notifications); the filter names joined groups.
  useNotifications();
  useGroups();

  const items = feed(s, { tab, sort, groups, types });
  // Success stories GET /feed returned (PRD §10 criterion 1), merged into the posts in the same
  // order: newest, most upvoted or most discussed first. Not under a group or type filter.
  const stories = tab === "for-you" && !groups.length && !types.length ? feedStories(s) : [];
  const rank = (x: { minutesAgo: number; up: number; comments: number }) =>
    sort === "newest" ? -x.minutesAgo : sort === "top" ? x.up : x.comments;
  const rows = mergeByRank(
    items.map((i) => ({ ...i, rank: rank({ ...i.post, comments: i.post.commentCount ?? 0 }) })),
    stories.map((story) => ({ story, rank: rank(story) })).sort((a, b) => b.rank - a.rank),
  );
  const joinedGroups = s.groups.filter((g) => s.joined.includes(g.id));
  const filterCount = groups.length + types.length;

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
        <div className="min-w-0">
          <h1 className="serif text-[28px] leading-[1.1] lg:text-[32px]">Feed</h1>
          <p className="mt-2 text-[15px] text-ink-soft">{finding(s)}</p>
        </div>
        <LinkButton href="/posts/new">
          <PenLine size={17} /> Write a post
        </LinkButton>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <ProfileCard />
          <Tabs
            label="Feed"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "for-you", label: "For you" },
              { id: "following", label: "Following" },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Sort"
              value={sort}
              onChange={setSort}
              options={[
                { id: "newest", label: "Newest" },
                { id: "top", label: "Top this week" },
                { id: "discussed", label: "Most discussed" },
              ]}
            />
            <Button variant="ghost" size="sm" onClick={() => setFilters(true)}>
              <SlidersHorizontal size={16} /> Filter{filterCount ? ` · ${filterCount}` : ""}
            </Button>
          </div>

          {rows.length === 0 ? (
            tab === "following" ? (
              <EmptyState
                art="birds"
                title="Follow people to see their new posts here."
                action={
                  <LinkButton href="#people" variant="secondary">
                    People on your path
                  </LinkButton>
                }
              />
            ) : s.joined.length === 0 ? (
              <div className="space-y-4">
                <EmptyState
                  art="canopy"
                  title="Your feed fills up as you join groups."
                  body="Here are groups matched to where you are."
                />
                <GroupsForYou limit={5} />
              </div>
            ) : (
              <EmptyState
                art="sun"
                title="You're all caught up."
                action={<LinkButton href="/posts/new">Write a post</LinkButton>}
              />
            )
          ) : (
            <>
              <ul className="space-y-4">
                {rows.map((r) =>
                  "story" in r ? (
                    <li key={r.story.id}>
                      <StoryCard story={r.story} />
                    </li>
                  ) : (
                    <li key={r.post.id}>
                      <PostCard post={r.post} matched={r.matched} />
                    </li>
                  ),
                )}
              </ul>
              <MoreOnScroll query={tab === "following" ? following : forYou} />
            </>
          )}
        </div>

        <aside className="space-y-4" aria-label="Your grove at a glance">
          <TreeCard />
          {/* People and groups in the order the member's answers ask for (PRD §5, §11). */}
          {blockOrder(
            codesOf(s.me.lookingFor),
            s.me.connectStyle[0] && codeOf(s.me.connectStyle[0]),
            ["people", "groups"],
          ).map((b) =>
            b === "people" ? (
              <PeopleLikeYou key={b} />
            ) : s.joined.length > 0 ? (
              <GroupsForYou key={b} />
            ) : null,
          )}
        </aside>
      </div>

      <Dialog open={filters} onClose={() => setFilters(false)} title="Filter your feed">
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Groups</h3>
            {joinedGroups.length ? (
              <ChipSelect
                label="Groups"
                options={joinedGroups.map((g) => g.id)}
                value={groups}
                onChange={setGroups}
                labelOf={(id) => s.groups.find((g) => g.id === id)?.name ?? id}
              />
            ) : (
              <p className="text-[14px] text-muted">Join a group to filter by it.</p>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Post type</h3>
            <ChipSelect label="Post type" options={POST_TYPES} value={types} onChange={setTypes} />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setFilters(false)}>Show posts</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setGroups([]);
                setTypes([]);
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
