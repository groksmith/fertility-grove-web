"use client";

/* "Before your first post" (PRD §9 criterion 2): the community guidelines, with the form's own
   accept checkbox under them. The rules are the admins' (GET /community-guidelines); the
   prototype's summary stands in while there are none (the demo). Used by the post and story
   forms. */

import Link from "next/link";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";

const PROTOTYPE = [
  "Share your own experience. Say when something is your opinion or came from your doctor.",
  "No medical advice about someone else's care, no selling, and no pressure.",
  "Keep pregnancy news in Success stories, so others can choose when to see it.",
  "Never share someone else's private information.",
  "If someone may be in danger, report it. We review those first.",
];

export function FirstPostGuidelines({ rules, children }: { rules: string[]; children: ReactNode }) {
  const list = rules.length ? rules : PROTOTYPE;
  return (
    <Panel className="p-5 sm:p-7">
      <h2 className="text-[16px] font-semibold">Before your first post</h2>
      <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-ink-soft">
        {list.map((g) => (
          <li key={g} className="flex gap-2">
            <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {g}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[14px]">
        <Link
          href="/help#guidelines"
          target="_blank"
          className="font-semibold text-ink underline underline-offset-2"
        >
          Read the full community guidelines
        </Link>
      </p>
      <div className="mt-4">{children}</div>
    </Panel>
  );
}
