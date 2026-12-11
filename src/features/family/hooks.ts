/* Queries that fill the store's `family` slice (shared items, notes, Past family notes, activity),
   which the family screens read. */

import { daysSince, familyAccess, familyKind, minutesSince } from "@/lib/api/enums";
import { labelsOf } from "@/lib/api/options";
import { useCachedPages, useCachedQuery } from "@/lib/api/query";
import { isApiId } from "@/lib/api/samples";
import { paragraphs } from "@/lib/format";
import type { State } from "@/lib/mock-server";
import type { FamilyActivity, FamilyItem, FamilyNote, NoteVersion } from "@/types/domain";
import {
  type FamilyActivityDto,
  type FamilyNoteDto,
  type FamilyNoteVersionDto,
  familyApi,
  type PastNoteDto,
  type SharedItemDetailDto,
  type SharedItemDto,
} from "./api";

export const familyKeys = {
  all: ["family"] as const,
  shared: ["family", "shared"] as const,
  sharedItem: (id: string) => ["family", "shared", id] as const,
  notes: ["family", "notes"] as const,
  note: (id: string) => ["family", "notes", id] as const,
  past: ["family", "past"] as const,
  pastNote: (id: string) => ["family", "past", id] as const,
  activity: ["family", "activity"] as const,
};

const withFamily = (s: State, family: Partial<State["family"]>): State => ({
  ...s,
  family: { ...s.family, ...family },
});

/** What a shared journey summary or Grove Guide answer shows (PRD §7a, View only). */
export interface SharedView {
  kind: "journey-summary" | "guide-answer";
  title: string;
  /** "you", or the partner's first name. */
  sharedBy: string;
  daysAgo: number;
  journey?: {
    stages: string[];
    treatments: string[];
    nextDate: string;
    diagnoses: string[];
    paths: string[];
  };
  answer?: { question: string; paragraphs: string[]; askedAt: string };
}

/** GET /family/shared/{id} as the read-only page shows it; undefined for any other kind. */
export function toSharedView(d: SharedItemDetailDto): SharedView | undefined {
  const kind = familyKind(d.kind);
  if (kind !== "journey-summary" && kind !== "guide-answer") return undefined;
  const base = {
    kind,
    title: d.title ?? "",
    sharedBy: d.sharedByMe ? "you" : d.ownerFirstName || "your partner",
    daysAgo: daysSince(d.updatedAt),
  } as const;
  if (kind === "journey-summary") {
    const j = d.journey;
    return {
      ...base,
      journey: {
        stages: labelsOf(j?.journeyStages),
        treatments: labelsOf(j?.treatments),
        nextDate: j?.nextTreatmentDate ?? "",
        diagnoses: labelsOf(j?.diagnoses),
        paths: labelsOf(j?.paths),
      },
    };
  }
  const a = d.guideAnswer;
  return {
    ...base,
    answer: {
      question: a?.question ?? d.title ?? "",
      paragraphs: paragraphs(a?.answer),
      askedAt: a?.askedAt ?? d.sharedAt,
    },
  };
}

/** A shared item, or undefined for a kind the screens don't know. */
export function toItem(d: SharedItemDto): FamilyItem | undefined {
  const kind = familyKind(d.kind);
  if (!kind) return undefined;
  return {
    id: d.id,
    sharedId: d.id,
    kind,
    refId: d.itemId,
    title: d.title ?? "",
    owner: d.sharedByMe ? "me" : "partner",
    access: familyAccess(d.access),
    note: d.note ?? undefined,
    canEdit: d.canEdit,
    daysAgo: daysSince(d.updatedAt),
  };
}

