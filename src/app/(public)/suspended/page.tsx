"use client";

/* The only screen a suspended member can reach (PRD §19). */

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { DataExport, DeleteAccount } from "@/components/common/AccountTools";
import { AuthFrame } from "@/components/common/AuthFrame";
import { FormField } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toast";
import { appealSchema } from "@/features/auth";
import { settingsService } from "@/features/settings";
import { appealOutcome } from "@/lib/api/moderation";
import { useHydrated, useStore } from "@/lib/mock-server";
import { MSG } from "@/lib/rules/validation";

export default function SuspendedPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const s = useStore();
  const { suspension, deletion } = s;
  // Checked on submit only; the message stays until the next submit, and focus stays put.
  const form = useForm({
    resolver: zodResolver(appealSchema),
    defaultValues: { appeal: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (hydrated && !suspension) router.replace("/feed");
  }, [hydrated, suspension, router]);

  if (!hydrated || !suspension) return <div className="min-h-dvh bg-ground" />;

  return (
    <AuthFrame
      title="Your account is suspended"
      step={4}
      lede={
        <>
          {suspension.until ? (
            <>
              Until <strong className="text-ink">{suspension.until}</strong>.{" "}
            </>
          ) : (
            suspension.permanent && <>Our team has paused your account permanently. </>
          )}
          You can still appeal, download your data or delete your account.
        </>
      }
    >
      <div className="rounded-[20px] border border-line bg-panel p-5">
        <p className="text-[14px] text-muted">Reason</p>
        <p className="mt-1 text-[16px] font-semibold text-ink">{suspension.reason}</p>
        {suspension.actionId && (
          <Link
            href={`/moderation-actions/${suspension.actionId}`}
            className="mt-3 inline-flex items-center max-md:min-h-11 text-[14px] font-semibold text-ink-soft underline underline-offset-2 hover:text-ink"
          >
            See the decision
          </Link>
        )}
      </div>

      <section aria-labelledby="appeal-h" className="mt-8">
        <h2 id="appeal-h" className="text-[18px] font-semibold">
          Appeal
        </h2>
        {suspension.appealed || suspension.canAppeal === false ? (
          <div
            role="status"
            className="mt-2 space-y-2 text-[15px] leading-relaxed break-words text-ink-soft"
          >
            <p>{suspension.appealed ? appealOutcome(suspension.appealStatus) : MSG.appealClosed}</p>
            {suspension.decisionNote && (
              <p>
                <span className="font-semibold text-ink">A note from our team:</span>{" "}
                {suspension.decisionNote}
              </p>
            )}
          </div>
        ) : (
          <form
            noValidate
            className="mt-3 space-y-4"
            onSubmit={form.handleSubmit(async ({ appeal }) => {
              const r = await settingsService.appeal(appeal);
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
            <p className="text-[13px] text-muted">One appeal per decision, within 14 days.</p>
            {error && (
              <p role="alert" className="text-[13px] font-semibold text-danger">
                {error}
              </p>
            )}
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Send appeal
            </Button>
          </form>
        )}
      </section>

      <section aria-labelledby="data-h" className="mt-8">
        <h2 id="data-h" className="text-[18px] font-semibold">
          Download my data
        </h2>
        <div className="mt-3">
          <DataExport s={s} />
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        {deletion ? (
          <Button variant="secondary" onClick={() => settingsService.restoreAccount()}>
            Restore my account
          </Button>
        ) : (
          <DeleteAccount s={s} variant="ghost" />
        )}
      </div>
      <Toaster />
    </AuthFrame>
  );
}
