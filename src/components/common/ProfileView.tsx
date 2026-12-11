"use client";

/* A member's profile as other members see it (PRD §6): identity, badges, About me and My story,
   the mentor panel, their posts, the tree and Sunlight, and the journey only if they share it.
   Never age, ZIP or gender. The profile page adds its actions; the Dashboard's "How others see
   me" shows the same view without them. */

import type { ReactNode } from "react";
import { TreeArt } from "@/components/art/Tree";
import { PostCard } from "@/components/common/PostCard";
import { Avatar, BadgeChip, EmptyState, SampleTag, SampleValue } from "@/components/shared";
import { Panel } from "@/components/ui/panel";
import { displayName } from "@/features/auth";
import { sunlightOf } from "@/lib/api/prototype-fill";
import type { Member, Post } from "@/types/domain";

export function ProfileView({
  member,
  actions,
  menu,
  posts,
  banner,
  nameAs: NameTag = "h1",
  columns = true,
}: {
  member: Member;
  /** Follow, Message, Request mentoring: the profile page's buttons. */
  actions?: ReactNode;
  /** The options menu beside the name. */
  menu?: ReactNode;
  /** Their posts; left out where the API doesn't send them yet (the preview, Jira FG-57). */
  posts?: Post[];
  /** A line above the profile (the preview's "This is how other members see your profile."). */
  banner?: ReactNode;
  /** The name's heading: h1 on the profile page; h2 inside the Dashboard, which has its own h1. */
  nameAs?: "h1" | "h2";
  /** The tree and journey beside the profile from `xl`, as on the profile page; off inside the
      Dashboard's main column, where they sit below. */
  columns?: boolean;
}) {
  const team = member.badges.includes("team");
  const m = member.mentor;
  const name = displayName(member);
  const sunlight = sunlightOf(member);
  return (
    <div>
      {banner}
      <div
        className={`grid grid-cols-1 gap-6 ${columns ? "xl:grid-cols-[minmax(0,1fr)_320px]" : ""}`}
      >
        <div className="min-w-0 space-y-4">
          <Panel className="p-5 sm:p-7">
            <div className="flex items-start gap-4">
              <Avatar member={member} size={72} />
              <div className="min-w-0 flex-1">
                <NameTag className="serif text-[28px] leading-tight [overflow-wrap:anywhere] lg:text-[32px]">
                  {name}
                </NameTag>
                {member.sample && <SampleTag className="mt-1" />}
                <p className="mt-0.5 text-[14px] text-muted">
                  {member.showRealName && <>@{member.handle} · </>}
                  {member.pronouns && <>{member.pronouns} · </>}
                  <span className="tabular">{member.followers.toLocaleString()}</span> followers
                  {member.followingCount !== undefined && (
                    <>
                      {" · "}
                      <span className="tabular">{member.followingCount.toLocaleString()}</span>{" "}
                      following
                    </>
                  )}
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
              {menu}
            </div>
            {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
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

          {posts && (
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
          )}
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
      </div>
    </div>
  );
}
