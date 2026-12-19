import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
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

async function passCheck(page: Page): Promise<void> {
  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; sync; echo SAVED-$((1+1))");
  await waitForText(page, "#pane-0", /SAVED-2/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Passed/);
}

test("Reset lab asks first; dismissed, it changes nothing; accepted, the lab starts fresh", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  await passCheck(page);

  page.once("dialog", (d) => {
    assert.equal(d.message(), MSG.resetConfirm);
    void d.dismiss();
  });
  await page.locator("#reset").click();
  assert.equal(await page.locator("#state").textContent(), MSG.state.ready);
  assert.match((await page.locator(RESULT).textContent()) ?? "", /^Passed/);
  assert.notEqual(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "cat ~/lab/answer.txt; echo KEPT-$((1+1))");
  await waitForText(page, "#pane-0", /42\s[\s\S]*KEPT-2/);

  // Control: without a Reset the file survives a reload of the same profile, so its absence below is Reset's doing.
  await page.reload();
  await waitForReady(page);
  assert.match((await page.locator(RESULT).textContent()) ?? "", /^Passed/);
  assert.notEqual(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "cat ~/lab/answer.txt; echo SURVIVED-$((1+1))");
  await waitForText(page, "#pane-0", /42\s[\s\S]*SURVIVED-2/);

  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load", { timeout: 60_000 }), page.locator("#reset").click()]);
  await waitForReady(page);
  assert.equal(await page.locator(RESULT).textContent(), "");
  assert.equal(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "ls ~/lab/answer.txt 2>&1; echo FRESH-$((1+1))");
  await waitForText(page, "#pane-0", /No such file[\s\S]*FRESH-2/);
  await page.close();
});

test("a machine that powers off shows Stopped with Restart, which boots it again", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  await typeLine(page, 0, "echo dees | sudo -S poweroff");
  await waitForText(page, "#state", new RegExp(`^${MSG.state.stopped}$`));
  await waitForText(page, "#banner", /The lab machine stopped/);
  assert.equal(await page.locator('[data-check="01"] button').isDisabled(), true);
  await Promise.all([page.waitForEvent("load"), page.locator("#banner button", { hasText: MSG.restart }).click()]);
  await waitForReady(page);
  await page.close();
});

test("a failed setup shows its output and offers Reset lab, which repairs it", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
  // The fixture's setup.sh installs a program under /opt/seed/run; a plain file there makes it fail.
  await typeLine(page, 0, "echo dees | sudo -S sh -c 'rm -rf /opt/seed/run && touch /opt/seed/run && sync'; echo BROKE-$((1+1))");
  await waitForText(page, "#pane-0", /BROKE-2/);
  await page.reload();
  await waitForText(page, "#state", new RegExp(`^${MSG.state.setupFailed}$`), 120_000);
  await waitForText(page, "#banner", new RegExp(MSG.setupFailed.slice(0, 30)));
  await waitForText(page, "#pane-0", /\/opt\/seed\/run/);
  page.once("dialog", (d) => void d.accept());
  await Promise.all([page.waitForEvent("load", { timeout: 60_000 }), page.locator("#banner button", { hasText: MSG.resetLab }).click()]);
  await waitForReady(page);
  await page.close();
});
