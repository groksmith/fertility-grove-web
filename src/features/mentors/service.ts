/* Mentoring (PRD §12): ask a mentor, answer a request, end, leave feedback, and the mentor setup
   (on, paused, off). Each write waits for the API, then re-reads the mentorships. */

import { DIAGNOSES, JOURNEY_STAGES, PATHS } from "@/config/options";
import { loadSession } from "@/features/auth";
import { codeOf, listCodes } from "@/lib/api/options";
import { refresh } from "@/lib/api/query-client";
import { attempt, crisisOf, fail, failure, ok, type Result } from "@/lib/api/result";
import { sampleOnly } from "@/lib/api/samples";
import { demoResult, get, isDemo, set } from "@/lib/mock-server";
import { notice } from "@/lib/notice";
import { MSG } from "@/lib/rules/validation";
import { mentorsApi } from "./api";
import { demo } from "./demo";
import { mentorKeys } from "./hooks";

const after = () => refresh(mentorKeys.mentorships, ["conversations"], ["dashboard"]);
/** A change to my mentoring shows on my profile and in others' mentor matches. */
const afterSetup = () => refresh(["members"], ["profile"], mentorKeys.matches);

/** Whether a chosen topic belongs to one of the API's lists (`diagnosis`, `journeyStage`,
    `pathToParenthood`); the prototype's list while the catalogue hasn't loaded (the demo). */
const inList = (key: string, fallback: readonly string[], v: string) => {
  const codes = listCodes(key);
  return codes.length ? codes.includes(codeOf(v)) : fallback.includes(v);
};

/** The setup's answer: the Result, plus the fields it refused (bio, helpsWith, agreed). */
type SetupResult = Result & { errs: Record<string, string> };

