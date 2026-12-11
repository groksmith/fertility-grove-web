"use client";

/* One appointment list: questions grouped by topic, editable, reorderable,
   and ready to copy, print, share, or share with a linked partner. */

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  History,
  Pencil,
  Plus,
  Printer,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { DetailSkeleton, EmptyState, FormField, useUnsavedGuard } from "@/components/shared";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { Dialog } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { familyService, useSharedItem, useSharedItems } from "@/features/family";
import {
  type AppointmentShareInput,
  appointmentQuestionSchema,
  appointmentShareSchema,
  guideService,
  useAppointmentList,
} from "@/features/guide";
import { useCopy } from "@/hooks/useCopy";
import { appointmentType, minutesSince } from "@/lib/api/enums";
import { plural, timeAgo } from "@/lib/format";
import { useStore } from "@/lib/mock-server";
import type { AppointmentList, AppointmentQuestion } from "@/types/domain";

const AI_LABEL = "AI, not a doctor. Check with your doctor before acting on this.";

export default function AppointmentListPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // A list the partner shared opens through the share, View only unless they allowed Edit.
  const sharedId = useSearchParams().get("shared");
  const query = useAppointmentList(id, !sharedId);
  const shared = useSharedItem(sharedId);
  // The owner's own list, if shared with the partner: its share, for the change history.
  const linked = useStore((s) => s.partner.linked);
  useSharedItems(!sharedId && linked);
  const ownShareId = useStore((s) =>
    sharedId
      ? undefined
      : s.family.items.find(
          (i) => i.kind === "appointment-list" && i.refId === id && i.owner === "me",
        )?.sharedId,
  );
  const ownShare = useSharedItem(ownShareId ?? null);
  const shareData = shared.data ?? ownShare.data;
  const history = shareData?.list?.history ?? [];
  // Only the list's owner can put an earlier version back (PRD §7a criterion 4).
  const canRestore = !!shareData?.sharedByMe;
  const [sharedQs, setSharedQs] = useState<AppointmentQuestion[] | null>(null);
  const demo = useStore((s) => s.demo);
  const own = useStore((s) => s.appointmentLists.find((l) => l.id === id));
  const fromShare = shared.data?.list;
  const list: AppointmentList | undefined = !sharedId
    ? own
    : fromShare
      ? {
          id,
          type: appointmentType(fromShare.appointmentType),
          date: fromShare.appointmentDate ?? undefined,
          questions:
            sharedQs ??
            (fromShare.questions ?? []).map((q, i) => ({
              id: `${id}-${i}`,
              topic: q.topic ?? "",
              text: q.text ?? "",
            })),
          daysAgo: 0,
        }
      : undefined;
  const canEdit = !sharedId || !!shared.data?.canEdit;
  /** Edits show at once; a refusal takes them back and says why. */
  const save = async (next: AppointmentQuestion[]) => {
    if (!list) return false;
    if (sharedId) {
      setSharedQs(next);
      const r = await familyService.saveSharedList(sharedId, list, next);
      if (!r.ok) {
        setSharedQs(null);
        toast(r.error);
      }
      return r.ok;
    }
    const r = await guideService.updateList(list.id, next);
    if (!r.ok) toast(r.error);
    return r.ok;
  };
  const partner = useStore((s) => s.partner);
  const [, copy] = useCopy();
  const [editing, setEditing] = useState<string | null>(null);
  const editForm = useForm({
    resolver: zodResolver(appointmentQuestionSchema),
    defaultValues: { text: "" },
  });
  const draft = useWatch({ control: editForm.control, name: "text" });
  const [adding, setAdding] = useState(false);
  const addForm = useForm({
    resolver: zodResolver(appointmentQuestionSchema),
    defaultValues: { text: "" },
  });
  const newQ = useWatch({ control: addForm.control, name: "text" });
  const [share, setShare] = useState(false);
  const shareForm = useForm({
    resolver: zodResolver(appointmentShareSchema),
    defaultValues: { access: ["View"] as AppointmentShareInput["access"] },
  });
  // A question being edited, or a new one typed but not added.
  const editingQ = list?.questions.find((q) => q.id === editing);
  /** The guard's Save: resolves once the list is saved, so "Save and leave" waits for it. */
  const commitEdit = async () => {
    if (!list || !editingQ || !draft.trim()) return false;
    const saved = await save(
      list.questions.map((x) => (x.id === editingQ.id ? { ...x, text: draft.trim() } : x)),
    );
    if (saved) setEditing(null);
    return saved;
  };
  const guard = useUnsavedGuard({
    dirty: (!!editingQ && draft.trim() !== editingQ.text) || (adding && !!newQ.trim()),
    onSave: editingQ ? commitEdit : undefined,
  });

  const loading = sharedId
    ? !demo && shared.isPending
    : !demo && query.isPending && (!list || !list.questions.length);
  if (loading) return <DetailSkeleton />;
  if (!list) {
    return (
      <EmptyState
        art="bookmark"
        title="This list isn't available."
        action={<LinkButton href="/guide/appointments">Back to your lists</LinkButton>}
      />
    );
  }

  const qs = list.questions;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= qs.length) return;
    const next = [...qs];
    const a = next[i];
    const b = next[j];
    if (!a || !b) return;
    next[i] = b;
    next[j] = a;
    save(next);
  };
  const asText = () =>
    `${list.type}${list.date ? ` · ${list.date}` : ""}\n\n${qs.map((q, i) => `${i + 1}. ${q.text}`).join("\n")}\n\n${AI_LABEL}`;

  const topics = Array.from(new Set(qs.map((q) => q.topic)));
  const dateLabel = list.date
    ? new Date(`${list.date}T12:00`).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "No date set";

  return (
    <>
      <Link
        href="/guide/appointments"
        className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink print:hidden"
      >
        <ArrowLeft size={16} /> Appointment questions
      </Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="serif text-[28px] leading-[1.1] lg:text-[32px]">{list.type}</h1>
          <p className="tabular mt-2 text-[15px] text-ink-soft">
            {dateLabel} · {qs.length} questions in {topics.length} topics
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button
            variant="secondary"
            onClick={() => {
              copy(asText());
              toast("List copied");
            }}
          >
            <Copy size={16} /> Copy
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer size={16} /> Print or save as PDF
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                if (navigator.share) await navigator.share({ title: list.type, text: asText() });
                else {
                  copy(asText());
                  toast("Sharing isn't available here, so we copied the list");
                }
              } catch {
                /* the member closed the share sheet */
              }
            }}
          >
            <Share2 size={16} /> Share
          </Button>
          {!sharedId && (
            <Button onClick={() => setShare(true)}>
              <Users size={16} /> Share with partner
            </Button>
          )}
        </div>
      </header>

      <Panel className="p-5 sm:p-7">
        {topics.map((t) => (
          <section key={t} className="mb-7 last:mb-0">
            <h2 className="mb-3 text-[17px] font-semibold">{t}</h2>
            <ol className="space-y-2">
              {qs.map((q, i) =>
                q.topic !== t ? null : (
                  <li
                    key={q.id}
                    className="flex items-start gap-3 rounded-[14px] bg-raised px-4 py-3"
                  >
                    <span className="tabular mt-0.5 w-6 shrink-0 text-[14px] font-semibold text-muted">
                      {i + 1}.
                    </span>
                    {editing === q.id ? (
                      <form
                        className="flex-1 space-y-2"
                        onSubmit={editForm.handleSubmit(({ text }) => {
                          if (!text.trim()) return;
                          save(qs.map((x) => (x.id === q.id ? { ...x, text: text.trim() } : x)));
                          setEditing(null);
                        })}
                      >
                        <FormField
                          form={editForm}
                          name="text"
                          label="Question"
                          counterMax={300}
                          kind="textarea"
                          max={300}
                          hardStop
                          rows={2}
                          autoFocus
                        />
                        <div className="flex gap-2">
                          <Button type="submit" size="sm">
                            Save
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="flex-1 text-[15px] leading-relaxed text-ink">{q.text}</p>
                        {canEdit && (
                          <span className="flex shrink-0 print:hidden">
                            <IconButton
                              label="Move up"
                              onClick={() => move(i, -1)}
                              disabled={i === 0}
                            >
                              <ArrowUp size={16} />
                            </IconButton>
                            <IconButton
                              label="Move down"
                              onClick={() => move(i, 1)}
                              disabled={i === qs.length - 1}
                            >
                              <ArrowDown size={16} />
                            </IconButton>
                            <IconButton
                              label="Edit question"
                              onClick={() => {
                                setEditing(q.id);
                                editForm.reset({ text: q.text });
                              }}
                            >
                              <Pencil size={16} />
                            </IconButton>
                            <IconButton
                              label="Delete question"
                              onClick={() => save(qs.filter((x) => x.id !== q.id))}
                            >
                              <Trash2 size={16} />
                            </IconButton>
                          </span>
                        )}
                      </>
                    )}
                  </li>
                ),
              )}
            </ol>
          </section>
        ))}

        {canEdit && (
          <div className="mt-6 print:hidden">
            {adding ? (
              <form
                className="space-y-3"
                onSubmit={addForm.handleSubmit(({ text }) => {
                  if (!text.trim()) return;
                  save([
                    ...qs,
                    { id: `aq-${Date.now()}`, topic: "My own questions", text: text.trim() },
                  ]);
                  addForm.reset();
                  setAdding(false);
                })}
              >
                <FormField
                  form={addForm}
                  name="text"
                  label="Your question"
                  counterMax={300}
                  maxLength={300}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <Button variant="quiet" onClick={() => setAdding(true)} disabled={qs.length >= 30}>
                <Plus size={16} /> Add a question
              </Button>
            )}
            {qs.length >= 30 && (
              <p className="mt-2 text-[13px] text-muted">A list holds up to 30 questions.</p>
            )}
          </div>
        )}
        <p className="mt-6 text-[13px] font-semibold text-blue-ink">{AI_LABEL}</p>
      </Panel>

      {history.length > 0 && (
        <Panel className="mt-4 p-5 sm:p-7 print:hidden">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <History size={17} aria-hidden /> Changes
          </h2>
          <ol className="mt-3 space-y-3">
            {history.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-raised p-3"
              >
                <p className="text-[14px] text-ink-soft">
                  {v.restoredFromId ? "Restored by " : "Changed by "}
                  {v.savedByMe ? "you" : v.savedByFirstName || "your partner"},{" "}
                  {timeAgo(minutesSince(v.savedAt))} ·{" "}
                  {plural((v.questions ?? []).length, "question")}
                </p>
                {canRestore && shareData && (
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center text-[13px] font-semibold text-accent hover:underline max-md:min-h-11"
                    onClick={async () => {
                      const r = await familyService.restoreList(shareData.id, v.id);
                      toast(r.ok ? "Earlier version restored" : r.error);
                    }}
                  >
                    Restore this version
                  </button>
                )}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {!sharedId && (
        <div className="mt-4 flex justify-end print:hidden">
          <Button
            variant="ghost"
            onClick={async () => {
              const r = await guideService.deleteList(list.id);
              if (!r.ok) return toast(r.error);
              router.push("/guide/appointments");
              toast("List deleted");
            }}
          >
            <Trash2 size={16} /> Delete list
          </Button>
        </div>
      )}

      <Dialog open={share} onClose={() => setShare(false)} title="Share with your partner">
        {partner.linked ? (
          <form
            className="space-y-5"
            onSubmit={shareForm.handleSubmit(async ({ access }) => {
              const a = access[0] === "Edit" ? "edit" : "view";
              const r = await familyService.share({
                kind: "appointment-list",
                refId: list.id,
                title: `${list.type} questions`,
                access: a,
              });
              if (!r.ok) return toast(r.error);
              setShare(false);
              toast(`Shared with ${partner.firstName}`);
            })}
          >
            <Controller
              control={shareForm.control}
              name="access"
              render={({ field }) => (
                <Choices
                  legend={`What can ${partner.firstName} do?`}
                  options={["View", "Edit"] as const}
                  value={field.value}
                  onChange={field.onChange}
                  columns={2}
                />
              )}
            />
            <Button type="submit">Share</Button>
          </form>
        ) : (
          <div>
            <p className="text-[15px] leading-relaxed text-ink-soft">
              Once your partner joins with their own private account, you can share question lists
              with them in your family space.
            </p>
            <LinkButton href="/family" className="mt-5">
              Invite your partner
            </LinkButton>
          </div>
        )}
      </Dialog>
      {guard.ui}
    </>
  );
}
