// A web lab's Browser tab (spec 8.4) on the browser fixture lab: the lab
// machine's Firefox, shown through wland. One page boots the lab and the
// tests run in order on it, until its machine is stopped; the last visits a
// lab without a browser.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { record } from "../../src/measure.ts";
import { MARK } from "../../site/client/marks.ts";
import { MSG } from "../../site/client/messages.ts";
import { LATER } from "../../site/client/messages-later.ts";
import type { SiteServer } from "../../site/serve.ts";
import { BROWSER_CODE, FIXTURE_SITE, VIRGL, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

/** Spec section 10: Firefox's window after setup, on a first start and on later starts. */
const FIRST_WINDOW_MS = 90_000 * SLACK;
const LATER_WINDOW_MS = 30_000 * SLACK;
/** The page's title reaches the window title this soon after the window maps. */
const TITLE_MS = 30_000 * SLACK;
/** The fixture page's box fills the top half of Firefox's page and its button the bottom half. */
const BOX = 0.35;
const BUTTON = 0.85;

let server: SiteServer;
let chrome: Chrome;
let page: Page;
/** URLs asked for since the last reset, by the page and its worker, and their paths. */
let urls: string[] = [];
let paths: string[] = [];
const measured: Record<string, unknown> = {};

before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  chrome.context.on("request", (r) => {
    urls.push(r.url());
    paths.push(new URL(r.url()).pathname);
  });
});
after(async () => {
  record("browser-tab", "fixture:browser", measured);
  await chrome?.close();
  await server?.close();
});

/** Start times of a mark's entries on the page. */
const marks = (name: string) => page.evaluate((n) => performance.getEntriesByName(n).map((e) => e.startTime), name);

async function waitForMarks(name: string, count: number, timeoutMs: number): Promise<number> {
  await page.waitForFunction(([n, c]) => performance.getEntriesByName(n).length >= c, [name, count] as const, { timeout: timeoutMs, polling: 100 });
  return (await marks(name))[count - 1];
}

/** Waits until Firefox's window title (the Browser tab's tooltip, from wland) matches. */
async function waitForTitle(pattern: RegExp, timeoutMs: number): Promise<void> {
  await page.waitForFunction(
    ([source]) => new RegExp(source).test(document.getElementById("tab-browser")?.title ?? ""),
    [pattern.source] as const,
    { timeout: timeoutMs, polling: 100 },
  );
}

/** Clicks Firefox's page at a fraction of the pane's height, in the middle across. */
async function clickFirefox(fraction: number): Promise<void> {
  const box = await page.locator("#pane-browser").boundingBox();
  assert.ok(box, "the Browser pane has a box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * fraction);
}

/** The pane's line about Firefox is hidden (its own hidden attribute: the pane may be hidden too). */
const lineHidden = () => page.locator("#pane-browser .firefox").evaluate((e) => (e as HTMLElement).hidden);
const buttonHidden = () => page.locator("#pane-browser .firefox button").evaluate((e) => (e as HTMLElement).hidden);

test("first visit: the Browser tab, then Firefox's window within 90 s of setup, then its page; the terminal keeps the keys", { timeout: 360_000 }, async () => {
  page = await chrome.context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.log(`[page ${m.type()}] ${m.text()}`);
  });
  urls = [];
  paths = [];
  server.resetBytes();
  await page.goto(`${server.url}/labs/browser/`);
  await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK.prompt, { timeout: 180_000, polling: 50 });
  measured.bytesBeforePrompt = server.bytes;
  assert.ok(server.bytes <= BUDGET.fetchBeforePromptBytes, `fetched ${server.bytes} B before the prompt`);
  // The Browser tab comes after the terminal tabs, and the terminal is shown.
  assert.deepEqual(await page.locator("#tabs [role=tab]").allTextContents(), ["seed@VM", MSG.browser.tab]);
  assert.equal(await page.locator("#tab-0").getAttribute("aria-selected"), "true");

  await waitForReady(page);
  // The Browser tab is not clicked in this test: Firefox's window maps while the terminal is shown.
  await waitForText(page, "#pane-browser .firefox p", new RegExp(`^${MSG.browser.starting}$`), 10_000);
  const window = await waitForMarks(MARK.firefoxWindow, 1, FIRST_WINDOW_MS + 30_000);
  // A window that maps takes wland's keyboard; with the terminal shown, keys still go to the terminal.
  await typeLine(page, 0, "echo focus-$((2*21))");
  await waitForText(page, "#pane-0", /focus-42/);
  const [setupDone] = await marks(MARK.setupDone);
  const [start] = await marks(MARK.firefoxStart);
  measured.firstWindowMs = window - setupDone;
  measured.firstStartToWindowMs = window - start;
  console.log(`first start: window ${Math.round(window - setupDone)} ms after setup (${Math.round(window - start)} ms after seed-browser start)`);
  assert.ok(window - setupDone <= FIRST_WINDOW_MS, `Firefox's window ${window - setupDone} ms after setup`);
  const titled = Date.now();
  await waitForTitle(/^Fixture page\b/, TITLE_MS);
  measured.firstTitleAfterWindowMs = Date.now() - titled;
  assert.equal(await lineHidden(), true, "the pane's line is gone");
  // Had the line reached Firefox (its address bar, then Enter), it would show another page now.
  await page.waitForTimeout(2_000);
  assert.match((await page.locator("#tab-browser").getAttribute("title")) ?? "", /^Fixture page\b/);
  assert.equal(await page.locator("#tab-browser").getAttribute("aria-selected"), "false", "the Browser tab was never shown");
});

