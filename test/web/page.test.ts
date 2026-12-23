import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { loadLabs } from "../../src/lab/load.ts";
import type { SiteServer } from "../../site/serve.ts";
import { SITE, openChrome, startServer, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let noJs: Chrome;
let chrome: Chrome;
before(async () => {
  server = await startServer(SITE);
  noJs = await openChrome({ javaScriptEnabled: false });
  chrome = await openChrome();
});
after(async () => {
  await noJs?.close();
  await chrome?.close();
  await server?.close();
});

test("without JavaScript, every lab page has its instructions and says what the machine needs", async () => {
  const page = await noJs.context.newPage();
  for (const lab of await loadLabs()) {
    await page.goto(`${server.url}/labs/${lab.manifest.id}/`);
    assert.equal(await page.locator(".bar .state:visible").textContent(), "Needs JavaScript");
    assert.ok(await page.locator("#needs").isVisible());
    assert.equal(await page.locator("#boot").isVisible(), false);
    for (const t of lab.manifest.tasks) {
      assert.ok(await page.locator(`#task-${t.id}-title`).isVisible(), `${lab.manifest.id} task ${t.id}`);
    }
  }
  await page.close();
});

test("the home page links every lab, and every link on the licences page works", async () => {
  const page = await noJs.context.newPage();
  await page.goto(`${server.url}/`);
  for (const lab of await loadLabs()) assert.equal(await page.locator(`a[href="/labs/${lab.manifest.id}/"]`).count(), 1);
  await page.goto(`${server.url}/licenses.html`);
  const hrefs = await page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  assert.ok(hrefs.length >= 5);
  for (const href of hrefs) assert.equal((await fetch(`${server.url}${href}`)).status, 200, href);
  await page.close();
});

test("with JavaScript, Chrome passes the support check", async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/secret-key-encryption/`);
  await waitForText(page, "#state", /^(?!Loading the page$|Checking your browser$).+/);
  assert.notEqual(await page.locator("#state").textContent(), "Cannot run here");
  await page.close();
});

test("with JavaScript, the workspace shows the machine's progress with a bar until the terminals open", async () => {
  const page = await chrome.context.newPage();
  // Records the workspace's text and bar each time the top bar's state changes, from the first byte.
  await page.addInitScript(() => {
    const seen: { state: string; boot: string | null; bar: boolean }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    let last: string | null = null;
    new MutationObserver(() => {
      const state = document.getElementById("state")?.textContent ?? "";
      if (state === last) return;
      last = state;
      const bar = document.getElementById("boot-bar");
      seen.push({ state, boot: document.getElementById("boot-text")?.textContent ?? null, bar: bar !== null && !bar.hidden });
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto(`${server.url}/labs/secret-key-encryption/`);
  await waitForText(page, "#state", /^(Setting up the lab|Ready)$/, 120_000);
  const seen = await page.evaluate(() => (window as unknown as { seen: { state: string; boot: string | null; bar: boolean }[] }).seen);
  const shown = seen.filter((s) => s.boot !== null);
  assert.ok(shown.some((s) => s.state === "Starting the lab machine"), JSON.stringify(seen));
  for (const s of shown) {
    assert.equal(s.boot, s.state, JSON.stringify(seen));
    assert.ok(s.bar, JSON.stringify(s));
  }
  assert.equal(await page.locator("#boot").count(), 0, "the terminals took its place");
  assert.equal(await page.locator("#needs").count(), 0, "the no-JavaScript text is never shown");
  await page.close();
});
