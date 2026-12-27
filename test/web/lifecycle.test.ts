import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { LATER } from "../../site/client/messages-later.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, withoutDisk, type Chrome } from "./support.ts";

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
/** Task 1's link in the step bar, which marks its last Check result. */
const MARKED = 'nav.steps a[data-task="01"]';

async function passCheck(page: Page): Promise<void> {
  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; sync; echo SAVED-$((1+1))");
  await waitForText(page, "#pane-0", /SAVED-2/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, RESULT, /^Passed/);
}

/** Answers Reset lab's question (site/client/reset-ask.ts), which has the keyboard on Cancel. */
async function answerReset(page: Page, answer: string): Promise<void> {
  const ask = page.locator("dialog.ask");
  await ask.waitFor();
  assert.equal(await ask.locator("p").textContent(), MSG.reset.ask);
  await ask.getByRole("button", { name: answer }).click();
}

test("Reset lab asks first; cancelled, it changes nothing; answered, the lab starts fresh", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  await passCheck(page);
  assert.equal(await page.locator(MARKED).getAttribute("data-result"), "passed");

  await page.locator("#reset").click();
  // The question is in the page, with the keyboard on its safe answer; Escape cancels it.
  await page.locator("dialog.ask").waitFor();
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), LATER.reset.cancel);
  assert.deepEqual(await page.locator("dialog.ask button").allTextContents(), [LATER.reset.exportFirst, LATER.reset.only, LATER.reset.cancel]);
  await page.keyboard.press("Escape");
  await page.locator("dialog.ask").waitFor({ state: "detached" });
  await page.locator("#reset").click();
  await answerReset(page, LATER.reset.cancel);
  assert.equal(await page.locator("#state").textContent(), MSG.state.ready);
  assert.match((await page.locator(RESULT).textContent()) ?? "", /^Passed/);
  assert.notEqual(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "cat ~/lab/answer.txt; echo KEPT-$((1+1))");
  await waitForText(page, "#pane-0", /42\s[\s\S]*KEPT-2/);

  // Control: without a Reset the file survives a reload of the same profile, so its absence below is Reset's doing.
  await page.reload();
  await waitForReady(page);
  assert.match((await page.locator(RESULT).textContent()) ?? "", /^Passed/);
  assert.equal(await page.locator(MARKED).getAttribute("data-result"), "passed", "the step bar's mark survives a reload");
  assert.notEqual(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "cat ~/lab/answer.txt; echo SURVIVED-$((1+1))");
  await waitForText(page, "#pane-0", /42\s[\s\S]*SURVIVED-2/);

  // Export, then reset: the archive downloads first, then the lab starts fresh.
  await page.locator("#reset").click();
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 120_000 }),
    page.waitForEvent("load", { timeout: 180_000 }),
    answerReset(page, LATER.reset.exportFirst),
  ]);
  assert.match(download.suggestedFilename(), /^webseed-hello-\d{8}-\d{4}\.tar\.gz$/);
  await waitForReady(page);
  assert.equal(await page.locator(MARKED).getAttribute("data-result"), null, "Reset cleared the step bar's mark");
  assert.equal(await page.locator(RESULT).textContent(), "");
  assert.equal(await page.evaluate(() => localStorage.getItem("webseed:hello:checks")), null);
  await typeLine(page, 0, "ls ~/lab/answer.txt 2>&1; echo FRESH-$((1+1))");
  await waitForText(page, "#pane-0", /No such file[\s\S]*FRESH-2/);
  await page.close();
});

test("a machine that powers off shows Stopped with Restart, which boots it again", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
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
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  // The fixture's setup.sh installs a program under /opt/seed/run; a plain file there makes it fail.
  await typeLine(page, 0, "echo dees | sudo -S sh -c 'rm -rf /opt/seed/run && touch /opt/seed/run && sync'; echo BROKE-$((1+1))");
  await waitForText(page, "#pane-0", /BROKE-2/);
  await page.reload();
  await waitForText(page, "#state", new RegExp(`^${MSG.state.setupFailed}$`), 120_000);
  await waitForText(page, "#banner", new RegExp(LATER.boot.setupFailed.slice(0, 30)));
  await waitForText(page, "#pane-0", /\/opt\/seed\/run/);
  await page.locator("#banner button", { hasText: MSG.resetLab }).click();
  await Promise.all([page.waitForEvent("load", { timeout: 60_000 }), answerReset(page, LATER.reset.only)]);
  await waitForReady(page);
  await page.close();
});

test("work typed just before the tab is hidden and closed is there on the next visit (spec 8.7)", { timeout: 300_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  // No `sync` here: the page's own save on hide has to make this durable (ext4 delays writing a new file).
  await typeLine(page, 0, "rm -f ~/lab/late.txt; head -c 30000 /dev/zero | tr '\\0' 'x' > ~/lab/late.txt; echo WROTE-$((1+1))");
  await waitForText(page, "#pane-0", /WROTE-2/);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(1_500);
  await page.close();
  const again = await chrome.context.newPage();
  await again.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(again);
  await typeLine(again, 0, "echo LEN-$(wc -c < ~/lab/late.txt)-END");
  await waitForText(again, "#pane-0", /LEN-30000-END/);
  await again.close();
});

/** A lab page without its machine, once Reset can be pressed. */
async function pageOnly(): Promise<Page> {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.goto(`${server.url}/labs/hello/`);
  await page.locator("#reset:enabled").waitFor({ timeout: 60_000 });
  return page;
}

test("a double click on Reset lab asks once", { timeout: 120_000 }, async () => {
  const page = await pageOnly();
  await page.evaluate(() => {
    const b = document.getElementById("reset")!;
    b.click();
    b.click();
  });
  await page.locator("dialog.ask").first().waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator("dialog.ask").count(), 1);
  await page.keyboard.press("Escape");
  await page.locator("dialog.ask").waitFor({ state: "detached" });
  // Cancelled, it can be asked again.
  await page.locator("#reset").click();
  await page.locator("dialog.ask").waitFor();
  await page.close();
});

test("a deploy that replaces the disk while the page is open is told in a notice", { timeout: 120_000 }, async () => {
  const page = await pageOnly();
  const shown = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const notice = page.locator(".notice", { hasText: MSG.updated(true) });
  const asked = page.waitForResponse(/\/build\.json$/);
  await shown();
  await asked;
  await page.waitForTimeout(200);
  assert.equal(await notice.count(), 0, "the site still has this page's files");
  await page.route("**/build.json", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll("/disk/seed-", "/disk/seed-f") });
  });
  await shown();
  await notice.waitFor();
  await shown();
  await page.waitForTimeout(200);
  assert.equal(await notice.count(), 1);
  await page.close();
});
