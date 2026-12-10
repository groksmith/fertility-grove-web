"use client";

/* The per-category unsubscribe link in the daily update email (api-handoff, Notifications):
   /email-preferences/unsubscribe?token=…&category=…. It turns that one kind of email off at once. */

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthFrame } from "@/components/common/AuthFrame";
import { Button } from "@/components/ui/button";
import { ApiRequestError, errorMessage, httpClient } from "@/lib/http";

const WHAT: Record<string, string> = {
  CommentsAndReplies: "You won't get emails about comments and replies.",
  DirectMessages: "You won't get emails about direct messages.",
  MentoringUpdates: "You won't get emails about mentoring.",
  PartnerUpdates: "You won't get emails about partner and family space updates.",
  FollowsLevelsAndMatches: "Your daily update won't include follows, levels and matches.",
};

const INVALID = "This unsubscribe link isn't valid.";

/** What went wrong, per the contract (api-handoff, unsubscribe): a bad or unknown link, too many
    tries from this address (429 with Retry-After), or a fault on our side worth retrying. */
function failed(e: unknown): State {
  if (e instanceof ApiRequestError) {
    if (e.status === 404 || e.status === 422) return { kind: "invalid", text: errorMessage(e) };
    if (e.status === 429)
      return { kind: "retry", text: "Too many tries from here. Try again in a minute." };
  }
  return { kind: "retry", text: errorMessage(e) };
}

type State = { kind: "done" | "invalid" | "retry"; text: string };

export default function UnsubscribePage() {
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the request on Try again.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const token = q.get("token") ?? "";
    const category = q.get("category") ?? "";
    if (!token || !category) {
      setState({ kind: "invalid", text: INVALID });
      return;
    }
    let live = true;
    httpClient
      .post<{ category: string }>(
        "/notifications/unsubscribe",
        { token, category },
        { anonymous: true },
      )
      .then((r) => {
        if (live) setState({ kind: "done", text: WHAT[r.category] ?? WHAT[category] ?? "" });
      })
      .catch((e: unknown) => {
        if (live) setState(failed(e));
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <AuthFrame
      title={
        !state
          ? "Updating your emails…"
          : state.kind === "done"
            ? "You're unsubscribed"
            : state.kind === "invalid"
              ? "Link not valid"
              : "We couldn't update your emails"
      }
      step={8}
      lede={state?.text}
    >
      <div className="flex flex-wrap gap-2">
        {state?.kind === "retry" && (
          <Button
            onClick={() => {
              setState(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        )}
        {state && (
          <Link
            href="/settings#notifications"
            className="press inline-flex h-11 items-center rounded-full bg-accent px-5 text-[15px] font-semibold text-white"
          >
            Manage all email settings
          </Link>
        )}
      </div>
    </AuthFrame>
  );
}
