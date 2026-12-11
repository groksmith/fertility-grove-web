import type { Page } from "@playwright/test";

/**
 * Collects what makes a page "broken" without failing on the first one, so a spec can report every
 * problem a route has at once: console errors (which include CSP violations), uncaught exceptions,
 * and same-origin requests that fail or answer 4xx/5xx (a missing image under public/assets/).
 */
export function watchPageHealth(page: Page) {
  const problems: string[] = [];
  const origin = () => new URL(page.url()).origin;

  page.on("console", (message) => {
    if (message.type() !== "error") return;
    // WebKit's notice that it doesn't support one of the viewport tag's hints (interactive-widget,
    // which Chromium and Firefox use to resize for the on-screen keyboard): the browser's, not ours.
    if (/^Viewport argument key "interactive-widget" not recognized/.test(message.text())) return;
    problems.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`exception: ${error.message}`));
  page.on("requestfailed", (request) => {
    // Navigating away aborts in-flight media and prefetches; that is not a broken asset. Each
    // engine words it its own way: Chromium ERR_ABORTED, WebKit "cancelled" (macOS) or "Load
    // request cancelled" (Linux), Firefox NS_BINDING_ABORTED.
    if (
      /ERR_ABORTED|^cancelled$|Load request cancelled|NS_BINDING_ABORTED/.test(
        request.failure()?.errorText ?? "",
      )
    )
      return;
    problems.push(`failed: ${request.url()} (${request.failure()?.errorText})`);
  });
  page.on("response", (response) => {
    const url = response.url();
    if (response.status() >= 400 && url.startsWith(origin())) {
      problems.push(`${response.status()}: ${url}`);
    }
  });

  return { problems };
}
