/* Queries that fill the store's `guideChats` and `appointmentLists`, which the Guide screens read. */

import { appointmentType, daysSince, guideReplyKind } from "@/lib/api/enums";
import { useCachedQuery } from "@/lib/api/query";
import { isApiId } from "@/lib/api/samples";
import type { State } from "@/lib/mock-server";
import { CRISIS_REPLY } from "@/lib/rules/guide";
import type { AppointmentList, GuideChat, GuideTurn } from "@/types/domain";
import {
  type AppointmentListDto,
  type GuideAnswerDto,
  type GuideExchangeDto,
  type GuideLinkDto,
  guideApi,
} from "./api";

export const guideKeys = {
  chats: ["guide", "chats"] as const,
  chat: (id: string) => ["guide", "chats", id] as const,
  starters: ["guide", "starters"] as const,
  lists: ["guide", "lists"] as const,
  list: (id: string) => ["guide", "lists", id] as const,
};

/** The answer's paragraphs (the API sends one text, paragraphs split by a blank line). */
export const paragraphs = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

const links = (list: GuideLinkDto[] | null | undefined) => list ?? [];

/** A saved exchange, or a streamed answer's `done`, as the screen's turn. */
export function toTurn(
  question: string,
  d: GuideExchangeDto | (GuideAnswerDto & { id?: string }),
): GuideTurn {
  const id = "exchangeId" in d ? d.exchangeId : d.id;
  const rating = "rating" in d ? d.rating : null;
  const kind = d.showCrisisResources ? "crisis" : guideReplyKind(d.outcome);
  const answer = paragraphs(d.answer);
  return {
    id,
    question,
    kind,
    answer: kind === "crisis" && !answer.length ? [...CRISIS_REPLY] : answer,
    citations: links(d.articles).map((a) => ({ slug: a.id, title: a.title ?? "" })),
    groups: links(d.groups).map((g) => g.id),
    groupNames: Object.fromEntries(links(d.groups).map((g) => [g.id, g.name ?? ""])),
    cost: d.creditsUsed,
    rating: rating === "Helpful" ? "helpful" : rating === "NotHelpful" ? "not-helpful" : undefined,
    ratingReason: "ratingReason" in d ? (d.ratingReason ?? undefined) : undefined,
    label: d.label ?? undefined,
  };
}

/** A local chat still waiting for its first answer is kept when the list reloads. */
const pending = (c: GuideChat) => !isApiId(c.id) && c.turns.some((t) => t.streaming);

/** GET /guide/chats: the chat list, most recent first. Turns already loaded are kept. */
export function useGuideChats() {
  return useCachedQuery({
    queryKey: guideKeys.chats,
    queryFn: guideApi.chats,
    apply: (s, d) => ({
      ...s,
      guideChats: [
        ...s.guideChats.filter(pending),
        ...d.map((c): GuideChat => {
          const known = s.guideChats.find((x) => x.id === c.id);
          return {
            id: c.id,
            title: c.title ?? "",
            turns: known?.turns ?? [],
            daysAgo: daysSince(c.updatedAt),
            remote: true,
          };
        }),
      ],
    }),
  });
}

/** GET /guide/chats/{id}: one chat's questions, oldest first. */
export function useGuideChat(id: string | null) {
  return useCachedQuery({
    queryKey: guideKeys.chat(id ?? ""),
    queryFn: () => guideApi.chat(id ?? ""),
    enabled: !!id && isApiId(id),
    apply: (s, d): State => {
      const known = s.guideChats.find((c) => c.id === d.id);
      const turns = [
        ...(d.exchanges ?? []).map((e) => toTurn(e.question, e)),
        // An answer still arriving isn't saved yet.
        ...(known?.turns.filter((t) => t.streaming) ?? []),
      ];
      const chat: GuideChat = {
        id: d.id,
        title: d.title ?? known?.title ?? "",
        turns,
        daysAgo: known?.daysAgo ?? daysSince(d.createdAt),
        remote: true,
      };
      return {
        ...s,
        guideChats: known
          ? s.guideChats.map((c) => (c.id === d.id ? chat : c))
          : [chat, ...s.guideChats],
      };
    },
  });
}

/** GET /guide/starter-questions: 0–3 questions for an empty chat. Read from the query's data. */
export function useStarterQuestions() {
  return useCachedQuery({
    queryKey: guideKeys.starters,
    queryFn: guideApi.starters,
    apply: (s) => s,
  });
}

/** An API list in the screens' shape; questions get stable local ids (the API's have none). */
export function toList(d: AppointmentListDto, known?: AppointmentList): AppointmentList {
  const questions = (d.questions ?? []).map((q, i) => ({
    id: `${d.id}-${i}`,
    topic: q.topic,
    text: q.text,
  }));
  return {
    id: d.id,
    type: appointmentType(d.appointmentType),
    date: d.appointmentDate ?? undefined,
    onMind: d.onYourMind ?? undefined,
    questions,
    questionCount: questions.length,
    sharedWithPartner: known?.sharedWithPartner,
    daysAgo: daysSince(d.updatedAt),
  };
}

/** GET /guide/appointment-questions: the saved lists. Questions already loaded are kept. */
export function useAppointmentLists() {
  return useCachedQuery({
    queryKey: guideKeys.lists,
    queryFn: guideApi.lists,
    apply: (s, d) => ({
      ...s,
      appointmentLists: d.map((l): AppointmentList => {
        const known = s.appointmentLists.find((x) => x.id === l.id);
        return {
          id: l.id,
          type: appointmentType(l.appointmentType),
          date: l.appointmentDate ?? undefined,
          onMind: known?.onMind,
          questions: known?.questions ?? [],
          questionCount: l.questionCount,
          sharedWithPartner: known?.sharedWithPartner,
          daysAgo: daysSince(l.updatedAt),
        };
      }),
    }),
  });
}

/** GET /guide/appointment-questions/{id}: one list with its questions. */
export function useAppointmentList(id: string, enabled = true) {
  return useCachedQuery({
    queryKey: guideKeys.list(id),
    queryFn: () => guideApi.list(id),
    enabled: enabled && isApiId(id),
    apply: (s, d) => {
      const known = s.appointmentLists.find((l) => l.id === d.id);
      const list = toList(d, known);
      return {
        ...s,
        appointmentLists: known
          ? s.appointmentLists.map((l) => (l.id === d.id ? list : l))
          : [list, ...s.appointmentLists],
      };
    },
  });
}
