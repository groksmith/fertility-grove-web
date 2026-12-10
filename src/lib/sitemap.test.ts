import { describe, expect, it } from "vitest";
import { PUBLIC_PAGES, sitemapEntries } from "./sitemap";

const SITE = "https://fertilitygrove.test";

describe("sitemap", () => {
  it("always lists the public pages", () => {
    const urls = sitemapEntries(SITE, { groups: [], posts: [] }).map((e) => e.url);
    expect(urls).toHaveLength(PUBLIC_PAGES.length);
    expect(urls).toContain(SITE);
    expect(urls).toContain(`${SITE}/help`);
  });

  it("adds the groups and posts open to visitors, with their dates", () => {
    const entries = sitemapEntries(SITE, {
      groups: [{ id: "g1", lastModified: "2026-12-01T00:00:00Z" }],
      posts: [{ id: "p1", lastModified: null }],
    });
    expect(entries).toContainEqual({
      url: `${SITE}/community/g1`,
      lastModified: new Date("2026-12-01T00:00:00Z"),
    });
    expect(entries).toContainEqual({ url: `${SITE}/p/p1`, lastModified: undefined });
  });
});
