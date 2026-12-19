import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { FIXTURE_SITE, openChrome, startServer, waitForText } from "./support.ts";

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
      // Chrome's own request for /favicon.ico (the site has none) logs a 404 with no URL; Playwright never sees that request.
      if (m.type() === "error" && !/status of 404/.test(m.text())) problems.push(`console: ${m.text()}`);
    });
    await page.goto(`${server.url}/labs/hello/`);
    await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 30_000 });
    await waitForText(page, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
    await page.waitForLoadState("load");
    assert.equal(loads, 2, "one reload");
    assert.equal(await page.locator(".notice", { hasText: MSG.oneCpu }).count(), 0);
    assert.deepEqual(problems, [], "no page errors or failed requests (COEP) after the reload");
    loads = 0;
    await page.reload();
    await page.waitForFunction(() => crossOriginIsolated);
    assert.equal(loads, 1, "no reload once the service worker is installed");
  } finally {
    await chrome.close();
  }
});

test("without service workers the page says it runs on one CPU", { timeout: 120_000 }, async () => {
  const chrome = await openChrome({ serviceWorkers: "block" });
  try {
    const page = await chrome.context.newPage();
    await page.goto(`${server.url}/labs/hello/`);
    await waitForText(page, "body", new RegExp(MSG.oneCpu.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal(await page.evaluate(() => crossOriginIsolated), false);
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
    await waitForText(first, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
    const second = await chrome.context.newPage();
    await second.goto(`${server.url}/labs/hello/`);
    await waitForText(second, "#state", new RegExp(`^${MSG.state.elsewhere}$`));
    assert.equal(await second.locator("#banner").textContent(), MSG.elsewhere);
    assert.equal(await second.locator("#tabs [role=tab]").count(), 0, "no terminals");
  } finally {
    await chrome.close();
  }
});
