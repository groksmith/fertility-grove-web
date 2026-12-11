/* The family space endpoints (PRD §7a). Shapes from the swagger only: api-handoff.md has no
   "Family space" section yet (Jira FG-63). */

import type { Paged } from "@/lib/api/query";
import { httpClient } from "@/lib/http";

export interface SharedItemDto {
  id: string;
  kind: string | null;
  itemId: string;
  title: string | null;
  access: string | null;
  note: string | null;
  sharedAt: string;
  updatedAt: string;
  sharedByMe: boolean;
  ownerFirstName: string | null;
  canEdit: boolean;
}

export interface SharedQuestionDto {
  topic: string | null;
  text: string | null;
}

export interface SharedItemDetailDto extends SharedItemDto {
  list: {
    appointmentType: string | null;
    appointmentDate: string | null;
    questions: SharedQuestionDto[] | null;
    /** Every saved version, newest first: who changed it and when (PRD §7a criterion 4). */
    history?: SharedListVersionDto[] | null;
  } | null;
  /** A shared journey summary: onboarding codes, read with `labelsOf`. */
  journey?: {
    journeyStages: string[] | null;
    treatments: string[] | null;
    nextTreatmentDate: string | null;
    diagnoses: string[] | null;
    paths: string[] | null;
  } | null;
  article?: { id: string; title: string | null; summary: string | null } | null;
  /** A shared Grove Guide answer (one exchange). */
  guideAnswer?: { question: string | null; answer: string | null; askedAt: string } | null;
}

export interface SharedListVersionDto {
  id: string;
  savedAt: string;
  savedByMe: boolean;
  savedByFirstName: string | null;
  restoredFromId: string | null;
  questions: SharedQuestionDto[] | null;
}

export interface FamilyNoteSummaryDto {
  id: string;
  title: string | null;
  updatedAt: string;
  updatedByMe: boolean;
  updatedByFirstName: string | null;
}

export interface FamilyNoteVersionDto {
  id: string;
  title: string | null;
  body: string | null;
  savedAt: string;
  savedByMe: boolean;
  savedByFirstName: string | null;
}

export interface FamilyNoteDto {
  id: string;
  title: string | null;
  body: string | null;
  createdAt: string;
  createdByMe: boolean;
  updatedAt: string;
  history: FamilyNoteVersionDto[] | null;
}

export interface PastNoteDto {
  id: string;
  title: string | null;
  body: string | null;
  writtenAt: string;
  lastEditedAt: string;
  keptAt: string;
}

export interface FamilyActivityDto {
  id: string;
  action: string | null;
  itemKind: string | null;
  itemId: string;
  itemTitle: string | null;
  occurredAt: string;
  byMe: boolean;
  byFirstName: string | null;
}

export interface FamilyActivityPage extends Paged {
  items: FamilyActivityDto[] | null;
}

/** A 201 answers with the new id: as a bare string or inside an object. */
export type CreatedDto = string | { id?: string } | null | undefined;
export const createdId = (d: CreatedDto) => (typeof d === "string" ? d : d?.id);

export const familyApi = {
  shared: () => httpClient.get<SharedItemDto[]>("/family/shared"),
  sharedItem: (id: string) => httpClient.get<SharedItemDetailDto>(`/family/shared/${id}`),
  share: (body: { kind: string; itemId: string | null; access: string; note: string | null }) =>
    httpClient.post<CreatedDto>("/family/shared", body),
  change: (id: string, body: { access: string; note: string | null }) =>
    httpClient.put<void>(`/family/shared/${id}`, { sharedItemId: id, ...body }),
  stop: (id: string) => httpClient.delete<void>(`/family/shared/${id}`),
  saveList: (
    id: string,
    body: {
      appointmentType: string | null;
      appointmentDate: string | null;
      questions: { topic: string; text: string }[];
    },
  ) => httpClient.put<unknown>(`/family/shared/${id}/list`, { sharedItemId: id, ...body }),
  restoreList: (id: string, versionId: string) =>
    httpClient.post<void>(`/family/shared/${id}/list/history/${versionId}/restore`),

  notes: () => httpClient.get<FamilyNoteSummaryDto[]>("/family/notes"),
  note: (id: string) => httpClient.get<FamilyNoteDto>(`/family/notes/${id}`),
  createNote: (body: { title: string; body: string }) =>
    httpClient.post<CreatedDto>("/family/notes", body),
  editNote: (id: string, body: { title: string; body: string }) =>
    httpClient.put<void>(`/family/notes/${id}`, { noteId: id, ...body }),
  restore: (id: string, versionId: string) =>
    httpClient.post<void>(`/family/notes/${id}/history/${versionId}/restore`),
  deleteNote: (id: string) => httpClient.delete<void>(`/family/notes/${id}`),

  pastNotes: () => httpClient.get<PastNoteDto[]>("/family/past-notes"),
  pastNote: (id: string) => httpClient.get<PastNoteDto>(`/family/past-notes/${id}`),
  deletePast: (id: string) => httpClient.delete<void>(`/family/past-notes/${id}`),

  activity: (page: number) =>
    httpClient.get<FamilyActivityPage>("/family/activity", { query: { page, pageSize: 20 } }),
};
