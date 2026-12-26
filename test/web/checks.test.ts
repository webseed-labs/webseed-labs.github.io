import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

const RESULT = '[data-check="01"] .result';

test("Check gives the hint, then passes, and the result is kept", { timeout: 240_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  assert.equal(await page.locator('[data-check="02"]').count(), 0, "task 2 has no Check");

  // A second Check box (a copy of the first, without its click handler) shows whether the buttons go off together.
  await page.evaluate(() => {
    const box = document.querySelector('[data-check="01"]') as HTMLElement;
    const copy = box.cloneNode(true) as HTMLElement;
    copy.dataset.check = "02";
    box.after(copy);
  });
  const OTHER = '[data-check="02"] button';
  assert.equal(await page.locator(OTHER).isDisabled(), false);
  await page.locator('[data-check="01"] button').click();
  assert.equal(await page.locator(OTHER).isDisabled(), true, "other Check buttons are off while a Check runs");
  await waitForText(page, RESULT, /^Not yet/);
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-result"), "notyet", "the step bar shows the result");
  assert.equal(await page.locator(OTHER).isDisabled(), false, "and back on when it ends");
  await page.evaluate(() => document.querySelector('[data-check="02"]')?.remove());
  assert.equal(await page.locator(`${RESULT} .hint`).textContent(), "Write the answer into ~/lab/answer.txt.");

  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; sync; echo SAVED-$((1+1))");
  await waitForText(page, "#pane-0", /SAVED-2/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Passed/);
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-result"), "passed");
  // A pass just earned gets its moment (the style's animation); the step bar's tick plays too.
  assert.equal(await page.locator(`${RESULT} .passed`).getAttribute("class"), "passed fresh");
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-fresh"), "");
  const stored = JSON.parse((await page.evaluate(() => localStorage.getItem("webseed:hello:checks"))) ?? "{}");
  assert.equal(stored["01"].passed, true);
  assert.ok(!Number.isNaN(Date.parse(stored["01"].at)));
  const measures = await page.evaluate(() => performance.getEntriesByName("webseed:check:01").map((e) => e.duration));
  assert.equal(measures.length, 2);

  // The result shows again at once on the next visit, before the machine is ready.
  await page.reload();
  await waitForText(page, RESULT, /^Passed/, 5_000);
  assert.equal(await page.locator(`${RESULT} .passed`).getAttribute("class"), "passed", "a stored pass shows without the moment");
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-fresh"), null);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), true);
  await waitForReady(page);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), false);
  await page.close();
});
