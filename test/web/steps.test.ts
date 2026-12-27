// The instructions' steps in Chrome (guided instructions spec 4.3), on the fixture site's guided lab.
// The disk is never fetched: these tests need only the page.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { errors, type Page, type Route } from "playwright-core";
import { MARK } from "../../site/client/marks.ts";
import { MSG } from "../../site/client/messages.ts";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, waitForText, type Chrome, withoutDisk } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let noJs: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  noJs = await openChrome({ javaScriptEnabled: false });
  // The first visit installs the service worker and reloads once; get that out of the way.
  const page = await open("/labs/guided/");
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 30_000 });
  await page.close();
});
after(async () => {
  await chrome?.close();
  await noJs?.close();
  await server?.close();
});

async function open(path: string, browser = chrome): Promise<Page> {
  const page = await browser.context.newPage();
  await withoutDisk(page);
  await page.goto(`${server.url}${path}`);
  if (browser === chrome) await booted(page);
  return page;
}

/** The page has booted: the one-time isolation reload is over and the step bar is live. */
async function booted(page: Page): Promise<void> {
  await page.waitForFunction(() => crossOriginIsolated && document.querySelector("nav.steps a[aria-current]") !== null, null, { timeout: 30_000 });
}

/** The ids of the steps shown. */
const shown = (page: Page) => page.locator("section.step:not([hidden])").evaluateAll((s) => s.map((e) => e.id));

async function expectShown(page: Page, ids: string[]): Promise<void> {
  await page.waitForFunction((want) => {
    const got = [...document.querySelectorAll("section.step:not([hidden])")].map((e) => e.id);
    return JSON.stringify(got) === JSON.stringify(want);
  }, ids, { timeout: 5_000 }).catch((e) => {
    if (!(e instanceof errors.TimeoutError)) throw e; // a navigation or closed page is not "not yet"
  });
  assert.deepEqual(await shown(page), ids);
}

test("without JavaScript, every step shows, in order, and the step bar links to each", async () => {
  const page = await open("/labs/guided/", noJs);
  assert.deepEqual(await shown(page), ["concepts", "environment", "task-01", "task-02"]);
  for (const id of ["concepts-title", "environment-title", "task-01-title", "task-02-title"]) assert.ok(await page.locator(`#${id}`).isVisible(), id);
  assert.deepEqual(await page.locator("nav.steps a").evaluateAll((a) => a.map((e) => e.getAttribute("href"))), ["#concepts", "#environment", "#task-01", "#task-02"]);
  await page.close();
});

test("one step shows at a time; Next, Back, the step bar and the browser's Back move between them", async () => {
  const page = await open("/labs/guided/");
  await page.evaluate(() => localStorage.removeItem("webseed:guided:step"));
  await page.reload();
  await booted(page);
  await expectShown(page, ["concepts"]);
  assert.equal(await page.locator('nav.steps a[aria-current="step"]').getAttribute("href"), "#concepts");
  assert.equal(await page.evaluate(() => location.hash), "#concepts", "the URL names the step shown");

  await page.locator("#concepts .pager a.next").click();
  await expectShown(page, ["environment"]);
  // The browser reveals the step (beforematch) a task before hashchange moves focus to its heading, and a frame can
  // come between them, with focus on the body: wait for it, rather than read it in that frame.
  await page.waitForFunction(() => document.activeElement?.id === "environment-title", null, { timeout: 5_000 }).catch(() => {});
  assert.equal(await page.evaluate(() => document.activeElement?.id), "environment-title", "focus moves to the step's heading");
  assert.equal(await page.locator('nav.steps a[aria-current="step"]').getAttribute("href"), "#environment");

  await page.locator('nav.steps a[href="#task-02"]').click();
  await expectShown(page, ["task-02"]);
  await page.goBack();
  await expectShown(page, ["environment"]);
  await page.locator("#environment .pager a.back").click();
  await expectShown(page, ["concepts"]);
  await page.close();
});

