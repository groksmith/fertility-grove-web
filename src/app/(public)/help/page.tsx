"use client";

/* Help (PRD §4). Crisis resources first, short answers, then a way to reach
   the team. Members see it inside the app like any other page; signed out
   and during onboarding it stands alone as a reading page. */

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { AppShell } from "@/components/common/AppShell";
import { ReadingFrame } from "@/components/common/AuthFrame";
import { Crisis } from "@/components/common/Crisis";
import { FormField, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import {
  contactSupportSchema,
  GUIDELINES_SUMMARY,
  helpAnswers,
  useGuidelines,
  useHelp,
} from "@/features/support";
import { useHydrated, useStore } from "@/lib/mock-server";

const LEDE =
  "Short answers to the questions people ask most, and a way to reach a real person on our team.";

export default function HelpPage() {
  const hydrated = useHydrated();
  const member = useStore((s) => s.signedIn && s.step >= 9 && !s.suspension && !s.deletion);
  const myEmail = useStore((s) => s.me.email);
  // Wait for the saved session so a member never sees the signed-out frame flash.
  if (!hydrated) return <div className="min-h-dvh bg-ground" aria-busy="true" />;
  if (member) {
    return (
      <AppShell>
        <PageHeader title="Help" lede={LEDE} />
        <div className="max-w-[760px]">
          <HelpBody email={myEmail} />
        </div>
      </AppShell>
    );
  }
  return (
    <ReadingFrame title="Help" lede={LEDE}>
      <HelpBody />
    </ReadingFrame>
  );
}

/** Members' contact form starts with their own email filled in. */
function HelpBody({ email: known = "" }: { email?: string }) {
  /* Checked on submit; messages stay until the next submit, and focus stays put. Leaving a filled
     email field re-checks just the email. */
  const form = useForm({
    resolver: zodResolver(contactSupportSchema),
    defaultValues: { email: known, message: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const [sent, setSent] = useState(false);
  const help = useHelp();
  const faq = helpAnswers(help.data);
  const guidelines = useGuidelines();
  // The page renders after hydration, too late for the browser's own jump to #guidelines (the
  // group page's link): go there once the content above it has settled.
  const settled = !help.isPending && !guidelines.isPending;
  useEffect(() => {
    if (settled && window.location.hash === "#guidelines") {
      document.getElementById("guidelines")?.scrollIntoView();
    }
  }, [settled]);
  const g = guidelines.data;
  const rules = (g?.rules ?? []).filter((r) => r.label);
  const text = (g?.text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      <Crisis intro="If you're thinking about ending your life or are in danger, please reach out now." />

      <section aria-labelledby="faq-h" className="mt-14">
        <h2 id="faq-h" className="text-[24px] font-semibold text-ink">
          Common questions
        </h2>
        <div className="mt-5 space-y-2">
          {faq.map((f) => (
            <details
              key={f.q}
              className="group rounded-[20px] border border-line bg-panel px-5 py-4 open:pb-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-raised text-[18px] text-muted transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-[64ch] text-[15px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="guidelines" aria-labelledby="guidelines-h" className="mt-14 scroll-mt-24">
        <h2 id="guidelines-h" className="text-[24px] font-semibold text-ink">
          Community guidelines
        </h2>
        <Panel className="mt-5 p-5 sm:p-7">
          {guidelines.isPending ? (
            <div className="space-y-2.5" aria-busy="true">
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : (
            <>
              {(text.length ? text : [GUIDELINES_SUMMARY]).map((p) => (
                <p key={p} className="mb-3 max-w-[64ch] text-[15px] leading-relaxed text-ink-soft">
                  {p}
                </p>
              ))}
              {rules.length > 0 && (
                <ul className="mt-4 space-y-2 text-[15px] leading-relaxed text-ink">
                  {rules.map((r) => (
                    <li key={r.code} className="flex gap-2.5">
                      <span
                        aria-hidden
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      />
                      {r.label}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Panel>
      </section>

      <section aria-labelledby="contact-h" className="mt-14">
        <h2 id="contact-h" className="text-[24px] font-semibold text-ink">
          Contact support
        </h2>
        <p className="mt-2 text-[15px] text-ink-soft">
          We reply within two working days. We don&apos;t monitor this inbox around the clock, so
          for anything urgent use the resources above.
        </p>
        <Panel className="mt-5 p-5 sm:p-7">
          {sent ? (
            <div role="status">
              <p className="text-[17px] font-semibold text-ink">Thanks, we have your message.</p>
              <p className="mt-1 text-[15px] text-ink-soft">
                We&apos;ll reply to {form.getValues("email")} soon.
              </p>
              <Button
                className="mt-5"
                variant="secondary"
                onClick={() => {
                  setSent(false);
                  form.setValue("message", "");
                }}
              >
                Send another message
              </Button>
            </div>
          ) : (
            <form
              noValidate
              className="space-y-5"
              onSubmit={form.handleSubmit(() => setSent(true))}
            >
              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <Field label="Your email" error={fieldState.error?.message}>
                    <Input
                      ref={field.ref}
                      name={field.name}
                      type="email"
                      autoComplete="email"
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={() => {
                        field.onBlur();
                        if (field.value) void form.trigger("email");
                      }}
                    />
                  </Field>
                )}
              />
              <FormField
                form={form}
                name="message"
                label="How can we help?"
                kind="textarea"
                counterMax={2000}
                max={2000}
                hardStop
                rows={5}
              />
              <Button type="submit">Send message</Button>
            </form>
          )}
        </Panel>
      </section>
    </>
  );
}
