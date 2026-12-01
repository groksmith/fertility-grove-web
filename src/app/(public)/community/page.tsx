"use client";

/* The public feed (PRD v1.2 §10, Guest browsing). Posts guests can read,
   from every group visible to guests, newest first, with a filter by group.
   Linked from the landing page. No sign-in needed. */

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ReadingFrame } from "@/components/common/AuthFrame";
import { JoinBlock, PublicPostCard, useGuestAction } from "@/components/common/Guest";
import { EmptyState, ListSkeleton, MoreOnScroll } from "@/components/shared";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { usePublicFeed, usePublicGroups } from "@/features/posts";
import { plural } from "@/lib/format";

export default function CommunityPage() {
  const [groupId, setGroupId] = useState("");
  const { ask, ui } = useGuestAction();
  // GET /public/groups and GET /public/feed (no sign-in), filtered by group.
  const groups = usePublicGroups().data ?? [];
  const feed = usePublicFeed(groupId || undefined);
  const items = feed.data?.items ?? [];

  return (
    <ReadingFrame
      title="From the community"
      lede="Posts members chose to share with everyone, newest first. The conversations under them stay inside Fertility Grove."
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <Field label="Filter by group" className="w-full sm:w-72">
          <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">All groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        {!feed.isPending && (
          <p className="tabular pb-2 text-[14px] text-muted">{plural(items.length, "post")}</p>
        )}
      </div>
      {groupId && (
        <Link
          href={`/community/${groupId}`}
          className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-accent hover:underline"
        >
          About {groups.find((g) => g.id === groupId)?.name} <ArrowRight size={15} aria-hidden />
        </Link>
      )}

      {feed.isPending ? (
        <div className="mt-6">
          <ListSkeleton count={2} />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            art="sprout"
            title="No public posts here yet."
            body="Members choose post by post what to share with everyone."
          />
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((item) => (
            <li key={item.post.id}>
              <PublicPostCard item={item} ask={ask} />
            </li>
          ))}
        </ul>
      )}
      <MoreOnScroll query={feed} />

      <JoinBlock title="Join the conversation" />
      {ui}
    </ReadingFrame>
  );
}