/** An activity row in the screens' wording ("You shared …", "Sam edited …"). */
export function activityText(
  d: Pick<FamilyActivityDto, "action" | "itemTitle" | "byMe" | "byFirstName">,
) {
  const who = d.byMe ? "You" : d.byFirstName || "Your partner";
  const what = d.itemTitle || "an item";
  const a = (d.action ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (a.includes("stop") || a.includes("unshare")) return `${who} stopped sharing ${what}`;
  if (a.includes("access")) return `${who} changed access to ${what}`;
  if (a.includes("restor")) return `${who} restored an earlier version of ${what}`;
  if (a.includes("creat") || a.includes("wrote") || a.includes("start"))
    return `${who} started a family note: ${what}`;
  if (a.includes("share")) return `${who} shared ${what}`;
  if (a.includes("edit")) return `${who} edited ${what}`;
  if (a.includes("view") || a.includes("open")) return `${who} viewed ${what}`;
  return `${who} updated ${what}`;
}

const toVersion = (v: FamilyNoteVersionDto): NoteVersion => ({
  id: v.id,
  title: v.title ?? "",
  body: v.body ?? "",
  by: v.savedByMe ? "me" : "partner",
  minutesAgo: minutesSince(v.savedAt),
});

export function toNote(d: FamilyNoteDto): FamilyNote {
  return {
    id: d.id,
    title: d.title ?? "",
    body: d.body ?? "",
    versions: [...(d.history ?? [])]
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .map(toVersion),
  };
}

const toPast = (d: PastNoteDto): FamilyNote => ({
  id: d.id,
  title: d.title ?? "",
  body: d.body ?? "",
  versions: [],
  past: true,
});

/** GET /family/shared. Family notes stay in the list as their own items. */
export function useSharedItems(enabled = true) {
  return useCachedQuery({
    queryKey: familyKeys.shared,
    queryFn: familyApi.shared,
    enabled,
    apply: (s, d) =>
      withFamily(s, {
        items: [
          ...d.flatMap((x) => toItem(x) ?? []),
          ...s.family.items.filter((i) => i.kind === "note"),
        ],
      }),
  });
}

/** GET /family/shared/{id}: a shared item with its content (a partner's list). Read from the
    query's data. */
export function useSharedItem(id: string | null) {
  return useCachedQuery({
    queryKey: familyKeys.sharedItem(id ?? ""),
    queryFn: () => familyApi.sharedItem(id ?? ""),
    enabled: !!id && isApiId(id),
    apply: (s) => s,
  });
}

/** GET /family/notes: the family notes, each also listed under "Shared between you". */
export function useFamilyNotes(enabled = true) {
  return useCachedQuery({
    queryKey: familyKeys.notes,
    queryFn: familyApi.notes,
    enabled,
    apply: (s, d) =>
      withFamily(s, {
        notes: [
          ...d.map((n): FamilyNote => {
            const known = s.family.notes.find((x) => x.id === n.id && !x.past);
            return {
              id: n.id,
              title: n.title ?? "",
              body: known?.body ?? "",
              versions: known?.versions ?? [],
            };
          }),
          ...s.family.notes.filter((n) => n.past),
        ],
        items: [
          ...s.family.items.filter((i) => i.kind !== "note"),
          ...d.map(
            (n): FamilyItem => ({
              id: `note-${n.id}`,
              kind: "note",
              refId: n.id,
              title: n.title ?? "",
              owner: n.updatedByMe ? "me" : "partner",
              access: "edit",
              daysAgo: daysSince(n.updatedAt),
            }),
          ),
        ],
      }),
  });
}

/** GET /family/notes/{id}: one note with its saved versions, newest first. */
export function useFamilyNote(id: string, enabled = true) {
  return useCachedQuery({
    queryKey: familyKeys.note(id),
    queryFn: () => familyApi.note(id),
    enabled: enabled && isApiId(id),
    apply: (s, d) => {
      const note = toNote(d);
      const known = s.family.notes.some((n) => n.id === d.id && !n.past);
      return withFamily(s, {
        notes: known
          ? s.family.notes.map((n) => (n.id === d.id && !n.past ? note : n))
          : [note, ...s.family.notes],
      });
    },
  });
}

/** GET /family/past-notes: read-only copies from before an unlink. */
export function usePastNotes() {
  return useCachedQuery({
    queryKey: familyKeys.past,
    queryFn: familyApi.pastNotes,
    apply: (s, d) =>
      withFamily(s, { notes: [...s.family.notes.filter((n) => !n.past), ...d.map(toPast)] }),
  });
}

/** GET /family/past-notes/{id}. */
export function usePastNote(id: string, enabled = true) {
  return useCachedQuery({
    queryKey: familyKeys.pastNote(id),
    queryFn: () => familyApi.pastNote(id),
    enabled: enabled && isApiId(id),
    apply: (s, d) =>
      withFamily(s, {
        notes: [...s.family.notes.filter((n) => !(n.past && n.id === d.id)), toPast(d)],
      }),
  });
}

/** GET /family/activity: the newest 20 changes. */
export function useFamilyActivity(enabled = true) {
  return useCachedPages({
    queryKey: familyKeys.activity,
    fetchPage: familyApi.activity,
    enabled,
    // Every event, newest first (PRD §7a): page 1 starts the list again, later pages add older.
    apply: (s, d, page) => {
      const rows = (d.items ?? []).map(
        (a): FamilyActivity => ({
          id: a.id,
          text: activityText(a),
          minutesAgo: minutesSince(a.occurredAt),
        }),
      );
      return withFamily(s, {
        activity:
          page === 1
            ? rows
            : [
                ...s.family.activity,
                ...rows.filter((r) => !s.family.activity.some((x) => x.id === r.id)),
              ],
      });
    },
  });
}
