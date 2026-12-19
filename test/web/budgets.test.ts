// The browser budgets (spec 10) and the browser half of spike S1 (spec 14),
// measured in Chrome. Each lab gets a new profile (a first visit), then a
// second visit in the same profile (warm). Locally, the site comes from
// site/serve.ts, which counts the body bytes it sends. With WEBSEED_URL set to
// the deployed site, bytes are Chrome's own transfer sizes, and the results go
// to out/measurements/browser-remote.json.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "playwright-core";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { MARK, checkMeasure } from "../../site/client/marks.ts";
import type { SiteServer } from "../../site/serve.ts";
import { SITE, openChrome, startServer, waitForReady, type Chrome } from "./support.ts";

const REMOTE = process.env.WEBSEED_URL?.replace(/\/+$/, "");
const NAME = REMOTE ? "browser-remote" : "browser";

interface Visit {
  /** Bytes fetched from the page's start until the first shell prompt. */
  bytes: number;
  /** Of which disk bytes, from Chrome's transfer sizes (the context sees the worker's fetches too). */
  diskBytes: number;
  /** From navigation to the first shell prompt, including the service worker's one reload on a first visit. */
  promptMs: number;
  setupMs: number;
  /** The lab's first Check (it fails on a fresh lab, which does not matter for its time); null without checks. */
  checkMs: number | null;
}

async function visit(chrome: Chrome, base: string, id: string, server: SiteServer | null): Promise<Visit> {
  let transferred = 0;
  let diskBytes = 0;
  let counting = true;
  const onFinished = async (req: Request) => {
    const sizes = await req.sizes().catch(() => null);
    if (!counting || !sizes) return;
    transferred += sizes.responseHeadersSize + sizes.responseBodySize;
    if (req.url().includes("/disk/")) diskBytes += sizes.responseBodySize;
  };
  chrome.context.on("requestfinished", onFinished);
  server?.resetBytes();
  const page = await chrome.context.newPage();
  try {
    const t0 = Date.now();
    await page.goto(`${base}/labs/${id}/`);
    await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK.prompt, { timeout: 180_000, polling: 50 });
    const promptMs = Date.now() - t0;
    const bytes = server ? server.bytes : transferred;
    counting = false;
    await waitForReady(page, 180_000);
    const setupMs = await page.evaluate(
      ([start, done]) => performance.measure("webseed:setup", start, done).duration,
      [MARK.setupStart, MARK.setupDone] as const,
    );
    let checkMs: number | null = null;
    const box = page.locator("[data-check]").first();
    if ((await box.count()) > 0) {
      const checkId = (await box.getAttribute("data-check")) ?? "";
      await box.locator("button").click();
      await page.waitForFunction((name) => performance.getEntriesByName(name).length > 0, checkMeasure(checkId), { timeout: 60_000 });
      checkMs = await page.evaluate((name) => performance.getEntriesByName(name)[0].duration, checkMeasure(checkId));
    }
    return { bytes, diskBytes, promptMs, setupMs, checkMs };
  } finally {
    chrome.context.off("requestfinished", onFinished);
    await page.close();
  }
}

for (const lab of await loadLabs()) {
  const { id, category } = lab.manifest;
  describe(`browser budgets: ${id}`, { timeout: 900_000 }, () => {
    test("first and warm visits meet spec section 10", async () => {
      const server = REMOTE ? null : await startServer(SITE);
      const base = REMOTE ?? server!.url;
      const chrome = await openChrome();
      try {
        const first = await visit(chrome, base, id, server);
        const warm = await visit(chrome, base, id, server);
        const budgets = {
          bytes: BUDGET.fetchBeforePromptBytes,
          promptFirstMs: BUDGET.promptFirstMs * SLACK,
          promptWarmMs: BUDGET.promptWarmMs * SLACK,
          setupMs: BUDGET.setupMs[category] * SLACK,
          checkMs: BUDGET.checkMs * SLACK,
        };
        record(NAME, id, { base, first, warm, budgets });
        if (REMOTE) assert.ok(first.diskBytes > 0, "Chrome reported no disk transfers, so the byte count would be too low");
        assert.ok(first.bytes <= budgets.bytes, `first visit fetched ${first.bytes} B before the prompt`);
        assert.ok(first.promptMs <= budgets.promptFirstMs, `first prompt after ${first.promptMs} ms`);
        assert.ok(warm.promptMs <= budgets.promptWarmMs, `warm prompt after ${warm.promptMs} ms`);
        for (const v of [first, warm]) {
          assert.ok(v.setupMs <= budgets.setupMs, `setup.sh took ${v.setupMs} ms`);
          if (v.checkMs !== null) assert.ok(v.checkMs <= budgets.checkMs, `a Check took ${v.checkMs} ms`);
        }
      } finally {
        await chrome.close();
        await server?.close();
      }
    });
  });
}
