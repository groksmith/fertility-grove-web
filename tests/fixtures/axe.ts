import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

/**
 * An axe-core pass over the page against WCAG 2.2 AA (PRD §21). The project's own axe-core runs
 * inside the page through `page.evaluate`, which the CSP doesn't block (no script tag is added),
 * the same way @axe-core/playwright does it. Returns one line per violation, so a spec can expect
 * an empty list and see every problem at once.
 */

// Playwright compiles specs to CommonJS, so `require` is there to find the package.
const source = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

interface Violation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[]; any?: { data?: Record<string, unknown> }[] }[];
}

export async function axeViolations(page: Page): Promise<string[]> {
  // Check the page as it settles, not mid-entrance: with reduced motion the landing's reveals
  // show at once (globals.css), so colours aren't measured while they fade in.
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Each entrance keeps its own start delay; wait until every one that began has finished.
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll("[data-reveal][data-in]")].every(
        (el) => getComputedStyle(el).opacity === "1",
      ),
    undefined,
    { timeout: 5_000 },
  );
  await page.evaluate(source);
  const violations = await page.evaluate(async (tags) => {
    const axe = (window as unknown as { axe: { run: (...a: unknown[]) => Promise<unknown> } }).axe;
    const result = (await axe.run(document, {
      runOnly: { type: "tag", values: tags },
      resultTypes: ["violations"],
    })) as { violations: Violation[] };
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => {
        // Contrast findings carry what axe measured, which says why.
        const d = (n as unknown as { any?: { data?: Record<string, unknown> }[] }).any?.[0]?.data;
        const why = d?.fgColor
          ? ` (${String(d.fgColor)} on ${String(d.bgColor)}, ${String(d.contrastRatio)}:1)`
          : "";
        return { target: [...n.target.map(String), why].filter(Boolean) };
      }),
    }));
  }, TAGS);
  return violations.map(
    (v) =>
      `${v.impact ?? "?"} ${v.id}: ${v.help} — ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(" "))
        .join(", ")}${v.nodes.length > 3 ? ` (+${v.nodes.length - 3} more)` : ""}`,
  );
}
