/* The Grove Guide endpoints (api-handoff "Grove Guide", PRD §17). */

import { httpClient, type SseEvent } from "@/lib/http";

export interface GuideLinkDto {
  id: string;
  title?: string | null;
  name?: string | null;
}

/** POST /guide/questions, and the stream's `done` event. */
export interface GuideAnswerDto {
  chatId: string;
  exchangeId: string;
  outcome: string;
  answer: string | null;
  showCrisisResources: boolean;
  articles: GuideLinkDto[] | null;
  groups: GuideLinkDto[] | null;
  creditsUsed: number;
  balance: number;
  isLow: boolean;
  label: string | null;
}

export interface GuideChatSummaryDto {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GuideExchangeDto {
  id: string;
  question: string;
  outcome: string;
  answer: string | null;
  showCrisisResources: boolean;
  articles: GuideLinkDto[] | null;
  groups: GuideLinkDto[] | null;
  creditsUsed: number;
  rating: "Helpful" | "NotHelpful" | null;
  ratingReason: string | null;
  askedAt: string;
  label: string | null;
}

export interface GuideChatDto {
  id: string;
  title: string | null;
  createdAt: string;
  exchanges: GuideExchangeDto[] | null;
}

export interface AppointmentQuestionDto {
  topic: string;
  text: string;
}

export interface AppointmentListDto {
  id: string;
  appointmentType: string;
  appointmentTypeLabel: string | null;
  appointmentDate: string | null;
  onYourMind: string | null;
  isSaved: boolean;
  creditsUsed: number;
  questions: AppointmentQuestionDto[] | null;
  label: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentListSummaryDto {
  id: string;
  appointmentType: string;
  appointmentTypeLabel: string | null;
  appointmentDate: string | null;
  questionCount: number;
  updatedAt: string;
}

export interface SuggestedListDto {
  list: AppointmentListDto | null;
  showCrisisResources: boolean;
  balance: number;
  isLow: boolean;
}

export interface AskBody {
  question: string;
  chatId?: string;
  useProfileAnswers: boolean;
}

export const guideApi = {
  starters: () => httpClient.get<string[]>("/guide/starter-questions"),
  ask: (body: AskBody, onEvent: (e: SseEvent) => void, signal?: AbortSignal) =>
    httpClient.stream("/guide/questions/stream", body, onEvent, { signal }),
  chats: () => httpClient.get<GuideChatSummaryDto[]>("/guide/chats"),
  chat: (id: string) => httpClient.get<GuideChatDto>(`/guide/chats/${id}`),
  deleteChat: (id: string) => httpClient.delete<void>(`/guide/chats/${id}`),
  deleteChats: () => httpClient.delete<void>("/guide/chats"),
  rate: (exchangeId: string, rating: "Helpful" | "NotHelpful", reason: string | null) =>
    httpClient.put<void>(`/guide/answers/${exchangeId}/rating`, { rating, reason }),
  suggestList: (body: {
    appointmentType: string;
    appointmentDate: string | null;
    onYourMind: string | null;
    useProfileAnswers: boolean;
  }) => httpClient.send<SuggestedListDto>("POST", "/guide/appointment-questions", body),
  lists: () => httpClient.get<AppointmentListSummaryDto[]>("/guide/appointment-questions"),
  list: (id: string) => httpClient.get<AppointmentListDto>(`/guide/appointment-questions/${id}`),
  saveList: (
    id: string,
    body: {
      appointmentType: string;
      appointmentDate: string | null;
      questions: AppointmentQuestionDto[];
    },
  ) => httpClient.put<AppointmentListDto>(`/guide/appointment-questions/${id}`, body),
  deleteList: (id: string) => httpClient.delete<void>(`/guide/appointment-questions/${id}`),
};
