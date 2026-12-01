import { describe, expect, it } from "vitest";
import { withSamplePosts } from "@/lib/api/samples";
import { signedOut } from "@/lib/mock-server";
import { feed } from "./selectors";

const opts = { tab: "for-you" as const, sort: "newest" as const, groups: [], types: [] };

describe("feed samples", () => {
  const s = withSamplePosts(signedOut());

  it("shows the sample posts while the feed has nothing real", () => {
    const items = feed(s, opts);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.post.sample)).toBe(true);
  });

  it("never under a filter, nor in the Following tab", () => {
    expect(feed(s, { ...opts, types: ["Question"] })).toEqual([]);
    expect(feed(s, { ...opts, tab: "following" })).toEqual([]);
  });

  it("gives way to the first real post", () => {
    const sample = s.posts[0]!;
    const real = { ...sample, id: "real", sample: undefined, authorId: "me" };
    const items = feed({ ...s, posts: [...s.posts, real] }, opts);
    expect(items.map((i) => i.post.id)).toEqual(["real"]);
  });
});
