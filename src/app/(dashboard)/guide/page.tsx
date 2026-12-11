"use client";

/* Grove Guide. The screen's question: what can I ask, and what will it cost?
   The balance and refill date sit under the title; past chats on the left,
   the conversation on the right, the question box always in reach. */

import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, CalendarCheck, Plus, ThumbsDown, ThumbsUp, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { GroupCover } from "@/components/art/Brand";
import { Spot } from "@/components/art/Scenes";
import { Crisis } from "@/components/common/Crisis";
import { useResult } from "@/components/common/Safety";
import { FormField, PageHeader, SampleTag } from "@/components/shared";
import { Button, LinkButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { creditSettings, creditsLow, creditTotal, useCredits } from "@/features/credits";
import { familyService, useSharedItems } from "@/features/family";
import { useGroups } from "@/features/groups";
import {
  GUIDE_STARTERS,
  guideQuestionSchema,
  guideRatingSchema,
  guideService,
  useGuideChat,
  useGuideChats,
  useStarterQuestions,
} from "@/features/guide";
import { plural } from "@/lib/format";
import { useStore } from "@/lib/mock-server";
import { formatDate } from "@/lib/rules/credits";
import type { GuideTurn } from "@/types/domain";

const AI_LABEL = "AI, not a doctor. Check with your doctor before acting on this.";

function Turn({ chatId, turn, balance }: { chatId: string; turn: GuideTurn; balance: number }) {
  const groups = useStore((s) => s.groups);
  const [reasonOpen, setReasonOpen] = useState(false);
  const form = useForm({
    resolver: zodResolver(guideRatingSchema),
    defaultValues: { reason: "" },
  });
  const rate = async (rating: "helpful" | "not-helpful", reason?: string) => {
    const r = await guideService.rate(chatId, turn.id, rating, reason);
    if (!r.ok) toast(r.error);
  };
  // PRD §7a: a member can share single Guide answers with their partner, View only. A crisis
  // reply stays private (PRD §17).
  const partner = useStore((s) => s.partner);
  const shared = useStore((s) =>
    s.family.items.some((i) => i.kind === "guide-answer" && i.refId === turn.id),
  );
  const [shareOpen, setShareOpen] = useState(false);
  const share = async () => {
    const r = await familyService.share({
      kind: "guide-answer",
      refId: turn.id,
      title: turn.question,
      access: "view",
    });
    if (!r.ok) return toast(r.error);
    setShareOpen(false);
    toast(`Shared with ${partner.firstName}`);
  };
  return (
    <li className="rise space-y-3">
      <div className="ml-auto w-fit max-w-[85%] rounded-[20px] rounded-br-[5px] bg-accent px-4 py-3 text-[15px] leading-relaxed text-white">
        {turn.question}
      </div>
      <div className="max-w-[92%] rounded-[20px] rounded-bl-[5px] bg-blue-tint px-5 py-4">
        {turn.streaming ? (
          turn.answer.length ? (
            <div className="space-y-2.5">
              {turn.answer.map((p, i) => (
                <p key={i} className="text-[15px] leading-relaxed text-ink">
                  {p}
                </p>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5" aria-busy="true">
              <Skeleton className="h-4 w-4/5 bg-white" />
              <Skeleton className="h-4 w-3/5 bg-white" />
            </div>
          )
        ) : turn.kind === "crisis" ? (
          <div className="space-y-3">
            {turn.answer.map((p) => (
              <p key={p} className="text-[15px] leading-relaxed text-ink">
                {p}
              </p>
            ))}
            <Crisis />
            <p className="text-[13px] text-blue-ink">No credits used. This chat stays private.</p>
          </div>
        ) : (
          <>
            <div className="space-y-2.5">
              {turn.answer.map((p) => (
                <p key={p} className="text-[15px] leading-relaxed text-ink">
                  {p}
                </p>
              ))}
            </div>
            {turn.citations.length > 0 && (
              <div className="mt-4">
                <p className="text-[13px] font-semibold text-blue-ink">From the reviewed library</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {turn.citations.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/learn/${c.slug}`}
                        className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[14px] font-semibold text-ink"
                      >
                        <BookOpen size={15} /> {c.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {turn.groups.length > 0 && (
              <div className="mt-4">
                <p className="text-[13px] font-semibold text-blue-ink">People talking about this</p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {turn.groups.slice(0, 2).map((id) => {
                    const g = groups.find((x) => x.id === id);
                    const name = g?.name ?? turn.groupNames?.[id];
                    return name ? (
                      <li key={id}>
                        <Link
                          href={`/groups/${id}`}
                          className={`press inline-flex h-9 items-center gap-2 rounded-full bg-white pr-3.5 text-[14px] font-semibold text-ink ${g ? "pl-1" : "pl-3.5"}`}
                        >
                          {g && <GroupCover group={g} size={28} className="rounded-full" />} {name}
                        </Link>
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>
            )}
            <p className="mt-4 text-[13px] font-semibold text-blue-ink">{turn.label ?? AI_LABEL}</p>
          </>
        )}
      </div>
      <div
        className="flex flex-wrap items-center gap-2 pl-1 text-[13px] text-muted"
        hidden={turn.streaming}
      >
        {turn.kind !== "crisis" && (
          <span className="tabular">
            {plural(turn.cost, "credit")} used · {balance} left
          </span>
        )}
        <span className="flex-1" />
        {turn.kind !== "crisis" && !shared && (
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="press inline-flex h-8 items-center gap-1.5 rounded-full bg-raised px-3 font-semibold text-ink-soft hover:text-ink"
          >
            <Users size={14} /> Share with partner
          </button>
        )}
        {turn.rating ? (
          <span>
            {turn.rating === "helpful" ? "You found this helpful" : "Thanks, that helps us improve"}
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => rate("helpful")}
              className="press inline-flex h-8 items-center gap-1.5 rounded-full bg-raised px-3 font-semibold text-ink-soft hover:text-ink"
            >
              <ThumbsUp size={14} /> Helpful
            </button>
            <button
              type="button"
              onClick={() => setReasonOpen(true)}
              className="press inline-flex h-8 items-center gap-1.5 rounded-full bg-raised px-3 font-semibold text-ink-soft hover:text-ink"
            >
              <ThumbsDown size={14} /> Not helpful
            </button>
          </>
        )}
      </div>
      <Dialog open={shareOpen} onClose={() => setShareOpen(false)} title="Share with your partner">
        {partner.linked ? (
          <div>
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Share this answer with {partner.firstName}? They can read it in your family space.
              They can't see the rest of this chat.
            </p>
            <Button className="mt-5" onClick={() => void share()}>
              Share
            </Button>
          </div>
        ) : (
          <div>
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Once your partner joins with their own private account, you can share Grove Guide
              answers with them in your family space.
            </p>
            <LinkButton href="/family" className="mt-5">
              Invite your partner
            </LinkButton>
          </div>
        )}
      </Dialog>
      <Dialog open={reasonOpen} onClose={() => setReasonOpen(false)} title="What was missing?">
        <form
          onSubmit={form.handleSubmit(({ reason }) => {
            setReasonOpen(false);
            void rate("not-helpful", reason.trim() || undefined);
          })}
          className="space-y-4"
        >
          <FormField
            form={form}
            name="reason"
            label="Tell us why"
            optional
            kind="textarea"
            rows={3}
            max={300}
            hardStop
            data-autofocus
          />
          <Button type="submit">Send</Button>
        </form>
      </Dialog>
    </li>
  );
}

function GuideScreen() {
  const s = useStore();
  const params = useSearchParams();
  const router = useRouter();
  useCredits();
  useGroups();
  useGuideChats();
  useSharedItems(s.partner.linked);
  const apiStarters = useStarterQuestions().data;
  // The most recent chat until the member picks one (or "New chat", which picks none).
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const chats = s.guideChats.filter((c) => c.turns.length || c.remote);
  const chatId = picked === undefined ? (chats[0]?.id ?? null) : picked;
  const setChatId = (id: string | null) => setPicked(id);
  const chatQuery = useGuideChat(chatId);
  const [asking, setAsking] = useState(false);
  const abort = useRef<AbortController | null>(null);
  // Leaving the Guide cancels an answer still being written (nothing is charged).
  useEffect(() => () => abort.current?.abort(), []);
  const form = useForm({
    resolver: zodResolver(guideQuestionSchema),
    defaultValues: { question: params.get("q") ?? "" },
  });
  const q = useWatch({ control: form.control, name: "question" });
  const [outOfCredits, setOutOfCredits] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  // Deleting one chat is permanent too (PRD §17 criterion 9): asked first, like Delete all.
  const [confirmOne, setConfirmOne] = useState<{ id: string; title: string } | null>(null);
  const { ui } = useResult();
  const end = useRef<HTMLDivElement>(null);

  const balance = creditTotal(s);
  const settings = creditSettings(s);
  const refill = formatDate(settings.refill);
  const chat = s.guideChats.find((c) => c.id === chatId);
  const loadingChat = !s.demo && !!chat?.remote && !chat.turns.length && chatQuery.isPending;
  const consent = s.me.healthConsent;
  // The API's starter questions; the prototype's while it has none (samples while empty).
  const fromApi = !!apiStarters?.length;
  const starterKey =
    !fromApi && consent ? s.me.diagnoses.find((d) => GUIDE_STARTERS[d]) : undefined;
  const starters = fromApi
    ? apiStarters
    : (GUIDE_STARTERS[starterKey ?? "default"] ?? GUIDE_STARTERS.default);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the turn count is the trigger, not an input: scroll to the newest turn each time one is added
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [chat?.turns.length]);

  const ask = async (text: string) => {
    if (asking || !text.trim()) return;
    const controller = new AbortController();
    abort.current = controller;
    setAsking(true);
    form.reset({ question: "" });
    const r = await guideService.ask(chatId, text, {
      signal: controller.signal,
      onChat: (id) => setChatId(id),
    });
    if (controller.signal.aborted) return;
    setAsking(false);
    if (!r.ok) {
      // The question goes back in the box, unless the member has started another.
      if (!form.getValues("question")) form.setValue("question", text);
      if (r.code === "credits") setOutOfCredits(true);
      else if (r.error) toast(r.error);
      setChatId(chatId);
      return;
    }
    setOutOfCredits(false);
    setChatId(r.id ?? null);
    if (params.get("q")) router.replace("/guide");
  };

  return (
    <>
      <PageHeader
        title="Grove Guide"
        lede={
          <>
            <span className="tabular font-semibold text-ink">{plural(balance, "credit")}</span> left
            · free credits refill on {refill}. Answers come only from the clinician-reviewed
            library.
          </>
        }
        art={<Spot kind="lantern" size={88} className="hidden sm:block" />}
        actions={
          <>
            <LinkButton href="/guide/appointments" variant="secondary">
              <CalendarCheck size={16} /> Appointment questions
            </LinkButton>
            <LinkButton href="/credits" variant="ghost">
              Buy credits
            </LinkButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside aria-label="Your chats" className="order-2 lg:order-1">
          <Panel className="p-3">
            <Button variant="quiet" className="w-full" onClick={() => setChatId(null)}>
              <Plus size={16} /> New chat
            </Button>
            {chats.length ? (
              <ul className="mt-2 space-y-0.5">
                {chats.map((c) => (
                  <li key={c.id} className="group flex items-center">
                    <button
                      type="button"
                      onClick={() => setChatId(c.id)}
                      aria-current={c.id === chatId ? "true" : undefined}
                      className={`press min-w-0 flex-1 truncate rounded-[10px] px-3 py-2.5 text-left text-[14px] ${c.id === chatId ? "bg-raised font-semibold text-ink ring-1 ring-line" : "text-ink-soft hover:bg-raised"}`}
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete chat ${c.title}`}
                      onClick={() => setConfirmOne({ id: c.id, title: c.title })}
                      className="press grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-danger"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 pt-3 pb-1 text-[13px] text-muted">
                Your chats stay private. Nobody else, including your partner, sees them unless you
                share an answer.
              </p>
            )}
            {chats.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmAll(true)}
                className="mt-2 w-full rounded-[10px] px-3 py-2 text-left text-[13px] font-semibold text-muted hover:text-danger"
              >
                Delete all chats
              </button>
            )}
          </Panel>
        </aside>

        <Panel className="order-1 flex min-h-[560px] flex-col lg:order-2">
          <div className="flex-1 p-5 sm:p-7">
            {loadingChat ? (
              <div className="space-y-4" aria-busy="true">
                <Skeleton className="ml-auto h-12 w-1/2" />
                <Skeleton className="h-28 w-4/5" />
              </div>
            ) : chat?.turns.length ? (
              <ul className="space-y-8" aria-live="polite">
                {chat.turns.map((t) => (
                  <Turn key={t.id} chatId={chat.id} turn={t} balance={balance} />
                ))}
              </ul>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <Spot kind="lantern" size={180} />
                <h2 className="mt-3 text-[20px] font-semibold">
                  Ask about your diagnosis, a treatment step or your next appointment
                </h2>
                <p className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[14px] text-muted">
                  {starterKey
                    ? `Suggested for ${starterKey.toLowerCase().replace("pcos", "PCOS")}`
                    : "A few places to start"}
                  {/* The prototype's questions while the admins have set none (samples while
                      empty): marked, as every stand-in is. */}
                  {apiStarters?.length === 0 && !s.demo && <SampleTag />}
                </p>
                <ul className="mt-5 flex w-full max-w-xl flex-col gap-2">
                  {starters.map((st) => (
                    <li key={st}>
                      <button
                        type="button"
                        onClick={() => form.setValue("question", st)}
                        className="press w-full rounded-[14px] bg-blue-tint px-4 py-3.5 text-left text-[15px] font-semibold text-blue-ink hover:brightness-[0.97]"
                      >
                        {st}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div ref={end} />
          </div>

          <form
            className="rounded-b-[20px] bg-raised p-4 sm:p-5"
            onSubmit={form.handleSubmit(({ question }) => ask(question))}
          >
            {outOfCredits ? (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-yellow-tint px-4 py-3 text-[14px] text-[var(--yellow-700)]">
                <span className="flex-1">
                  <strong className="font-semibold">You&apos;re out of credits.</strong> Free
                  credits refill on {refill}.
                </span>
                <LinkButton href="/credits" size="sm">
                  Buy credits
                </LinkButton>
              </div>
            ) : (
              creditsLow(s) && (
                // PRD §18's low-balance warning; the words wait on the PO (po-questions Q2).
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-yellow-tint px-4 py-3 text-[14px] text-[var(--yellow-700)]">
                  <span className="flex-1">
                    <strong className="font-semibold">
                      You have {plural(balance, "Grove Guide credit")} left.
                    </strong>{" "}
                    Free credits refill on {refill}.
                  </span>
                  <LinkButton href="/credits" size="sm">
                    Buy credits
                  </LinkButton>
                </div>
              )
            )}
            <FormField
              form={form}
              name="question"
              label="Your question"
              counterMax={1000}
              kind="textarea"
              max={1000}
              hardStop
              rows={3}
              placeholder="e.g. What should I ask about an endometrioma?"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                  void ask(form.getValues("question"));
              }}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="tabular flex-1 text-[14px] text-ink-soft">
                This question uses {plural(settings.questionCost, "credit")}. You have {balance}{" "}
                left.
              </p>
              <Button type="submit" disabled={!q.trim() || asking}>
                Ask
              </Button>
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <Toggle
                checked={s.useProfileAnswers && consent}
                onChange={(v) => guideService.setUseProfile(v)}
                disabled={!consent}
                label="Use my profile answers"
                description={
                  consent
                    ? "The Guide tailors answers to your diagnosis and stage."
                    : "Off because you withdrew health-data consent in Settings."
                }
              />
            </div>
            <p className="mt-4 text-[13px] text-muted">
              The Grove Guide shares reviewed information, not medical advice.
            </p>
          </form>
        </Panel>
      </div>

      <Dialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        title="Delete all chats?"
        description="Every Grove Guide chat will be removed. This can't be undone."
      >
        <div className="flex gap-2">
          <Button
            variant="danger"
            onClick={async () => {
              const r = await guideService.deleteAll();
              setConfirmAll(false);
              if (!r.ok) return toast(r.error);
              setChatId(null);
              toast("All chats deleted");
            }}
          >
            Delete all
          </Button>
          <Button variant="ghost" onClick={() => setConfirmAll(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={!!confirmOne}
        onClose={() => setConfirmOne(null)}
        title="Delete this chat?"
        description="The chat will be removed. This can't be undone."
      >
        <div className="flex gap-2">
          <Button
            variant="danger"
            onClick={async () => {
              const c = confirmOne;
              setConfirmOne(null);
              if (!c) return;
              const r = await guideService.deleteChat(c.id);
              if (!r.ok) return toast(r.error);
              if (c.id === chatId) setChatId(null);
              toast("Chat deleted");
            }}
          >
            Delete chat
          </Button>
          <Button variant="ghost" onClick={() => setConfirmOne(null)}>
            Cancel
          </Button>
        </div>
      </Dialog>
      {ui}
    </>
  );
}

export default function GuidePage() {
  return (
    <Suspense>
      <GuideScreen />
    </Suspense>
  );
}
