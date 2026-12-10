"use client";

/* A shared journey summary or Grove Guide answer, read-only (PRD §7a: both are View only). The
   other kinds open their own pages: notes, articles and question lists. */

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DetailSkeleton, EmptyState } from "@/components/shared";
import { LinkButton } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { type SharedView, toSharedView, useSharedItem } from "@/features/family";
import { type State, useStore } from "@/lib/mock-server";

const AI_LABEL = "AI, not a doctor. Check with your doctor before acting on this.";

/** "2027-01-12" as a local day: "January 12, 2027". */
function day(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** The offline demo's own items, read from the local store. */
function localView(s: State, id: string): SharedView | undefined {
  const item = s.family.items.find((i) => i.id === id || i.sharedId === id);
  if (item?.owner !== "me") return undefined;
  const base = { title: item.title, sharedBy: "you", daysAgo: item.daysAgo };
  if (item.kind === "journey-summary") {
    const { stages, treatments, nextDate, diagnoses, paths } = s.me;
    return {
      ...base,
      kind: "journey-summary",
      journey: { stages, treatments, nextDate, diagnoses, paths },
    };
  }
  if (item.kind === "guide-answer") {
    const turn = s.guideChats.flatMap((c) => c.turns).find((t) => t.id === item.refId);
    if (!turn) return undefined;
    return {
      ...base,
      kind: "guide-answer",
      answer: { question: turn.question, paragraphs: turn.answer, askedAt: "" },
    };
  }
  return undefined;
}

function Row({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="grid gap-1 border-line border-t py-3 sm:grid-cols-[200px_1fr]">
      <dt className="text-[14px] font-semibold text-muted">{label}</dt>
      <dd className="text-[16px] text-ink">{values.length ? values.join(", ") : "Not shared"}</dd>
    </div>
  );
}

export default function SharedItemPage() {
  const { id } = useParams<{ id: string }>();
  const shared = useSharedItem(id);
  const s = useStore();
  const view = s.demo ? localView(s, id) : shared.data && toSharedView(shared.data);

  if (!s.demo && shared.isPending) return <DetailSkeleton />;
  if (!view) {
    return (
      <EmptyState
        art="roots"
        title="This item isn't available."
        action={<LinkButton href="/family">Family space</LinkButton>}
      />
    );
  }

  const by = view.sharedBy === "you" ? "Shared by you" : `Shared by ${view.sharedBy}`;
  const when =
    view.daysAgo <= 0 ? "today" : view.daysAgo === 1 ? "yesterday" : `${view.daysAgo} days ago`;

  return (
    <>
      <Link
        href="/family"
        className="mb-3 -ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} /> Family space
      </Link>
      <Panel className="p-6 sm:p-8">
        <p className="text-[13px] font-semibold text-muted">
          {view.kind === "journey-summary" ? "Journey summary" : "Grove Guide answer"}
        </p>
        <h1 className="serif mt-1 text-[28px] leading-[1.1] lg:text-[32px]">
          {view.kind === "guide-answer" ? view.answer?.question || view.title : view.title}
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          {by} · {when} · View only
        </p>

        {view.journey && (
          <dl className="mt-6 max-w-[720px]">
            <Row label="Where they are" values={view.journey.stages} />
            <Row label="Treatments" values={view.journey.treatments} />
            <Row
              label="Next treatment date"
              values={view.journey.nextDate ? [day(view.journey.nextDate)] : []}
            />
            <Row label="Diagnosis" values={view.journey.diagnoses} />
            <Row label="Path" values={view.journey.paths} />
          </dl>
        )}

        {view.answer && (
          <div className="mt-6 max-w-[66ch]">
            <div className="space-y-3 text-[16px] leading-relaxed text-ink">
              {view.answer.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <p className="mt-4 text-[13px] font-semibold text-blue-ink">{AI_LABEL}</p>
            {view.answer.askedAt && (
              <p className="mt-1 text-[13px] text-muted">Asked {day(view.answer.askedAt)}</p>
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