test("a step shown after the first comes in from the side the student moved to; the one the page opens at is simply there", async () => {
  const page = await open("/labs/guided/#task-02");
  await expectShown(page, ["task-02"]);
  const entering = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("section.step[data-enter]")].map((s) => [s.id, s.dataset.enter])));
  const motion = () => page.evaluate(() => getComputedStyle(document.querySelector("section.step:not([hidden])")!).animationName);
  assert.deepEqual(await entering(), {});
  await page.locator('nav.steps a[href="#concepts"]').click();
  await expectShown(page, ["concepts"]);
  assert.deepEqual(await entering(), { concepts: "back" });
  await page.locator("#concepts .pager a.next").click();
  await expectShown(page, ["environment"]);
  assert.deepEqual(await entering(), { environment: "next" }, "a step left behind is unmarked, so it comes in again next time");
  assert.equal(await motion(), "enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await motion(), "fade", "with reduced motion it only fades in");
  await page.evaluate(() => localStorage.removeItem("webseed:guided:step")); // the next test's first visit opens the first step
  await page.close();
});

test("the first step is named in the URL, so the browser's Back returns to it", async () => {
  const page = await open("/labs/guided/");
  await page.evaluate(() => localStorage.removeItem("webseed:guided:step"));
  await page.reload();
  await booted(page);
  await expectShown(page, ["concepts"]);
  assert.equal(await page.evaluate(() => location.hash), "#concepts");
  await page.locator("#concepts .pager a.next").click();
  await expectShown(page, ["environment"]);
  await page.goBack();
  await expectShown(page, ["concepts"]);
  assert.equal(await page.evaluate(() => location.hash), "#concepts");
  await page.close();
});

test("a hash opens its step, an element's hash opens the step holding it, and a reload reopens the step last shown", async () => {
  let page = await open("/labs/guided/#task-02");
  await expectShown(page, ["task-02"]);
  await page.close();
  page = await open("/labs/guided/");
  await expectShown(page, ["task-02"]);
  await page.close();
  page = await open("/labs/guided/#task-01-title");
  await expectShown(page, ["task-01"]);
  await page.close();
});

test("find-in-page opens the step that holds the match", async () => {
  const page = await open("/labs/guided/#concepts");
  await expectShown(page, ["concepts"]);
  await page.evaluate(() => document.getElementById("task-02")!.dispatchEvent(new Event("beforematch")));
  await expectShown(page, ["task-02"]);
  assert.equal(await page.evaluate(() => location.hash), "#task-02", "the URL follows the step find-in-page opened");
  await page.close();
});

test("the step bar marks a task's last Check result, for sight and for screen readers", async () => {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => localStorage.setItem("webseed:guided:checks", JSON.stringify({ "01": { passed: true, at: "2026-12-23T10:00:00.000Z" } })));
  await page.goto(`${server.url}/labs/guided/#task-02`);
  const link = page.locator('nav.steps a[data-task="01"]');
  await page.waitForFunction(() => document.querySelector('nav.steps a[data-task="01"]')?.getAttribute("data-result") === "passed", null, { timeout: 5_000 });
  assert.equal(await link.getAttribute("title"), "Task 1: Find the file");
  assert.equal(await page.getByRole("link", { name: "Task 1: Find the file, passed", exact: true }).count(), 1);
  assert.equal(await page.locator('nav.steps a[data-task="02"]').getAttribute("data-result"), null);
  // The tick is the stylesheet's, drawn after the link.
  const after = (sel: string) => page.locator(sel).evaluate((a) => getComputedStyle(a, "::after").maskImage);
  assert.match(await after('nav.steps a[data-task="01"]'), /^url\("data:image\/svg\+xml/, "a passed task shows the drawn tick");
  assert.equal(await page.locator('nav.steps a[data-task="02"]').evaluate((a) => getComputedStyle(a, "::after").content), "none");
  // The last step's progress list marks it too.
  assert.equal(await page.locator('#finish-progress ~ ol a[data-task="01"]').getAttribute("data-result"), "passed");
  await page.close();
});

test("finishing the last task plays the completion moment once; a reload or an unmarked task does not", async () => {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem("test-init")) { sessionStorage.setItem("test-init", "1"); localStorage.setItem("webseed:guided:checks", JSON.stringify({ "01": { passed: true, at: "2026-12-23T10:00:00.000Z" } })); } });
  await page.goto(`${server.url}/labs/guided/#task-02`);
  const mark = page.getByRole("button", { name: "Mark task 2 done" });
  await mark.waitFor();
  const nav = page.locator("nav.steps");
  assert.equal(await nav.getAttribute("data-complete"), null, "a stored pass is not a finish");
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-fresh"), null);
  await mark.click();
  assert.equal(await page.locator('nav.steps a[data-task="02"]').getAttribute("data-fresh"), "");
  assert.equal(await nav.getAttribute("data-complete"), "", "the last task done finishes the lab");
  await page.reload();
  await page.waitForFunction(() => document.querySelector('nav.steps a[data-task="02"]')?.getAttribute("data-result") === "done", null, { timeout: 5_000 });
  assert.equal(await nav.getAttribute("data-complete"), null, "the moment does not replay on a reload");
  assert.equal(await page.locator('nav.steps a[data-task="02"]').getAttribute("data-fresh"), null);
  await mark.click();
  await mark.click();
  assert.equal(await nav.getAttribute("data-complete"), "");
  await mark.click();
  assert.equal(await nav.getAttribute("data-complete"), null, "unmarking a task takes the finish back");
  await page.close();
});

