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
    assert.equal(await page.locator("#state").textContent(), "Needs JavaScript");
    assert.ok(await page.locator("#needs").isVisible());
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
  await waitForText(page, "#state", /^(?!Needs JavaScript$|Checking your browser$).+/);
  assert.notEqual(await page.locator("#state").textContent(), "Cannot run here");
  await page.close();
});
