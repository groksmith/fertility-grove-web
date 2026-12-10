import type { MetadataRoute } from "next";
import { env } from "@/config/env";

/** Member-only and private routes: never crawled (the public pages are in the sitemap). */
const PRIVATE = [
  "/feed",
  "/dashboard",
  "/groups",
  "/posts",
  "/stories",
  "/people",
  "/u/",
  "/learn",
  "/messages",
  "/notifications",
  "/settings",
  "/guide",
  "/credits",
  "/family",
  "/saved",
  "/mentors",
  "/onboarding",
  "/demo",
  "/art",
  "/invite",
  "/partner-invite",
  "/reset-password",
  "/forgot-password",
  "/confirm-email",
  "/email-preferences",
  "/accept-terms",
  "/suspended",
  "/restore",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE },
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