test("the step bar is one row, and where the column has room the current task shows its name there", async () => {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.goto(`${server.url}/labs/guided/#task-01`);
  const current = page.locator('nav.steps a[aria-current="step"]');
  await current.waitFor();
  const rows = () => page.locator("nav.steps li").evaluateAll((lis) => new Set(lis.map((li) => Math.round(li.getBoundingClientRect().top))).size);
  // The number shows, or the name (the .sr text, unclipped) does.
  const shows = () => current.evaluate((a) => ({ number: getComputedStyle(a.querySelector("[aria-hidden]")!).display !== "none", name: getComputedStyle(a.querySelector("[aria-hidden] + .sr")!).clipPath === "none" }));
  assert.equal(await rows(), 1);
  assert.deepEqual(await shows(), { number: true, name: false }, "a narrow column: the number");
  await page.setViewportSize({ width: 2200, height: 900 });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('nav.steps a[aria-current="step"] [aria-hidden] + .sr')!).clipPath === "none", null, { timeout: 5_000 });
  assert.deepEqual(await shows(), { number: false, name: true });
  assert.equal(await rows(), 1);
  await page.close();
});

test("a task without a Check can be marked done, which the step bar ticks and a reload keeps, and unmarked", async () => {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem("test-init")) { sessionStorage.setItem("test-init", "1"); localStorage.clear(); } });
  await page.goto(`${server.url}/labs/guided/#task-02`);
  const mark = page.getByRole("button", { name: "Mark task 2 done" });
  await mark.waitFor();
  assert.equal(await mark.getAttribute("aria-pressed"), "false");
  await mark.click();
  assert.equal(await mark.getAttribute("aria-pressed"), "true");
  const link = page.locator('nav.steps a[data-task="02"]');
  assert.equal(await link.getAttribute("data-result"), "done");
  assert.equal(await page.getByRole("link", { name: "Task 2: Read it, marked done", exact: true }).count(), 1);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('nav.steps a[data-task="02"]')?.getAttribute("data-result") === "done", null, { timeout: 5_000 });
  assert.equal(await mark.getAttribute("aria-pressed"), "true");
  await mark.click();
  assert.equal(await link.getAttribute("data-result"), null);
  assert.equal(await page.evaluate(() => localStorage.getItem("webseed:guided:checks")), "{}");
  // A task with a Check has no such button.
  assert.equal(await page.locator('[data-done="01"]').count(), 0);
  await page.close();
});

