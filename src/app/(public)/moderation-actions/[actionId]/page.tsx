"use client";

/* One of the member's own moderation decisions (PRD §19, §15a): what happened, the guideline and
   the team's note, and the appeal. Every decision email ("See details and appeal") and the
   ModeratorAction / AppealDecided notifications open it. It sits outside the member area so a
   suspended member reaches it too. */

import { zodResolver } from "@hookform/resolvers/zod";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { AuthFrame } from "@/components/common/AuthFrame";
import { FormField, FormSkeleton } from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { appealSchema, authService, useModeratorAction } from "@/features/auth";
import { useGuidelines } from "@/features/support";
import { appealOutcome, decisionText } from "@/lib/api/moderation";
import { errorMessage } from "@/lib/http";
import { useHydrated, useStore } from "@/lib/mock-server";
import { MSG } from "@/lib/rules/validation";

const DATE: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" };
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", DATE);

export default function DecisionPage() {
  const { actionId } = useParams<{ actionId: string }>();
  const router = useRouter();
  const hydrated = useHydrated();
  const { signedIn, session, suspension } = useStore();
  const ready = hydrated && session !== "loading";
  const action = useModeratorAction(actionId);
  const guidelines = useGuidelines();
  // Checked on submit only; the message stays until the next submit, and focus stays put.
  const form = useForm({
    resolver: zodResolver(appealSchema),
    defaultValues: { appeal: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (ready && !signedIn) router.replace("/login");
  }, [ready, signedIn, router]);

  const back = (
    <LinkButton href={suspension ? "/suspended" : "/feed"} variant="ghost">
      {suspension ? "Back to your account" : "Back to your grove"}
    </LinkButton>
  );

  if (!ready || !signedIn || action.isPending) {
    return (
      <AuthFrame title="About your activity" step={4}>
        <FormSkeleton />
      </AuthFrame>
    );
  }

  const d = action.data;
  if (!d) {
    return (
      <AuthFrame title="This decision isn't available" step={4}>
        <p role="alert" className="text-[15px] leading-relaxed text-ink-soft">
          {action.error ? errorMessage(action.error) : "This decision isn't available."}
        </p>
        <div className="mt-6">{back}</div>
      </AuthFrame>
    );
  }

  const until = d.suspendedUntil ? dateOf(d.suspendedUntil) : undefined;
  const { title, what } = decisionText(d, until);
  const guideline =
    guidelines.data?.rules?.find((r) => r.code === d.guideline)?.label ?? d.guideline;

  return (
    <AuthFrame title={title} step={4} lede={what}>
      {(guideline || d.note) && (
        <div className="space-y-4 rounded-[20px] border border-line bg-panel p-5">
          {guideline && (
            <div>
              <p className="text-[14px] text-muted">The guideline it relates to</p>
              <p className="mt-1 text-[16px] font-semibold text-ink">{guideline}</p>
            </div>
          )}
          {d.note && (
            <div>
              <p className="text-[14px] text-muted">A note from our team</p>
              <p className="mt-1 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink">
                {d.note}
              </p>
            </div>
          )}
        </div>
      )}
      <p className="mt-3 text-[13px] text-muted">Decided on {dateOf(d.createdAt)}</p>

      <section aria-labelledby="appeal-h" className="mt-8">
        <h2 id="appeal-h" className="text-[18px] font-semibold">
          Appeal
        </h2>
        {d.appeal ? (
          <div
            role="status"
            className="mt-2 space-y-2 text-[15px] leading-relaxed break-words text-ink-soft"
          >
            <p>{appealOutcome(d.appeal.status)}</p>
            {d.appeal.decisionNote && (
              <p>
                <span className="font-semibold text-ink">A note from our team:</span>{" "}
                {d.appeal.decisionNote}
              </p>
            )}
          </div>
        ) : d.canAppeal ? (
          <form
            noValidate
            className="mt-3 space-y-4"
            onSubmit={form.handleSubmit(async ({ appeal }) => {
              const r = await authService.appeal(d.actionId, appeal);
              setError(r.ok ? undefined : r.error);
            })}
          >
            <FormField
              form={form}
              name="appeal"
              label="Why this should be reviewed again"
              kind="textarea"
              counterMax={500}
              max={500}
              hardStop
              rows={4}
            />
            <p className="text-[13px] text-muted">
              One appeal per decision, by {dateOf(d.appealDeadline)}.
            </p>
            {error && (
              <p role="alert" className="text-[13px] font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Send appeal
            </Button>
          </form>
        ) : (
          <p role="status" className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            {MSG.appealClosed}
          </p>
        )}
      </section>

      <div className="mt-8">{back}</div>
    </AuthFrame>
  );
}
