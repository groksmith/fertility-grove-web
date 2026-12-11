import { describe, expect, it } from "vitest";
import { clinicianLine, memberFromRef, mergeMembers, withClinician } from "./members";

describe("clinicians", () => {
  it("credentials on a post or comment carry the Verified clinician badge, once", () => {
    const m = memberFromRef({ handle: "dr_lee", credentials: "MD" });
    expect(m.badges).toEqual(["clinician"]);
    expect(m.credentials).toBe("MD");
    expect(withClinician(["clinician"], "MD")).toEqual(["clinician"]);
    expect(withClinician(["mentor"], null)).toEqual(["mentor"]);
  });

  it("a later reference without credentials takes the badge away; one that doesn't say keeps it", () => {
    const cache = mergeMembers([], [{ handle: "dr_lee", credentials: "MD" }]);
    expect(mergeMembers(cache, [{ handle: "dr_lee" }])[0]?.badges).toEqual(["clinician"]);
    expect(mergeMembers(cache, [{ handle: "dr_lee", credentials: null }])[0]?.badges).toEqual([]);
  });

  it("shows credentials, then specialty", () => {
    expect(clinicianLine({ credentials: "MD", specialty: "Reproductive endocrinology" })).toBe(
      "MD · Reproductive endocrinology",
    );
    expect(clinicianLine({ credentials: null, specialty: null })).toBeUndefined();
  });
});