test("on a slow first visit, one step shows before the machine's code arrives; then the page boots and the step bar keeps the stored result", async () => {
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => localStorage.setItem("webseed:guided:checks", JSON.stringify({ "01": { passed: true, at: "2026-12-23T10:00:00.000Z" } })));
  // unkernel's SDK and the terminal (about 1.8 MB) each arrive 3 s late, as on a slow connection with a cold cache.
  // Routing also turns off the HTTP cache, so earlier tests' copies do not count.
  let held = 0;
  let released = false;
  const late = (route: Route) => {
    held++;
    setTimeout(() => {
      released = true;
      void route.continue().catch(() => {});
    }, 3_000);
  };
  await page.route(/\/sdk\/[^?#]+$/, late);
  await page.route(/\/vendor\/wterm-[^/]+\/[^?#]+\.js$/, late);
  await page.goto(`${server.url}/labs/guided/#task-02`, { waitUntil: "commit" });
  // Within a second of the page arriving, its HTML is parsed and one step shows, while the heavy code is still held.
  await page.waitForFunction(
    () => document.readyState !== "loading" && document.querySelectorAll("section.step:not([hidden])").length === 1,
    null,
    { timeout: 1_000, polling: 50 },
  );
  assert.ok(held > 0, "the SDK and the terminal were asked for");
  assert.equal(released, false, "one step showed before the SDK and the terminal arrived");
  assert.deepEqual(await shown(page), ["task-02"]);
  assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "focus stays where it was on load");
  // After the delay, the page goes on to boot the machine, and the stored result marks the step bar.
  await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK.boot, { timeout: 30_000 });
  assert.equal(released, true);
  assert.equal(await page.locator('nav.steps a[data-task="01"]').getAttribute("data-result"), "passed");
  assert.equal(await page.locator('nav.steps a[data-task="02"]').getAttribute("data-result"), null);
  await page.close();
});

test("a self-check answer opens in place, and Differs from SEED starts folded", async () => {
  const page = await open("/labs/guided/#concepts");
  const q = page.locator("#concepts details.selfcheck").first();
  assert.equal(await q.locator(".answer").isVisible(), false);
  await q.locator("summary").click();
  await q.locator(".answer").waitFor({ timeout: 2_000 }); // it unrolls to its height (style.css), there from the next frame
  assert.ok(await q.locator(".answer").isVisible());
  assert.equal(await q.locator(".reveal .show").isVisible(), false, "the toggle says Hide answer once open");
  assert.ok(await q.locator(".reveal .hide").isVisible());
  await page.locator('nav.steps a[href="#environment"]').click();
  await expectShown(page, ["environment"]);
  assert.equal(await page.locator("#environment details.differs").getAttribute("open"), null);
  await page.close();
});

test("a command block's Copy copies only the commands; Paste in terminal waits for the machine", async () => {
  await chrome.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: server.url });
  const page = await open("/labs/guided/#task-02");
  const block = page.locator("#task-02 .cmd");
  const copy = block.getByRole("button", { name: MSG.commands.copy });
  const paste = block.getByRole("button", { name: MSG.commands.paste });
  assert.equal(await paste.isDisabled(), true, "no machine runs here: the disk is refused");
  await copy.click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()) !== "");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "cd ~/lab\ncat found");
  assert.equal(await block.locator(".said").textContent(), MSG.commands.copied);
  // The status line is out of sight but held in its block: placed against the page, it stretched the page below the window.
  assert.ok(await block.locator(".said").evaluate((said) => (said as HTMLElement).offsetParent === said.closest(".cmd")));
  // Prompts and notes are not part of a selection either.
  assert.deepEqual(await block.locator(".p, .n").evaluateAll((e) => e.map((x) => getComputedStyle(x).userSelect)), ["none", "none", "none"]);
  await page.close();
});

test("on a wide screen only the instructions pane scrolls, on every step: the page itself does not", async () => {
  // A short window puts each step's task list below the fold. Its screen-reader texts (.sr, position: absolute)
  // once took the page as their containing block and stretched it, so a page on the Lab environment or the last
  // step scrolled up and down, past a blank space under the lab.
  const page = await open("/labs/guided/");
  await page.setViewportSize({ width: 1280, height: 360 });
  const ids = await page.locator("section.step").evaluateAll((s) => s.map((e) => e.id));
  for (const id of ids) {
    await page.evaluate((h) => (location.hash = h), id);
    await expectShown(page, [id]);
    const doc = await page.evaluate(() => ({ scroll: document.scrollingElement!.scrollHeight, client: innerHeight }));
    assert.ok(doc.scroll <= doc.client, `on ${id}, the page is ${doc.scroll} px tall in a ${doc.client} px window`);
  }
  await page.close();
});

test("printing a lab page lays out one column and shows every step", async () => {
  const page = await open("/labs/guided/");
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.emulateMedia({ media: "print" });
  assert.deepEqual(await page.locator("section.step").evaluateAll((s) => s.map((e) => (e as HTMLElement).checkVisibility())), [true, true, true, true]);
  const pane = await page.locator(".instructions").evaluate((e) => ({ overflowY: getComputedStyle(e).overflowY, scroll: e.scrollHeight, client: e.clientHeight }));
  assert.equal(pane.overflowY, "visible");
  assert.ok(pane.scroll <= pane.client + 1, `scrollHeight ${pane.scroll} fits clientHeight ${pane.client}`);
  assert.equal(await page.locator(".workspace").isVisible(), false);
  assert.equal(await page.locator(".cmd-bar").first().isVisible(), false, "no buttons on paper");
  await page.close();
});
