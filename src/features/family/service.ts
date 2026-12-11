/* The family space (PRD §7a) on the API: shared items with View or Edit access, family notes with
   their history, and the activity list. The offline demo keeps the prototype's local family space
   (`demo.ts`). */

import { apiAppointmentType, apiFamilyAccess, apiFamilyKind } from "@/lib/api/enums";
import { refresh } from "@/lib/api/query-client";
import { failure, ok, type Result } from "@/lib/api/result";
import { SERVER_FAULT_MESSAGE } from "@/lib/http";
import { get, isDemo, set } from "@/lib/mock-server";
import { MSG } from "@/lib/rules/validation";
import type { AppointmentQuestion, FamilyItem } from "@/types/domain";
import { createdId, familyApi } from "./api";
import { demo } from "./demo";
import { familyKeys } from "./hooks";

type NoteResult =
  | { ok: true; id: string; errs: Record<string, string> }
  | {
      ok: false;
      errs: Record<string, string>;
      error?: string;
    };

/** The family space changed: re-read it (the activity list included). */
const changed = () => refresh(familyKeys.all);

function noteErrors(title: string, body: string) {
  const errs: Record<string, string> = {};
  if (!title.trim()) errs.title = MSG.noteTitle;
  if (!body.trim()) errs.body = MSG.noteBody;
  return errs;
}

export const familyService = {
  /** POST /family/shared. */
  async share(item: Omit<FamilyItem, "id" | "owner" | "daysAgo">): Promise<Result> {
    if (isDemo()) {
      demo.share(item);
      return ok();
    }
    try {
      await familyApi.share({
        kind: apiFamilyKind(item.kind),
        itemId: item.kind === "journey-summary" ? null : item.refId,
        access: apiFamilyAccess(item.access),
        note: item.note ?? null,
      });
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** PUT /family/shared/{id}. Shown at once; taken back if the API refuses. */
  async setAccess(id: string, access: "view" | "edit"): Promise<Result> {
    if (isDemo()) {
      demo.setAccess(id, access);
      return ok();
    }
    const before = get().family.items.find((i) => i.id === id);
    if (!before) return ok();
    const swap = (a: "view" | "edit") =>
      set((s) => ({
        ...s,
        family: {
          ...s.family,
          items: s.family.items.map((i) => (i.id === id ? { ...i, access: a } : i)),
        },
      }));
    swap(access);
    try {
      await familyApi.change(before.sharedId ?? id, {
        access: apiFamilyAccess(access),
        note: before.note ?? null,
      });
      void changed();
      return ok();
    } catch (e) {
      swap(before.access);
      return failure(e);
    }
  },

  /** DELETE /family/shared/{id}. */
  async stopSharing(id: string): Promise<Result> {
    if (isDemo()) {
      demo.stopSharing(id);
      return ok();
    }
    const item = get().family.items.find((i) => i.id === id);
    try {
      await familyApi.stop(item?.sharedId ?? id);
      set((s) => ({
        ...s,
        family: { ...s.family, items: s.family.items.filter((i) => i.id !== id) },
      }));
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** POST /family/notes. The PRD's messages for a missing title or text come first. */
  async createNote(title: string, body: string): Promise<NoteResult> {
    if (isDemo()) return demo.createNote(title, body);
    const errs = noteErrors(title, body);
    if (Object.keys(errs).length) return { ok: false, errs };
    try {
      const id = createdId(await familyApi.createNote({ title: title.trim(), body: body.trim() }));
      void changed();
      if (!id) return { ok: false, errs: {}, error: SERVER_FAULT_MESSAGE };
      return { ok: true, id, errs: {} };
    } catch (e) {
      const f = failure(e);
      return { ok: false, errs: f.errs ?? {}, error: f.error };
    }
  },

  /** PUT /family/notes/{id}. Shown at once; taken back if the API refuses. */
  async editNote(id: string, title: string, body: string): Promise<Result> {
    if (isDemo()) {
      demo.editNote(id, title, body);
      return ok();
    }
    const before = get().family.notes.find((n) => n.id === id && !n.past);
    const put = (t: string, b: string) =>
      set((s) => ({
        ...s,
        family: {
          ...s.family,
          notes: s.family.notes.map((n) =>
            n.id === id && !n.past ? { ...n, title: t, body: b } : n,
          ),
        },
      }));
    put(title, body);
    try {
      await familyApi.editNote(id, { title, body });
      void changed();
      return ok();
    } catch (e) {
      if (before) put(before.title, before.body);
      return failure(e);
    }
  },

  /** POST /family/notes/{id}/history/{versionId}/restore. */
  async restore(noteId: string, versionId: string): Promise<Result> {
    if (isDemo()) {
      demo.restore(noteId, versionId);
      return ok();
    }
    try {
      await familyApi.restore(noteId, versionId);
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** POST /family/shared/{id}/list/history/{versionId}/restore: the owner of a shared list puts
      an earlier version back (PRD §7a criterion 4). */
  async restoreList(sharedId: string, versionId: string): Promise<Result> {
    try {
      await familyApi.restoreList(sharedId, versionId);
      void changed();
      void refresh(["guide"]);
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** DELETE /family/notes/{id}: removes the note for both partners. */
  async deleteNote(id: string): Promise<Result> {
    if (isDemo()) {
      set((s) => ({
        ...s,
        family: {
          ...s.family,
          notes: s.family.notes.filter((n) => n.id !== id),
          items: s.family.items.filter((i) => !(i.kind === "note" && i.refId === id)),
        },
      }));
      return ok();
    }
    try {
      await familyApi.deleteNote(id);
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** DELETE /family/past-notes/{id}: a Past family note is the member's own to delete. */
  async deletePast(id: string): Promise<Result> {
    if (isDemo()) {
      set((s) => ({
        ...s,
        family: { ...s.family, notes: s.family.notes.filter((n) => n.id !== id) },
      }));
      return ok();
    }
    try {
      await familyApi.deletePast(id);
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** PUT /family/shared/{id}/list: a partner's list shared with Edit access. */
  async saveSharedList(
    sharedId: string,
    list: { type: string; date?: string },
    questions: AppointmentQuestion[],
  ): Promise<Result> {
    try {
      await familyApi.saveList(sharedId, {
        appointmentType: apiAppointmentType(list.type),
        appointmentDate: list.date ?? null,
        questions: questions.map(({ topic, text }) => ({ topic, text })),
      });
      void changed();
      return ok();
    } catch (e) {
      return failure(e);
    }
  },
};