test("input: Firefox gets the keys only while the Browser tab is shown", { timeout: 120_000 }, async () => {
  await page.locator("#tab-browser").click();
  await clickFirefox(BOX);
  await page.waitForTimeout(500);
  await page.keyboard.type("hello-webseed", { delay: 20 });
  await clickFirefox(BUTTON);
  await waitForTitle(/^hello-webseed( — |$)/, 15_000);

  // The box has Firefox's focus again; then keys typed in a terminal stay there.
  await clickFirefox(BOX);
  await page.waitForTimeout(500);
  await typeLine(page, 0, "echo keys-$((6*7))");
  await waitForText(page, "#pane-0", /keys-42/);
  // Shown again, Firefox has the keys back without a click; the box holds only what was typed in it.
  await page.locator("#tab-browser").click();
  await page.waitForTimeout(500);
  await page.keyboard.type("-again", { delay: 20 });
  await clickFirefox(BUTTON);
  await waitForTitle(/^hello-webseed-again( — |$)/, 15_000);
});

test("an answer's Copy for Firefox copies the payload and shows the Browser tab", { timeout: 120_000 }, async () => {
  await chrome.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: server.url });
  // Show the task's step (one step at a time without a reload), then reveal its answer.
  await page.evaluate(() => (location.hash = "#task-01"));
  const r = page.locator('.help[data-help="01"]');
  await r.locator("button.help-next").waitFor({ state: "visible" });
  await r.locator("button.help-next").click(); // Hint 1
  await r.locator(".help-part.hint").waitFor();
  await r.locator("button.help-next").click(); // asks before the answer
  await r.locator(".help-confirm").getByRole("button", { name: LATER.help.confirmYes }).click();
  const block = r.locator(".help-part.answer .code.firefox");
  await block.waitFor();
  await block.getByRole("button", { name: MSG.commands.firefox }).click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()) === "hello from the answer", null, { timeout: 10_000 });
  assert.equal(await page.locator("#tab-browser").getAttribute("aria-selected"), "true", "Copy for Firefox showed the Browser tab");
});

test("reload: Firefox's window maps within 30 s of setup", { timeout: 300_000 }, async () => {
  await page.reload();
  await waitForReady(page, 180_000);
  const window = await waitForMarks(MARK.firefoxWindow, 1, LATER_WINDOW_MS + 30_000);
  const [setupDone] = await marks(MARK.setupDone);
  measured.reloadWindowMs = window - setupDone;
  console.log(`after a reload: window ${Math.round(window - setupDone)} ms after setup`);
  assert.ok(window - setupDone <= LATER_WINDOW_MS, `Firefox's window ${window - setupDone} ms after setup`);
  await waitForTitle(/^Fixture page\b/, TITLE_MS);
});

test("Firefox closed: the pane says so, and Start Firefox brings a window back", { timeout: 180_000 }, async () => {
  await typeLine(page, 0, "sudo pkill -x firefox-esr; echo KILLED-$((1+1))");
  await waitForText(page, "#pane-0", /KILLED-2/);
  await waitForMarks(MARK.firefoxGone, 1, 15_000);
  await page.locator("#tab-browser").click();
  await waitForText(page, "#pane-browser .firefox p", new RegExp(`^${MSG.browser.closed}$`), 15_000);
  // The button shows once seed-browser says Firefox has stopped (not a Check's restart).
  const button = page.locator("#pane-browser .firefox button");
  await button.waitFor({ state: "visible", timeout: 15_000 });
  assert.equal(await button.textContent(), MSG.browser.start);
  const windows = (await marks(MARK.firefoxWindow)).length;
  const clicked = await page.evaluate(() => performance.now());
  await button.click();
  const window = await waitForMarks(MARK.firefoxWindow, windows + 1, LATER_WINDOW_MS + 30_000);
  measured.restartWindowMs = window - clicked;
  console.log(`Start Firefox: window ${Math.round(window - clicked)} ms after the click`);
  assert.ok(window - clicked <= LATER_WINDOW_MS, `Firefox's window ${window - clicked} ms after Start Firefox`);
  assert.equal(await lineHidden(), true);
  await waitForTitle(/^Fixture page\b/, TITLE_MS);
});

