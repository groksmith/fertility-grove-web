/* Server-safe reads for server layouts (no client hooks): GET /public/groups/{id}, so a group open
   to visitors may be listed. Anything that fails stays unlisted, the safe default. */

import { env } from "@/config/env";

/** The group's name and description when it is visible to guests (PRD v1.2 §10), otherwise null. */
export async function listedGroup(
  id: string,
): Promise<{ name: string; description: string } | null> {
  try {
    const r = await fetch(`${env.apiUrl}/api/v1/public/groups/${encodeURIComponent(id)}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!r.ok) return null;
    const g = (await r.json()) as { name?: string | null; description?: string | null };
    return { name: g.name ?? "", description: g.description ?? "" };
  } catch {
    return null;
  }
}

export interface PublicSitemap {
  groups: { id: string; lastModified: string | null }[];
  posts: { id: string; lastModified: string | null }[];
}

/** GET /public/sitemap: the groups and posts open to visitors. Empty when it can't be read, so the
    sitemap still lists the static pages. */
export async function publicSitemap(): Promise<PublicSitemap> {
  try {
    const r = await fetch(`${env.apiUrl}/api/v1/public/sitemap`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return { groups: [], posts: [] };
    const d = (await r.json()) as Partial<PublicSitemap> | null;
    return { groups: d?.groups ?? [], posts: d?.posts ?? [] };
  } catch {
    return { groups: [], posts: [] };
  }
}
