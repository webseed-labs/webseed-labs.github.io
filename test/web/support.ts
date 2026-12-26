// Helpers for the Chrome tests (test/web). The built sites, a local server,
// and Google Chrome with a fresh profile, so OPFS, service workers and the
// HTTP cache start empty. Build the sites first (npm run test:web does).
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page, type Route } from "playwright-core";
import { OUT } from "../../src/paths.ts";
import { serveSite, type SiteServer } from "../../site/serve.ts";

export const SITE = join(OUT, "site");
export const FIXTURE_SITE = join(OUT, "site-fixture");

/** unkernel's GL renderer, as a URL path: no page loads it (spec 8.4). */
export const VIRGL = /\/virgl\.(mjs|wasm)$/;
/** The Browser tab's code and wland's wasm, as URL paths: only web lab pages load them. */
export const BROWSER_CODE = /\/(chunk-browser-[\w-]+\.js|wland-[0-9a-f]{12}\.wasm)$/;

export function startServer(dir: string): Promise<SiteServer> {
  if (!existsSync(join(dir, "build.json"))) {
    throw new Error(`${dir} is not built: run node site/build.ts (and --labs test/fixtures/labs --out out/site-fixture) first`);
  }
  return serveSite(dir);
}

export interface Chrome {
  context: BrowserContext;
  close(): Promise<void>;
}

/** The installed Google Chrome, headless, with a new profile. */
export async function openChrome(opts: { javaScriptEnabled?: boolean; serviceWorkers?: "allow" | "block" } = {}): Promise<Chrome> {
  const dir = mkdtempSync(join(tmpdir(), "webseed-chrome-"));
  const context = await chromium.launchPersistentContext(dir, { channel: "chrome", headless: true, acceptDownloads: true, ...opts });
  return {
    context,
    close: async () => {
      await context.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/**
 * Aborts the disk's requests until the page closes, so its machine never boots. At the context:
 * the service worker fetches the disk's pieces, and a page's route does not see those.
 */
export async function withoutDisk(page: Page): Promise<void> {
  const context = page.context();
  const abort = (route: Route) => route.abort();
  await context.route("**/disk/**", abort);
  page.once("close", () => void context.unroute("**/disk/**", abort).catch(() => {}));
}

/** Waits until the text of the first element matching `selector` matches `pattern`. */
export async function waitForText(page: Page, selector: string, pattern: RegExp, timeoutMs = 60_000): Promise<void> {
  await page.waitForFunction(
    ([sel, source, flags]) => new RegExp(source, flags).test(document.querySelector(sel)?.textContent ?? ""),
    [selector, pattern.source, pattern.flags] as const,
    { timeout: timeoutMs },
  );
}

/** Types a line, then Enter, into terminal tab `n` (0 is the first). */
export async function typeLine(page: Page, n: number, line: string): Promise<void> {
  await page.locator(`#tab-${n}`).click();
  await page.locator(`#pane-${n}`).click();
  await page.keyboard.type(line);
  await page.keyboard.press("Enter");
}

/** Waits until setup has finished: the state reads "Ready" (in a web lab, at first "Ready; Firefox is starting"). */
export const waitForReady = (page: Page, timeoutMs = 120_000) => waitForText(page, "#state", /^Ready/, timeoutMs);
