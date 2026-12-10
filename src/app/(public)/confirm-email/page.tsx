"use client";

/* Opening the confirmation link (PRD §4). It works once, within 60 minutes. */

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { AuthFrame } from "@/components/common/AuthFrame";
import { FormField } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { authService, forgotPasswordSchema } from "@/features/auth";
import { useHydrated, useStore } from "@/lib/mock-server";
import { MSG } from "@/lib/rules/validation";

export default function ConfirmEmailPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { me, step, signedIn, pendingEmail } = useStore();
  const [state, setState] = useState<"working" | "done" | "expired">("working");
  // The address the new link went to, once sent.
  const [resent, setResent] = useState<string>();
  // Opened on another browser, signed out: nothing knows the address, so the member gives it.
  const known = pendingEmail || me.email;
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    reValidateMode: "onSubmit",
    shouldFocusError: false,
  });
  const resend = async (email: string) => {
    const r = await authService.resendLink(email);
    if (r.ok) setResent(email.trim());
    else form.setError(known ? "root" : "email", { message: r.error });
  };

  useEffect(() => {
    if (!hydrated) return;
    // The link's outcome is decided once, on arrival: POST /auth/verify-email with its token.
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    let live = true;
    void authService.confirmEmail(token).then((r) => {
      if (live) setState(r.ok ? "done" : "expired");
    });
    return () => {
      live = false;
    };
  }, [hydrated]);

  const next = !signedIn ? "/login" : step < 9 ? `/onboarding/${step}` : "/feed";

  if (state === "expired") {
    return (
      <AuthFrame title="This link has expired" step={3} lede={MSG.linkExpired}>
        {resent ? (
          <p
            role="status"
            className="rounded-[20px] border border-line bg-panel p-5 text-[15px] text-ink"
          >
            We sent a new link to {resent}. It works once and expires in 60 minutes.
          </p>
        ) : known ? (
          <>
            <Button onClick={() => resend(known)} disabled={form.formState.isSubmitting}>
              Send a new link
            </Button>
            {form.formState.errors.root && (
              <p
                role="alert"
                className="mt-3 rounded-[14px] bg-danger-soft px-4 py-3 text-[14px] font-semibold text-danger"
              >
                {form.formState.errors.root.message}
              </p>
            )}
          </>
        ) : (
          <form
            noValidate
            className="space-y-5"
            onSubmit={form.handleSubmit(({ email }) => resend(email))}
          >
            <FormField
              form={form}
              name="email"
              label="Email"
              kind="email"
              autoComplete="email"
              autoCapitalize="none"
            />
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Send a new link
            </Button>
          </form>
        )}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title={state === "done" ? "Your email is confirmed" : "Confirming…"}
      step={8}
      lede={
        state === "done"
          ? "Posting, commenting, voting and messaging are now open to you."
          : undefined
      }
    >
      {state === "done" && <Button onClick={() => router.push(next)}>Continue</Button>}
    </AuthFrame>
  );
}
