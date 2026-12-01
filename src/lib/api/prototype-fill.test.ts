import { describe, expect, it } from "vitest";
import { GROUPS } from "@/lib/mock-server/seed/groups";
import { MEMBERS } from "@/lib/mock-server/seed/members";
import type { Article, Group, Member } from "@/types/domain";
import {
  helpsWithOf,
  nextReviewOf,
  postsThisWeekOf,
  roomOf,
  sunlightOf,
  whoForOf,
} from "./prototype-fill";

const UUID = "11111111-1111-4111-8111-111111111111";
const seed = GROUPS[0]!;
const apiGroup = (patch: Partial<Group> = {}): Group => ({
  ...seed,
  id: UUID,
  whoFor: "",
  postsThisWeek: undefined,
  ...patch,
});
const apiMember = (patch: Partial<Member> = {}): Member => ({
  ...MEMBERS.find((m) => m.mentor)!,
  id: "jo",
  sunlight: undefined,
  sample: undefined,
  ...patch,
});

describe("prototype values while the API has none", () => {
  it("a real value always wins, unmarked", () => {
    expect(whoForOf(apiGroup({ whoFor: "Real line." }))).toEqual({
      value: "Real line.",
      sample: false,
    });
    expect(postsThisWeekOf(apiGroup({ postsThisWeek: 0 }))).toEqual({ value: 0, sample: false });
    expect(sunlightOf(apiMember({ sunlight: 42 }))).toEqual({ value: 42, sample: false });
  });

  it("fills from the prototype group of the same name, marked", () => {
    expect(whoForOf(apiGroup())).toEqual({ value: seed.whoFor, sample: true });
    expect(postsThisWeekOf(apiGroup())).toEqual({ value: seed.postsThisWeek, sample: true });
    const other = apiGroup({ name: "Something new", type: "Topic" });
    expect(whoForOf(other).sample).toBe(true);
    expect(whoForOf(other).value).toContain("something new");
  });

  it("keeps a stand-in stable and inside the member's level", () => {
    const m = apiMember({ level: "Tree" });
    const a = sunlightOf(m);
    expect(a.sample).toBe(true);
    expect(a.value).toBeGreaterThanOrEqual(250);
    expect(a.value).toBeLessThan(750);
    expect(sunlightOf(m)).toEqual(a);
  });

  it("fills a matched mentor's topics and places", () => {
    const m = apiMember({ mentor: { ...apiMember().mentor!, helpsWith: [], placesUnknown: true } });
    expect(helpsWithOf(m).sample).toBe(true);
    expect(helpsWithOf(m).value.length).toBeGreaterThan(0);
    const room = roomOf(m, m.mentor!);
    expect(room.sample).toBe(true);
    expect(room.value).toBeGreaterThan(0);
  });

  it("puts the next review a year after the last", () => {
    const a = { lastReviewed: "September 12, 2026", nextReview: "" } as Article;
    expect(nextReviewOf(a)).toEqual({ value: "September 12, 2027", sample: true });
    expect(nextReviewOf({ ...a, lastReviewed: "" }).value).toBe("");
  });
});
