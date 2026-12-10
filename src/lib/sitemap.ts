/* The sitemap's entries (app/sitemap.ts): the public pages, then the groups and posts the API lists
   as open to visitors (GET /public/sitemap). */

export const PUBLIC_PAGES = ["/", "/community", "/library", "/help", "/terms", "/privacy"] as const;

interface Listed {
  id: string;
  lastModified: string | null;
}

export interface SitemapEntry {
  url: string;
  lastModified?: Date;
}

const dated = (iso: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

export function sitemapEntries(
  siteUrl: string,
  data: { groups: Listed[]; posts: Listed[] },
): SitemapEntry[] {
  const at = (path: string) => `${siteUrl}${path === "/" ? "" : path}`;
  return [
    ...PUBLIC_PAGES.map((p) => ({ url: at(p) })),
    ...data.groups.map((g) => ({
      url: at(`/community/${encodeURIComponent(g.id)}`),
      lastModified: dated(g.lastModified),
    })),
    ...data.posts.map((p) => ({
      url: at(`/p/${encodeURIComponent(p.id)}`),
      lastModified: dated(p.lastModified),
    })),
  ];
}
