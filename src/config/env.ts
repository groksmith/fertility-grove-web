/* Public runtime configuration. `NEXT_PUBLIC_*` values are inlined at build time, so each deploy's
   `.env` decides which API the bundle talks to. */

const DEFAULT_API_URL = "https://api.fertilitygrove.click";
/** Where the web app is served; set per deploy (ops O2). */
const DEFAULT_SITE_URL = "https://fertilitygrove.com";

function trimSlash(url: string) {
  return url.replace(/\/+$/, "");
}

export const env = {
  /** The API origin, without `/api/v1`. */
  apiUrl: trimSlash(process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL),
  /** The web app's own origin: the sitemap, robots and absolute OpenGraph URLs use it. */
  siteUrl: trimSlash(process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL),
  /** Google Identity Services web client id. Empty hides nothing: the button reports it's off. */
  googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "",
} as const;
