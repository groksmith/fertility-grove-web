import { describe, expect, it } from "vitest";
import { ApiRequestError, NetworkError } from "@/lib/http";
import { googleSignInFailure } from "./service";

const problem = (status: number, title: string, errors?: Record<string, string[]>) =>
  new ApiRequestError({ status, title, detail: `${title} detail`, errors });

describe("googleSignInFailure", () => {
  it("turns a new Google email (the two toggles missing) into a Google sign-up", () => {
    const r = googleSignInFailure(
      problem(422, "One or more validation errors occurred.", {
        IsAdult: ["You need to be 18 or older to join Fertility Grove."],
        AcceptsTerms: ["Please agree to the Terms and Privacy Policy to continue."],
      }),
    );
    expect(r).toMatchObject({ ok: false, code: "googleSignup" });
  });

  it("routes invite-only and paused sign-ups to their screens", () => {
    expect(googleSignInFailure(problem(403, "INVITE_REQUIRED"))).toMatchObject({
      code: "inviteOnly",
      error: "INVITE_REQUIRED detail",
    });
    expect(googleSignInFailure(problem(403, "SIGN_UPS_PAUSED"))).toMatchObject({
      code: "paused",
    });
  });

  it("leaves any other failure as the API's message", () => {
    const r = googleSignInFailure(problem(422, "Bad", { IdToken: ["Invalid token."] }));
    expect(r.ok).toBe(false);
    expect(r.ok ? undefined : r.code).toBeUndefined();
    expect(googleSignInFailure(new NetworkError())).toMatchObject({ ok: false });
  });
});