export const mentorService = {
  /** POST /members/{handle}/mentor-requests. */
  async request(mentorId: string, message: string, helpWith: string[]): Promise<Result> {
    if (isDemo()) return demoResult(demo.request(mentorId, message, helpWith));
    const s = get();
    // A prototype sample mentor (lib/api/samples.ts): nothing about them goes to the API.
    if (s.members.some((m) => m.id === mentorId && m.sample)) return sampleOnly("member");
    if (s.me.status === "unconfirmed") return fail(MSG.unconfirmed(s.me.email), "unconfirmed");
    if (!message.trim()) return fail(MSG.mentorMessage);
    const handle = s.members.find((m) => m.id === mentorId)?.handle ?? mentorId;
    try {
      const sent = await mentorsApi.request(handle, message.trim(), helpWith.map(codeOf));
      void after();
      return ok({ id: sent.data.id, crisis: crisisOf(sent, sent.data) });
    } catch (error) {
      return failure(error);
    }
  },

  /** POST /mentorships/{id}/answer. Accepting opens the mentoring conversation. */
  async respond(id: string, accept: boolean, note: string): Promise<Result> {
    if (isDemo()) return demoResult(demo.respond(id, accept, note));
    try {
      const sent = await mentorsApi.answer(id, accept, note.trim());
      set((s) => ({
        ...s,
        mentorRequests: s.mentorRequests.map((x) =>
          x.id === id
            ? {
                ...x,
                status: accept ? "accepted" : "declined",
                note: note.trim() || (accept ? undefined : MSG.mentorDecline),
              }
            : x,
        ),
      }));
      void after();
      // Accepting opens the mentoring conversation; its id lets the screen go straight there.
      return ok({ id: sent.data.conversationId ?? undefined, crisis: crisisOf(sent) });
    } catch (error) {
      const f = failure(error);
      if (!f.ok) notice(f.error);
      return f;
    }
  },

  /** POST /mentorships/{id}/end. */
  async end(requestId: string): Promise<Result> {
    if (isDemo()) return demoResult(demo.end(requestId));
    const r = await attempt(() => mentorsApi.end(requestId));
    if (!r.ok) {
      notice(r.error);
      return r;
    }
    set((s) => ({
      ...s,
      mentorRequests: s.mentorRequests.map((x) =>
        x.id === requestId ? { ...x, status: "ended" } : x,
      ),
    }));
    void after();
    return r;
  },

  /** PUT /mentorships/{id}/feedback: helpful yes / somewhat / no (or skipped: null), and an
      optional thank-you. */
  async feedback(
    requestId: string,
    helpful: "Yes" | "Somewhat" | "No" | null = null,
    thanks = "",
  ): Promise<Result> {
    if (isDemo()) return demoResult(demo.feedback(requestId));
    const r = await attempt(() => mentorsApi.feedback(requestId, helpful, thanks.trim()));
    if (!r.ok) {
      notice(r.error);
      return r;
    }
    set((s) => ({
      ...s,
      mentorRequests: s.mentorRequests.map((x) =>
        x.id === requestId ? { ...x, feedbackGiven: true } : x,
      ),
    }));
    return r;
  },

  /** POST /matches/Mentor/{memberId}/not-for-me: that mentor isn't suggested again. */
  async notForMe(mentorId: string): Promise<Result> {
    const apiId = get().members.find((m) => m.id === mentorId)?.apiId;
    set((s) => ({
      ...s,
      notForMe: [...s.notForMe, mentorId],
      matchedMentors: s.matchedMentors?.filter((m) => m.id !== mentorId),
    }));
    if (!apiId) return ok();
    const r = await attempt(() => mentorsApi.notForMe(apiId));
    if (!r.ok) notice(r.error);
    return r;
  },

  /** PUT /profile/me/mentoring. Checked here first, then sent; resolves once the API answers,
      so "Save and leave" only leaves on success. A refusal (bio crisis words, say) puts the old
      profile back and is shown as a toast. */
  async setup(m: { bio: string; helpsWith: string[]; capacity: number; agreed: boolean }) {
    if (isDemo()) return { errs: {}, ...demoResult(demo.setup(m)) } as SetupResult;
    const errs: Record<string, string> = {};
    if (!m.bio.trim()) errs.bio = MSG.mentorBio;
    if (!m.helpsWith.length) errs.helpsWith = MSG.mentorHelps;
    if (!m.agreed) errs.agreed = MSG.mentorGuidelines;
    if (Object.keys(errs).length) return { ok: false, errs } as SetupResult;
    const before = get().me.mentoring;
    set((s) => ({
      ...s,
      me: {
        ...s.me,
        mentoring: {
          on: true,
          paused: false,
          bio: m.bio.trim(),
          helpsWith: m.helpsWith,
          capacity: m.capacity,
        },
      },
    }));
    try {
      await mentorsApi.setup({
        bio: m.bio.trim(),
        diagnoses: m.helpsWith.filter((h) => inList("diagnosis", DIAGNOSES, h)).map(codeOf),
        journeyStages: m.helpsWith
          .filter((h) => inList("journeyStage", JOURNEY_STAGES, h))
          .map(codeOf),
        paths: m.helpsWith.filter((h) => inList("pathToParenthood", PATHS, h)).map(codeOf),
        capacity: m.capacity,
        acceptGuidelines: m.agreed,
      });
      void loadSession();
      void afterSetup();
      return { ok: true, errs: {} } as SetupResult;
    } catch (error) {
      set((s) => ({ ...s, me: { ...s.me, mentoring: before } }));
      const f = failure(error);
      if (!f.ok) notice(f.error);
      return { ...f, errs: f.ok ? {} : (f.errs ?? {}) } as SetupResult;
    }
  },

  /** PUT /profile/me/mentoring/paused. */
  async setPaused(paused: boolean): Promise<Result> {
    if (isDemo()) return demoResult(demo.setPaused(paused));
    set((s) => ({ ...s, me: { ...s.me, mentoring: { ...s.me.mentoring, paused } } }));
    const r = await attempt(() => mentorsApi.pause(paused));
    if (r.ok) void afterSetup();
    if (!r.ok) {
      set((s) => ({ ...s, me: { ...s.me, mentoring: { ...s.me.mentoring, paused: !paused } } }));
      notice(r.error);
    }
    return r;
  },

  /** DELETE /profile/me/mentoring: waiting requests are declined with the default note. */
  async turnOff(): Promise<Result> {
    if (isDemo()) return demoResult(demo.turnOff());
    const r = await attempt(() => mentorsApi.turnOff());
    if (!r.ok) {
      notice(r.error);
      return r;
    }
    set((s) => ({
      ...s,
      me: { ...s.me, mentoring: { ...s.me.mentoring, on: false } },
      mentorRequests: s.mentorRequests.map((x) =>
        x.mentorId === "me" && x.status === "waiting"
          ? { ...x, status: "declined", note: MSG.mentorDecline }
          : x,
      ),
    }));
    void after();
    void afterSetup();
    await loadSession();
    return r;
  },
};
