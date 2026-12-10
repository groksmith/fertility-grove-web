/* The Grove Guide (PRD §17) on the API: answers stream in as they are written, chats and
   appointment lists are the member's own. The offline demo keeps the prototype's rule-based Guide
   (`demo.ts`). */

import { apiAppointmentType } from "@/lib/api/enums";
import { refresh } from "@/lib/api/query-client";
import { fail, failure, ok, type Result } from "@/lib/api/result";
import { isApiId } from "@/lib/api/samples";
import { SERVER_FAULT_MESSAGE, type SseEvent } from "@/lib/http";
import { demoResult, get, isDemo, type State, set, uid } from "@/lib/mock-server";
import { markCrisisHandled } from "@/lib/notice";
import type { AppointmentQuestion, GuideChat, GuideTurn } from "@/types/domain";
import { type GuideAnswerDto, guideApi } from "./api";
import { demo } from "./demo";
import { guideKeys, paragraphs, toList, toTurn } from "./hooks";

/** The credits query (owned by the credits feature) re-read after a charge. */
const CREDITS_KEY = ["credits"] as const;

/** The balance the API reports after a charge: purchased credits are kept, free ones make it up. */
function withBalance(s: State, balance: number): State {
  const purchased = Math.min(s.credits.purchased, balance);
  return { ...s, credits: { ...s.credits, purchased, free: Math.max(0, balance - purchased) } };
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

function editChat(s: State, id: string, edit: (c: GuideChat) => GuideChat): State {
  return { ...s, guideChats: s.guideChats.map((c) => (c.id === id ? edit(c) : c)) };
}
function editTurn(s: State, chatId: string, turnId: string, edit: (t: GuideTurn) => GuideTurn) {
  return editChat(s, chatId, (c) => ({
    ...c,
    turns: c.turns.map((t) => (t.id === turnId ? edit(t) : t)),
  }));
}
/** Take a turn back out; a new chat that has nothing else goes with it. */
function dropTurn(s: State, chatId: string, turnId: string): State {
  return {
    ...s,
    guideChats: s.guideChats.flatMap((c) => {
      if (c.id !== chatId) return [c];
      const turns = c.turns.filter((t) => t.id !== turnId);
      return turns.length || c.remote ? [{ ...c, turns }] : [];
    }),
  };
}

export const guideService = {
  /** POST /guide/questions/stream. The question shows at once and the answer fills in as it is
      written; it is saved (and charged) only when `done` arrives. */
  async ask(
    chatId: string | null,
    question: string,
    options: {
      signal?: AbortSignal;
      /** The chat the question went into, as soon as it shows (a new chat's id changes on `done`). */
      onChat?: (id: string) => void;
    } = {},
  ): Promise<Result> {
    if (isDemo()) return demoResult(demo.ask(chatId, question));
    const q = question.trim();
    if (!q) return fail("Type a question first.");
    const s = get();
    const apiChat = chatId && isApiId(chatId) ? chatId : undefined;
    const localChat = apiChat ?? uid("gc");
    const turnId = uid("gt");
    const turn: GuideTurn = {
      id: turnId,
      question: q,
      kind: "answer",
      answer: [],
      citations: [],
      groups: [],
      cost: 0,
      streaming: true,
    };
    set((x) =>
      x.guideChats.some((c) => c.id === localChat)
        ? editChat(x, localChat, (c) => ({ ...c, turns: [...c.turns, turn] }))
        : {
            ...x,
            guideChats: [
              { id: localChat, title: q.slice(0, 80), turns: [turn], daysAgo: 0 },
              ...x.guideChats,
            ],
          },
    );

    options.onChat?.(localChat);

    let text = "";
    let done: GuideAnswerDto | undefined;
    let error: string | undefined;
    const onEvent = (e: SseEvent) => {
      const data = (e.data ?? {}) as { text?: string; detail?: string };
      if (e.event === "delta") {
        text += data.text ?? "";
        const shown = paragraphs(text);
        set((x) => editTurn(x, localChat, turnId, (t) => ({ ...t, answer: shown })));
      } else if (e.event === "done") {
        done = e.data as GuideAnswerDto;
        // The answer shows the crisis resources itself: no dialog on top (chats stay private).
        if (done.showCrisisResources) markCrisisHandled();
      } else if (e.event === "error") {
        error = data.detail || SERVER_FAULT_MESSAGE;
      }
    };

    try {
      await guideApi.ask(
        { question: q, chatId: apiChat, useProfileAnswers: s.useProfileAnswers },
        onEvent,
        options.signal,
      );
    } catch (e) {
      set((x) => dropTurn(x, localChat, turnId));
      if (isAbort(e)) return fail("");
      return failure(e);
    }
    const answer = done;
    if (!answer) {
      // A stream that ends without `done` was not saved: like an `error` event.
      set((x) => dropTurn(x, localChat, turnId));
      return fail(error ?? SERVER_FAULT_MESSAGE);
    }
    const saved = toTurn(q, answer);
    set((x) => {
      // The chat list may already hold the saved chat: keep one copy, the one on screen.
      const others = {
        ...x,
        guideChats: x.guideChats.filter((c) => c.id === localChat || c.id !== answer.chatId),
      };
      const next = editChat(others, localChat, (c) => ({
        ...c,
        id: answer.chatId,
        remote: true,
        turns: c.turns.map((t) => (t.id === turnId ? saved : t)),
      }));
      return withBalance(next, answer.balance);
    });
    void refresh(CREDITS_KEY, guideKeys.chats);
    return ok({ id: answer.chatId });
  },

  /** PUT /guide/answers/{id}/rating. Shown at once; taken back if the API refuses. */
  async rate(
    chatId: string,
    turnId: string,
    rating: "helpful" | "not-helpful",
    reason?: string,
  ): Promise<Result> {
    if (isDemo()) {
      demo.rate(chatId, turnId, rating, reason);
      return ok();
    }
    const before = get()
      .guideChats.find((c) => c.id === chatId)
      ?.turns.find((t) => t.id === turnId);
    set((x) => editTurn(x, chatId, turnId, (t) => ({ ...t, rating, ratingReason: reason })));
    try {
      await guideApi.rate(turnId, rating === "helpful" ? "Helpful" : "NotHelpful", reason ?? null);
      return ok();
    } catch (e) {
      set((x) =>
        editTurn(x, chatId, turnId, (t) => ({
          ...t,
          rating: before?.rating,
          ratingReason: before?.ratingReason,
        })),
      );
      return failure(e);
    }
  },

  async deleteChat(id: string): Promise<Result> {
    if (isDemo() || !isApiId(id)) {
      demo.deleteChat(id);
      return ok();
    }
    try {
      await guideApi.deleteChat(id);
      demo.deleteChat(id);
      void refresh(guideKeys.chats);
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  async deleteAll(): Promise<Result> {
    if (isDemo()) {
      demo.deleteAll();
      return ok();
    }
    try {
      await guideApi.deleteChats();
      demo.deleteAll();
      void refresh(guideKeys.chats);
      return ok();
    } catch (e) {
      return failure(e);
    }
  },

  /** A local preference, sent with each question as `useProfileAnswers`. */
  setUseProfile(on: boolean) {
    demo.setUseProfile(on);
  },

  /** POST /guide/appointment-questions, then PUT to save the suggestion as it is (the screen has
      no separate Save step: a new list is in "My appointment questions" at once). */
  async createList(type: string, date: string, onMind: string): Promise<Result> {
    if (isDemo()) return demoResult(demo.createList(type, date, onMind));
    if (!type) return fail("Choose the appointment type.");
    try {
      const sent = await guideApi.suggestList({
        appointmentType: apiAppointmentType(type),
        appointmentDate: date || null,
        onYourMind: onMind.trim() || null,
        useProfileAnswers: get().useProfileAnswers,
      });
      const r = sent.data;
      set((x) => withBalance(x, r.balance));
      void refresh(CREDITS_KEY);
      if (!r.list) {
        if (r.showCrisisResources || sent.crisis) {
          markCrisisHandled();
          return ok({ crisis: "signal" });
        }
        return fail(SERVER_FAULT_MESSAGE);
      }
      const saved = await guideApi.saveList(r.list.id, {
        appointmentType: r.list.appointmentType,
        appointmentDate: r.list.appointmentDate,
        questions: r.list.questions ?? [],
      });
      const list = toList(saved);
      set((x) => ({
        ...x,
        appointmentLists: [list, ...x.appointmentLists.filter((l) => l.id !== list.id)],
      }));
      void refresh(guideKeys.lists);
      return ok({ id: list.id });
    } catch (e) {
      return failure(e);
    }
  },

  /** PUT /guide/appointment-questions/{id}: the member's questions, in their order. Shown at once;
      taken back if the API refuses. */
  async updateList(id: string, questions: AppointmentQuestion[]): Promise<Result> {
    if (isDemo()) {
      demo.updateList(id, questions);
      return ok();
    }
    const before = get().appointmentLists.find((l) => l.id === id);
    if (!before) return fail(SERVER_FAULT_MESSAGE);
    set((x) => ({
      ...x,
      appointmentLists: x.appointmentLists.map((l) =>
        l.id === id ? { ...l, questions, questionCount: questions.length } : l,
      ),
    }));
    try {
      await guideApi.saveList(id, {
        appointmentType: apiAppointmentType(before.type),
        appointmentDate: before.date ?? null,
        questions: questions.map(({ topic, text }) => ({ topic, text })),
      });
      void refresh(guideKeys.lists);
      return ok();
    } catch (e) {
      set((x) => ({
        ...x,
        appointmentLists: x.appointmentLists.map((l) => (l.id === id ? before : l)),
      }));
      return failure(e);
    }
  },

  async deleteList(id: string): Promise<Result> {
    if (isDemo()) {
      demo.deleteList(id);
      return ok();
    }
    try {
      await guideApi.deleteList(id);
      demo.deleteList(id);
      void refresh(guideKeys.lists);
      return ok();
    } catch (e) {
      return failure(e);
    }
  },
};
