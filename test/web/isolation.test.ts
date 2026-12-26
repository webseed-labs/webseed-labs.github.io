import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { LATER } from "../../site/client/messages-later.ts";
import { diskKey } from "../../site/client/storage.ts";
import { FIXTURE_SITE, openChrome, startServer, waitForReady, waitForText } from "./support.ts";

let server: SiteServer;
before(async () => {
  server = await startServer(FIXTURE_SITE);
});
after(async () => {
  await server?.close();
});

test("the first visit reloads once, then the page is cross-origin isolated", { timeout: 120_000 }, async () => {
  const chrome = await openChrome();
  try {
    const page = await chrome.context.newPage();
    let loads = 0;
    const problems: string[] = [];
    page.on("load", () => loads++);
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(`console: ${m.text()}`);
    });
    await page.goto(`${server.url}/labs/hello/`);
    await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    await waitForText(page, "#state", /^(?!Loading the page$|Checking your browser$).+/);
    await page.waitForLoadState("load");
    assert.equal(loads, 2, "one reload");
    assert.equal(await page.locator(".notice", { hasText: LATER.boot.oneCpu }).count(), 0);
    assert.deepEqual(problems, [], "no page errors or failed requests (COEP) after the reload");
    loads = 0;
    await page.reload();
    await page.waitForFunction(() => crossOriginIsolated);
    assert.equal(loads, 1, "no reload once the service worker is installed");
  } finally {
    await chrome.close();
  }
});

test("without service workers the page says why the lab machine cannot start, and asks for no disk", { timeout: 120_000 }, async () => {
  const chrome = await openChrome({ serviceWorkers: "block" });
  try {
    const page = await chrome.context.newPage();
    const before = server.paths.length;
    await page.goto(`${server.url}/labs/hello/`);
    await waitForText(page, "#state", new RegExp(`^${MSG.state.unsupported}$`));
    assert.equal(await page.locator("#banner").textContent(), LATER.boot.noWorker);
    assert.equal(await page.evaluate(() => crossOriginIsolated), false);
    assert.deepEqual(server.paths.slice(before).filter((p) => p.startsWith("/disk/")), []);
  } finally {
    await chrome.close();
  }
});

test("notices do not push the workspace below the fold, and can be dismissed", { timeout: 120_000 }, async () => {
  const chrome = await openChrome();
  try {
    const page = await chrome.context.newPage();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`${server.url}/labs/hello/`);
    await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    // A disk other than last visit's: the page says so in a notice. The page notes its disk only once
    // its storage plan is made; replacing the note before then, the boot would write over ours.
    await page.waitForFunction((key) => localStorage.getItem(key) !== null, diskKey("hello"));
    await page.evaluate((key) => localStorage.setItem(key, "0".repeat(64)), diskKey("hello"));
    await page.reload();
    await waitForText(page, "body", new RegExp(LATER.boot.diskChanged.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    await waitForReady(page);
    // Notices must not push the workspace below the fold: as shown, then with one more.
    const measure = () =>
      page.evaluate(() => ({
        bottom: document.querySelector(".split")!.getBoundingClientRect().bottom,
        height: innerHeight,
        notices: document.querySelectorAll(".notice").length,
      }));
    const before = await measure();
    assert.ok(before.notices >= 1);
    assert.ok(before.bottom <= before.height, `${before.notices} notice(s): the workspace ends at ${before.bottom}, the viewport is ${before.height}`);
    await page.evaluate(() => {
      const first = document.querySelector(".notice")!;
      first.after(first.cloneNode(true));
    });
    const after = await measure();
    assert.equal(after.notices, before.notices + 1);
    assert.ok(after.bottom <= after.height, `${after.notices} notices: the workspace ends at ${after.bottom}, the viewport is ${after.height}`);
    // A notice can be dismissed, which gives its room back to the split.
    const changed = page.locator(".notice", { hasText: LATER.boot.diskChanged }).first();
    await changed.getByRole("button", { name: MSG.dismiss }).click();
    assert.equal((await measure()).notices, after.notices - 1);
  } finally {
    await chrome.close();
  }
});

test("a second tab of the same lab says it is open elsewhere", { timeout: 120_000 }, async () => {
  const chrome = await openChrome();
  try {
    const first = await chrome.context.newPage();
    await first.goto(`${server.url}/labs/hello/`);
    await first.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    await waitForText(first, "#state", /^(?!Loading the page$|Checking your browser$).+/);
    const second = await chrome.context.newPage();
    await second.goto(`${server.url}/labs/hello/`);
    await waitForText(second, "#state", new RegExp(`^${MSG.state.elsewhere}$`));
    assert.equal(await second.locator("#banner").textContent(), LATER.boot.elsewhere);
    assert.equal(await second.locator("#tabs [role=tab]").count(), 0, "no terminals");
  } finally {
    await chrome.close();
  }
});
