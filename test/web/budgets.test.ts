// The browser budgets (spec 10) and the browser half of spike S1 (spec 14),
// measured in Chrome. Each lab gets a new profile (a first visit), then a
// second visit in the same profile (warm). Locally, the site comes from
// site/serve.ts, which counts the body bytes it sends. With WEBSEED_URL set to
// the deployed site, bytes are Chrome's own transfer sizes, and the results go
// to out/measurements/browser-remote.json. With WEBSEED_THROTTLE set, every page
// runs on an emulated 50 Mbit/s down, 20 Mbit/s up, 40 ms connection (CDP
// Network.emulateNetworkConditions, which also covers the machine's worker),
// and a local run's results go to out/measurements/browser-throttled.json.
// It does not cover the service worker's own fetches of the disk's pieces
// (site/sw.js, since 2026-12-26), so the disk comes at the local server's
// speed: an XSS first visit fetched 132 MB before its prompt at 5.5 s
// (2026-12-27). A proxy that limits the server is the test for the disk.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Request } from "playwright-core";
import { BUDGET, SLACK, VICTIM_CHECK_MARK } from "../../src/budgets.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { MARK, checkMeasure } from "../../site/client/marks.ts";
import type { SiteServer } from "../../site/serve.ts";
import { BROWSER_CODE, SITE, VIRGL, openChrome, startServer, waitForReady, type Chrome } from "./support.ts";

const REMOTE = process.env.WEBSEED_URL?.replace(/\/+$/, "");
const THROTTLE = Boolean(process.env.WEBSEED_THROTTLE);
const NAME = `${REMOTE ? "browser-remote" : "browser"}${THROTTLE ? "-throttled" : ""}`;
/** Bytes per second, and latency in ms. */
const CONNECTION = { latency: 40, downloadThroughput: (50 * 1e6) / 8, uploadThroughput: (20 * 1e6) / 8 };

interface Visit {
  /** Bytes fetched from the page's start until the first shell prompt. */
  bytes: number;
  /** Requests made from the page's start until the first shell prompt: the local server's count, or Chrome's request events for a deployed site. */
  requests: number;
  /** Of which disk bytes, from Chrome's transfer sizes (the context sees the worker's fetches too). */
  diskBytes: number;
  /** From navigation to the first shell prompt, including the service worker's one reload on a first visit. */
  promptMs: number;
  setupMs: number;
  /** The lab's first Check (it fails on a fresh lab, which does not matter for its time); null without checks. */
  checkMs: number | null;
  checkId: string | null;
  /** Every URL path the page and its worker asked for, during the whole visit. */
  paths: string[];
}

async function visit(chrome: Chrome, base: string, id: string, server: SiteServer | null): Promise<Visit> {
  let transferred = 0;
  let diskBytes = 0;
  let requested = 0;
  let counting = true;
  // Whether a request counts is decided when its event fires; the sizes arrive later, so every
  // pending lookup is awaited before the totals are read. A local run takes its bytes and
  // requests from the server, and needs Chrome's sizes only for the disk's bytes.
  const pending: Promise<void>[] = [];
  const paths: string[] = [];
  const onRequest = (req: Request) => {
    paths.push(new URL(req.url()).pathname);
    if (counting) requested++;
  };
  const onFinished = (req: Request) => {
    if (!counting) return;
    const isDisk = req.url().includes("/disk/");
    if (server && !isDisk) return;
    pending.push(
      req
        .sizes()
        .then((sizes) => {
          transferred += sizes.responseHeadersSize + sizes.responseBodySize;
          if (isDisk) diskBytes += sizes.responseBodySize;
        })
        .catch(() => {}),
    );
  };
  chrome.context.on("requestfinished", onFinished);
  chrome.context.on("request", onRequest);
  server?.resetBytes();
  const page = await chrome.context.newPage();
  if (THROTTLE) await (await chrome.context.newCDPSession(page)).send("Network.emulateNetworkConditions", { offline: false, ...CONNECTION });
  try {
    const t0 = Date.now();
    await page.goto(`${base}/labs/${id}/`);
    await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK.prompt, { timeout: 180_000, polling: 50 });
    const promptMs = Date.now() - t0;
    const serverBytes = server?.bytes;
    const requests = server ? server.paths.length : requested;
    counting = false;
    await Promise.all(pending);
    const bytes = serverBytes ?? transferred;
    await waitForReady(page, 180_000);
    const setupMs = await page.evaluate(
      ([start, done]) => performance.measure("webseed:setup", start, done).duration,
      [MARK.setupStart, MARK.setupDone] as const,
    );
    let checkMs: number | null = null;
    let checkId: string | null = null;
    const box = page.locator("[data-check]").first();
    if ((await box.count()) > 0) {
      checkId = (await box.getAttribute("data-check")) ?? "";
      // The Check is on its task's step: show that step first.
      await page.evaluate((id) => {
        location.hash = `task-${id}`;
      }, checkId);
      await box.locator("button").waitFor({ state: "visible" });
      await box.locator("button").click();
      await page.waitForFunction((name) => performance.getEntriesByName(name).length > 0, checkMeasure(checkId), { timeout: 60_000 });
      checkMs = await page.evaluate((name) => performance.getEntriesByName(name)[0].duration, checkMeasure(checkId));
    }
    return { bytes, requests, diskBytes, promptMs, setupMs, checkMs, checkId, paths };
  } finally {
    chrome.context.off("requestfinished", onFinished);
    chrome.context.off("request", onRequest);
    await page.close();
  }
}

for (const lab of await loadLabs()) {
  const { id, category, vm } = lab.manifest;
  // A Check that plays a victim in Firefox gets BUDGET.victimCheckMs; every other Check BUDGET.checkMs (as in test/vm/budgets.test.ts).
  const checkFile = (task: string) => new TextDecoder().decode(lab.files.find((f) => f.path === `checks/${task}.sh`)?.data);
  const checkBudgetMs = (task: string) => (checkFile(task).includes(VICTIM_CHECK_MARK) ? BUDGET.victimCheckMs : BUDGET.checkMs) * SLACK;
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
          checkMs: first.checkId === null ? null : checkBudgetMs(first.checkId),
        };
        const row = (v: Visit) => ({ ...v, paths: undefined });
        record(NAME, id, { base, first: row(first), warm: row(warm), budgets, ...(THROTTLE ? { throttle: CONNECTION } : {}) });
        if (REMOTE) assert.ok(first.diskBytes > 0, "Chrome reported no disk transfers, so the byte count would be too low");
        assert.ok(first.bytes <= budgets.bytes, `first visit fetched ${first.bytes} B before the prompt`);
        assert.ok(first.promptMs <= budgets.promptFirstMs, `first prompt after ${first.promptMs} ms`);
        assert.ok(warm.promptMs <= budgets.promptWarmMs, `warm prompt after ${warm.promptMs} ms`);
        for (const v of [first, warm]) {
          assert.ok(v.setupMs <= budgets.setupMs, `setup.sh took ${v.setupMs} ms`);
          if (v.checkMs !== null && budgets.checkMs !== null) assert.ok(v.checkMs <= budgets.checkMs, `a Check took ${v.checkMs} ms`);
          assert.deepEqual(v.paths.filter((p) => VIRGL.test(p)), [], "the page loaded unkernel's GL renderer");
          if (!vm.browser) assert.deepEqual(v.paths.filter((p) => BROWSER_CODE.test(p)), [], "a lab without a browser loaded the Browser tab's code");
        }
      } finally {
        await chrome.close();
        await server?.close();
      }
    });
  });
}