test("Pause stops Firefox; the resumed lab starts it again, and the terminal goes on (spec 8.7)", { timeout: 300_000 }, async () => {
  assert.equal(await lineHidden(), true, "Firefox's window is up");
  await typeLine(page, 0, "export PAUSED=42; echo SET-$((40+2))");
  await waitForText(page, "#pane-0", /SET-42/);
  const asked = await page.evaluate(() => performance.now());
  await page.locator("#pause:enabled").click();
  await page.locator("#banner", { hasText: LATER.pause.done }).waitFor({ timeout: 120_000 });
  const saved = await page.evaluate(() => performance.now());
  measured.pauseMs = saved - asked;
  await page.getByRole("button", { name: LATER.pause.resume }).click();
  await waitForReady(page, 180_000);
  await typeLine(page, 0, "echo AFTER-$PAUSED");
  await waitForText(page, "#pane-0", /AFTER-42/);
  const [ready] = await marks(MARK.prompt);
  const window = await waitForMarks(MARK.firefoxWindow, 1, LATER_WINDOW_MS + 30_000);
  measured.resumeWindowMs = window;
  console.log(`Pause: saved in ${Math.round(saved - asked)} ms; after the reload, Firefox's window at ${Math.round(window)} ms (prompt mark ${ready === undefined ? "none" : Math.round(ready)})`);
  await waitForTitle(/^Fixture page\b/, TITLE_MS);
});

test("the machine stops with Firefox's window up: the pane says so, with no button", { timeout: 120_000 }, async () => {
  assert.equal(await lineHidden(), true, "Firefox's window is up");
  // Whether Start Firefox ever shows from here on. The window goes first (the relay's link drops),
  // then the machine: neither may offer the button.
  await page.evaluate(() => {
    const w = window as unknown as { buttonShown: boolean };
    const button = document.querySelector("#pane-browser .firefox button") as HTMLElement;
    w.buttonShown = false;
    new MutationObserver(() => {
      if (!button.hidden) w.buttonShown = true;
    }).observe(button, { attributes: true });
  });
  // -f: the machine goes at once, with Firefox still running (a plain poweroff stops it first).
  await typeLine(page, 0, "echo dees | sudo -S poweroff -f");
  await waitForText(page, "#state", new RegExp(`^${MSG.state.stopped}$`), 60_000);
  await waitForText(page, "#pane-browser .firefox p", new RegExp(`^${MSG.browser.stopped}$`), 10_000);
  // Nothing after the stop changes it (wland's windows go as it is disposed; no status polls).
  await page.waitForTimeout(3_000);
  assert.equal(await page.locator("#pane-browser .firefox p").textContent(), MSG.browser.stopped);
  assert.equal(await lineHidden(), false);
  assert.equal(await buttonHidden(), true, "no Start Firefox");
  assert.equal(await page.evaluate(() => (window as unknown as { buttonShown: boolean }).buttonShown), false, "Start Firefox never showed");
  assert.equal(await page.locator("#tab-browser").getAttribute("title"), null);
});

test("requests: nothing from other hosts, no GL renderer ever, and the Browser tab's code only on a web lab's page", { timeout: 240_000 }, async () => {
  // R5: everything the web lab's page fetched (wland's wasm too) came from its own origin.
  assert.deepEqual(urls.filter((u) => !u.startsWith(`${server.url}/`) && !u.startsWith("blob:") && !u.startsWith("data:")), []);
  const browserLab = paths;
  assert.deepEqual(browserLab.filter((p) => VIRGL.test(p)), [], "the web lab loaded unkernel's GL renderer");
  assert.ok(browserLab.some((p) => /\/chunk-browser-/.test(p)), "the web lab loaded the Browser tab's code");
  assert.ok(browserLab.some((p) => /\/wland-[0-9a-f]{12}\.wasm$/.test(p)), "the web lab loaded wland's wasm");
  await page.close();

  paths = [];
  const hello = await chrome.context.newPage();
  await hello.goto(`${server.url}/labs/hello/`);
  await waitForReady(hello);
  assert.equal(await hello.locator("#tab-browser").count(), 0, "no Browser tab");
  assert.deepEqual(paths.filter((p) => VIRGL.test(p) || BROWSER_CODE.test(p)), []);
  await hello.close();
});
