import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type Block, blockOrder, DEFAULT_BLOCKS } from "./personalise";

describe("blockOrder", () => {
  it("keeps the default order with no answers, or answers that don't lean", () => {
    expect(blockOrder([], undefined)).toEqual(DEFAULT_BLOCKS);
    expect(blockOrder(["just_exploring"], "mix")).toEqual(DEFAULT_BLOCKS);
  });

  it("puts mentors first for someone who wants a mentor", () => {
    expect(blockOrder(["mentor"], undefined)[0]).toBe("mentors");
    expect(blockOrder(["mentor"], "reading_first")[0]).toBe("mentors");
  });

  it("puts articles first for reading and learning first", () => {
    expect(blockOrder([], "reading_first")[0]).toBe("articles");
  });

  it("follows groups and one-to-one preferences", () => {
    expect(blockOrder([], "groups")[0]).toBe("groups");
    expect(blockOrder([], "one_to_one")[0]).toBe("people");
  });

  it("orders only the blocks it's given", () => {
    expect(blockOrder(["exact_situation"], undefined, ["groups", "people"])).toEqual([
      "people",
      "groups",
    ]);
  });

  it("is always a reordering of the blocks given", () => {
    const code = fc.constantFrom(
      "mentor",
      "exact_situation",
      "trusted_information",
      "doctor_visits",
      "safe_place_to_vent",
      "partner_support",
      "unknown",
    );
    fc.assert(
      fc.property(
        fc.array(code),
        fc.option(fc.constantFrom("reading_first", "groups", "one_to_one", "mix")),
        fc.shuffledSubarray([...DEFAULT_BLOCKS] as Block[]),
        (looking, connect, blocks) => {
          const out = blockOrder(looking, connect ?? undefined, blocks);
          expect([...out].sort()).toEqual([...blocks].sort());
        },
      ),
    );
  });
});
