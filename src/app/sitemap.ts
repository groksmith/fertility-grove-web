import type { MetadataRoute } from "next";
import { env } from "@/config/env";
import { publicSitemap } from "@/features/groups/server";
import { sitemapEntries } from "@/lib/sitemap";

// Re-read the API's list hourly instead of freezing it at build.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(env.siteUrl, await publicSitemap());
}
