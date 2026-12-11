"use client";

/* Buy a credit pack (PRD §18). Members pay on Stripe's hosted checkout: Pay opens it, and Stripe
   sends them back here (`?purchase=`), where the purchase is confirmed. Fertility Grove never sees
   card details. The offline demo keeps the prototype's stand-in: no card fields, a demo notice,
   and the tester chooses the outcome. */

import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useResult } from "@/components/common/Safety";
import { FormSkeleton, PageHeader } from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import {
  creditService,
  creditSettings,
  creditTotal,
  pendingPurchase,
  useCredits,
} from "@/features/credits";
import { plural } from "@/lib/format";
import { useStore } from "@/lib/mock-server";
import { usd } from "@/lib/rules/credits";
import { checks } from "@/lib/rules/validation";

/** How often, and how many times, to ask whether a payment Stripe just took has landed. */
const CONFIRM_TRIES = 5;
const CONFIRM_EVERY_MS = 2000;

function Checkout() {
  const params = useSearchParams();
  const router = useRouter();
  const s = useStore();
  const credits = useCredits();
  const { packs } = creditSettings(s);
  const [packName, setPackName] = useState<string[]>([]);
  const [email, setEmail] = useState(s.me.email);
  const [emailErr, setEmailErr] = useState<string>();
  const [result, setResult] = useState<"paid" | "failed" | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // Back from Stripe: what the confirmed purchase added, for the success screen.
  const [added, setAdded] = useState<{ credits: number; balance: number } | null>(null);
  const { handle, ui } = useResult();
  // The member's pick, else the pack the credits page linked to (?pack=), else the middle one.
  const pack =
    packs.find((p) => p.name === packName[0]) ??
    packs.find((p) => p.id === params.get("pack")) ??
    packs[1] ??
    packs[0];

  // Stripe returns with the purchase in the URL (or its own session id, the purchase then being
  // the one this tab started). Only then is anything confirmed.
  // A cancelled payment comes back with `checkout=cancelled`: nothing to confirm, pick again.
  const cancelled = params.get("checkout") === "cancelled";
  const returned = cancelled
    ? null
    : (params.get("purchase") ?? (params.get("session_id") ? pendingPurchase.get() : null));
  const confirming = !s.demo && !!returned && result === null;

  useEffect(() => {
    if (s.demo || !returned) return;
    let cancelled = false;
    (async () => {
      for (let i = 0; i < CONFIRM_TRIES && !cancelled; i++) {
        const r = await creditService.confirm(returned);
        if (cancelled) return;
        if (!r.ok) {
          setError(r.error);
          setResult("failed");
          return;
        }
        if (r.status === "paid") {
          setAdded({ credits: r.credits, balance: r.balance });
          setResult("paid");
          return;
        }
        if (r.status === "failed") {
          setResult("failed");
          return;
        }
        await new Promise((done) => setTimeout(done, CONFIRM_EVERY_MS));
      }
      // Still settling: the purchase shows as pending in the history until Stripe confirms it.
      if (!cancelled) router.replace("/credits");
    })();
    return () => {
      cancelled = true;
    };
  }, [s.demo, returned, router]);

  if (!s.demo && (credits.isPending || confirming) && result === null) return <FormSkeleton />;
  if (!pack) return <FormSkeleton />;

  /** The demo's stand-in: the tester picks the outcome; nothing leaves the browser. */
  const payDemo = (outcome: "paid" | "failed") => {
    const e = checks.email(email);
    setEmailErr(e);
    if (e) return;
    const r = creditService.buyDemo(pack.id, outcome);
    if (!r.ok && r.code === "unconfirmed") {
      handle(r);
      return;
    }
    if (!r.ok && outcome === "paid") {
      setError(r.error);
      return;
    }
    setError(undefined);
    setResult(outcome);
  };

  /** A member: open Stripe's checkout for this pack. Resolves here only if it couldn't open. */
  const pay = async () => {
    setBusy(true);
    const r = await creditService.checkout(pack.id);
    if (!r.ok) {
      setBusy(false);
      if (r.code === "unconfirmed") handle(r);
      else setError(r.error);
    }
  };

  if (result === "paid") {
    const purchase = s.credits.purchases.find((p) => p.id === returned);
    return (
      <Panel className="mx-auto flex max-w-xl flex-col items-center p-8 text-center">
        <CheckCircle2 size={48} className="text-accent" />
        <h1 className="serif mt-4 text-[36px] leading-tight">
          {added?.credits ?? pack.credits} credits added
        </h1>
        <p className="tabular mt-2 text-[15px] text-ink-soft">
          You now have {plural(added?.balance ?? creditTotal(s), "credit")}.
          {s.demo ? (
            <>
              {" "}
              A receipt for {usd(pack.price)} (tax included) is on its way to {email}.
            </>
          ) : (
            purchase && (
              <>
                {" "}
                A receipt for {usd(purchase.price)} (tax included) is on its way to {s.me.email}.
              </>
            )
          )}
        </p>
        <div className="mt-6 flex gap-2">
          <LinkButton href="/guide">Ask the Guide</LinkButton>
          <LinkButton href="/credits" variant="ghost">
            Back to credits
          </LinkButton>
        </div>
      </Panel>
    );
  }

  return (
    <>
      <Link
        href="/credits"
        className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} /> AI credits
      </Link>
      <PageHeader
        title="Buy credits"
        lede="Pick a pack. Payment happens on a secure page run by our payment provider."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="space-y-6 p-6 sm:p-7">
          <Choices
            legend="Credit pack"
            options={packs.map((p) => p.name)}
            value={pack ? [pack.name] : []}
            onChange={setPackName}
            columns={3}
          />
          {/* Members give their receipt email on Stripe's page; the demo has no Stripe. */}
          {s.demo && (
            <>
              <Field label="Email for receipt" error={emailErr}>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  autoCapitalize="none"
                />
              </Field>
              <div className="rounded-[14px] bg-yellow-tint p-4 text-[14px] leading-relaxed text-[var(--yellow-700)]">
                <strong className="font-semibold">Demo checkout. No card is charged.</strong> In the
                real product this step opens Stripe&apos;s secure page; Fertility Grove never sees
                card details.
              </div>
            </>
          )}
          {cancelled && result === null && !error && (
            <p role="status" className="rounded-[14px] bg-raised p-4 text-[14px] text-ink-soft">
              You cancelled the payment, so no credits were added. Pick a pack to try again.
            </p>
          )}
          {result === "failed" && (
            <p
              role="alert"
              className="rounded-[14px] bg-danger-soft p-4 text-[14px] font-semibold text-danger"
            >
              Your payment didn&apos;t go through, and no credits were added. Please try again.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-[14px] bg-danger-soft p-4 text-[14px] font-semibold text-danger"
            >
              {error}
            </p>
          )}
        </Panel>

        <aside>
          <Panel className="p-6">
            <h2 className="text-[16px] font-semibold">Summary</h2>
            <dl className="mt-4 space-y-2 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-muted">{pack.name} pack</dt>
                <dd className="tabular">{pack.credits} credits</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Price, tax included</dt>
                <dd className="tabular font-semibold">{usd(pack.price)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-[14px] font-semibold text-ink">Packs are non-refundable.</p>
            <p className="mt-1 text-[13px] text-muted">
              Purchased credits never expire. Free credits are used first.
            </p>
            <Button
              className="mt-5 w-full"
              disabled={busy}
              onClick={() => (s.demo ? payDemo("paid") : pay())}
            >
              <Lock size={16} /> Pay {usd(pack.price)}
            </Button>
            {s.demo && (
              <Button variant="ghost" className="mt-2 w-full" onClick={() => payDemo("failed")}>
                Simulate a failed payment
              </Button>
            )}
          </Panel>
        </aside>
      </div>
      {ui}
    </>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense>
      <Checkout />
    </Suspense>
  );
}
