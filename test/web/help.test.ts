// Hints and answers in Chrome (hints and answers spec 4.3, 4.4), on the fixture site's guided lab.
// Most tests need only the page, so the disk is refused; the last boots the machine to send an
// answer to it and to Reset.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { MSG } from "../../site/client/messages.ts";
import { LATER } from "../../site/client/messages-later.ts";
import type { SiteServer } from "../../site/serve.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome, withoutDisk } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  await chrome.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: server.url });
  // The first visit installs the service worker and reloads once; get that out of the way.
  const page = await open("/labs/guided/", false);
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 30_000 });
  await page.close();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

/**
 * A guided-lab page. `boot` false refuses the disk (no machine); true lets it boot. The context is
 * shared, so each page starts from clean localStorage (`stored` seeds it), cleared once per tab: a
 * sessionStorage flag keeps a reload from clearing again, so the reload and Reset tests still work.
 */
async function open(path: string, boot: boolean, stored?: Record<string, string>): Promise<Page> {
  const page = await chrome.context.newPage();
  if (!boot) await withoutDisk(page);
  await page.addInitScript((seed: Record<string, string> | null) => {
    if (sessionStorage.getItem("test-init")) return;
    sessionStorage.setItem("test-init", "1");
    localStorage.clear();
    if (seed) for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, stored ?? null);
  await page.goto(`${server.url}${path}`);
  await page.waitForFunction(() => crossOriginIsolated && document.querySelector(".help[data-help]:not([hidden])") !== null, null, { timeout: 30_000 });
  return page;
}

const row = (page: Page, id: string) => page.locator(`.help[data-help="${id}"]`);
const next = (page: Page, id: string) => row(page, id).locator("button.help-next");
const levels = (page: Page) => page.evaluate(() => localStorage.getItem("webseed:guided:help"));

test("hints open in order, then the answer asks first, and Keep trying closes the question", async () => {
  const page = await open("/labs/guided/#task-01", false);
  const r = row(page, "01");
  assert.equal(await r.locator(".help-part").count(), 0, "nothing shown before a click");

  await next(page, "01").click();
  await r.locator(".help-part.hint").waitFor();
  // Focus moves to the new part's label.
  assert.equal(await page.evaluate((text) => document.activeElement?.textContent === text, LATER.help.hint(1)), true);
  assert.deepEqual(await r.locator(".help-part.hint .help-label").allTextContents(), [LATER.help.hint(1)]);
  assert.equal(await next(page, "01").textContent(), LATER.help.next);

  await next(page, "01").click();
  assert.deepEqual(await r.locator(".help-part.hint .help-label").allTextContents(), [LATER.help.hint(1), LATER.help.hint(2)]);
  assert.equal(await next(page, "01").textContent(), LATER.help.answer);

  // The answer asks first, in place of the button, with focus on the question; Keep trying is the main answer.
  await next(page, "01").click();
  assert.equal(await next(page, "01").isHidden(), true);
  const confirm = r.locator(".help-confirm");
  assert.equal(await confirm.locator("p").evaluate((p) => document.activeElement === p), true);
  assert.deepEqual(await confirm.locator("button").allTextContents(), [LATER.help.confirmNo, LATER.help.confirmYes]);
  assert.equal(await confirm.locator("button.primary").textContent(), LATER.help.confirmNo);
  await confirm.getByRole("button", { name: LATER.help.confirmNo }).click();
  assert.equal(await confirm.count(), 0);
  assert.equal(await next(page, "01").isVisible(), true);
  assert.equal(await r.locator(".help-part.answer").count(), 0, "Keep trying did not reveal the answer");

  // Show the answer: the answer section, its button gone, and the level stored.
  await next(page, "01").click();
  await r.locator(".help-confirm").getByRole("button", { name: LATER.help.confirmYes }).click();
  await r.locator(".help-part.answer").waitFor();
  assert.equal(await r.locator(".help-part.answer .help-label").textContent(), LATER.help.answerLabel);
  assert.equal(await next(page, "01").isHidden(), true);
  // The answer's command block has Copy and a disabled Paste; its file block a disabled Save.
  const cmd = r.locator(".help-part.answer .cmd");
  assert.equal(await cmd.getByRole("button", { name: MSG.commands.copy }).isEnabled(), true);
  assert.equal(await cmd.getByRole("button", { name: MSG.commands.paste }).isDisabled(), true);
  assert.equal(await r.locator(".help-part.answer .code.file").getByRole("button", { name: MSG.commands.save }).isDisabled(), true);
  assert.equal(await levels(page), '{"01":3}');

  // Hide folds it all away, saying what was opened; Show again brings it back, with the keyboard on hint 1.
  const toggle = r.locator("button.help-toggle");
  await toggle.click();
  assert.equal(await r.locator(".help-body").isHidden(), true);
  assert.equal(await r.locator(".help-before").textContent(), LATER.help.before(3, 2));
  assert.equal(await toggle.textContent(), LATER.help.show);
  await toggle.click();
  assert.equal(await r.locator(".help-part.answer").isVisible(), true);
  assert.equal(await page.evaluate((text) => document.activeElement?.textContent === text, LATER.help.hint(1)), true);
  assert.equal(await toggle.textContent(), LATER.help.hide);
  await page.close();
});

/** Holds back the first answer to a request for `pattern` until the returned function is called. */
async function hold(page: Page, pattern: RegExp): Promise<() => void> {
  let release = () => {};
  const gate = new Promise<void>((done) => (release = done));
  await page.route(pattern, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

test("a double click on the hint button opens one hint, while the hints download and after", async () => {
  const page = await open("/labs/guided/#task-01", false);
  const release = await hold(page, /\/help-[0-9a-f]+\.json$/);
  await next(page, "01").dblclick();
  await waitForText(page, '.help[data-help="01"] .help-status', new RegExp(LATER.help.loading));
  await next(page, "01").dblclick();
  release();
  await row(page, "01").locator(".help-part").first().waitFor();
  await page.waitForTimeout(300);
  assert.deepEqual(await row(page, "01").locator(".help-label").allTextContents(), [LATER.help.hint(1)]);
  assert.equal(await levels(page), '{"01":1}');
  await page.close();
});

test("a returning student's click counts while the help code is still on its way", async () => {
  // Task 1's hint was opened on a past visit, so the page loads the help code by itself; the click is for Task 2.
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => localStorage.setItem("webseed:guided:help", '{"01":1}'));
  let help = "";
  const release = await (async () => {
    let done = () => {};
    const gate = new Promise<void>((r) => (done = r));
    // help.ts's chunk, known by its words: held back until the click.
    await page.route(/\/chunk-[\w-]+\.js$/, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes("help-confirm")) {
        help = route.request().url();
        await gate;
      }
      await route.fulfill({ response, body });
    });
    return done;
  })();
  await page.goto(`${server.url}/labs/guided/#task-02`);
  await page.waitForFunction(() => crossOriginIsolated && document.querySelector('.help[data-help="02"]:not([hidden])') !== null, null, { timeout: 30_000 });
  await next(page, "02").click();
  assert.notEqual(help, "", "the help code is asked for before the click");
  assert.equal(await row(page, "02").locator(".help-part").count(), 0);
  release();
  await row(page, "02").locator(".help-part.hint").waitFor({ timeout: 10_000 });
  assert.deepEqual(await row(page, "02").locator(".help-label").allTextContents(), [LATER.help.hint(1)]);
  await page.close();
});

test("nothing loads until a hint is asked; after a reload what was opened comes back folded, and Show again fetches it", async () => {
  const seen: string[] = [];
  const page = await chrome.context.newPage();
  await withoutDisk(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem("test-init")) { sessionStorage.setItem("test-init", "1"); localStorage.clear(); } });
  page.on("request", (req) => seen.push(new URL(req.url()).pathname));
  await page.goto(`${server.url}/labs/guided/#task-02`);
  await page.waitForFunction(() => crossOriginIsolated && document.querySelector('.help[data-help="02"]:not([hidden])') !== null, null, { timeout: 30_000 });
  assert.equal(seen.some((p) => /help-.*\.json$/.test(p)), false, "no help fetched before a click");

  await next(page, "02").click();
  await row(page, "02").locator(".help-part.hint").waitFor();
  assert.equal(await levels(page), '{"02":1}');
  await page.reload();
  seen.length = 0;
  await page.waitForFunction(() => crossOriginIsolated && document.querySelector('.help[data-help="02"]:not([hidden])') !== null, null, { timeout: 30_000 });
  // Task 02's row says hint 1 was opened, folded away, and fetches nothing until Show again.
  await row(page, "02").locator(".help-before").getByText(LATER.help.before(1, 1)).waitFor();
  assert.equal(await row(page, "02").locator(".help-part").count(), 0);
  assert.equal(await next(page, "02").isHidden(), true, "the next part waits until the opened ones show");
  assert.equal(seen.some((p) => /help-.*\.json$/.test(p)), false);
  await row(page, "02").getByRole("button", { name: LATER.help.show }).click();
  await row(page, "02").locator(".help-part.hint").waitFor();
  assert.deepEqual(await row(page, "02").locator(".help-label").allTextContents(), [LATER.help.hint(1)]);
  assert.equal(await next(page, "02").textContent(), LATER.help.answer);
  assert.equal(await row(page, "01").locator(".help-part").count(), 0);
  await page.close();
});

test("a failed fetch says so, and the button tries again", async () => {
  const page = await open("/labs/guided/#task-01", false);
  await page.route("**/help-*.json", (route) => route.abort());
  await next(page, "01").click();
  await row(page, "01").locator(".help-status").getByText(MSG.help.failed).waitFor();
  assert.equal(await row(page, "01").locator(".help-part").count(), 0);
  await page.unroute("**/help-*.json");
  await next(page, "01").click();
  await row(page, "01").locator(".help-part.hint").waitFor();
  assert.equal(await row(page, "01").locator(".help-status").textContent(), "");
  await page.close();
});

test("an answer's commands paste into the terminal, its file saves under ~/lab/answers, and Reset forgets what was shown", { timeout: 240_000 }, async () => {
  const page = await open("/labs/guided/#task-01", true, { "webseed:guided:help": '{"01":3}' });
  await waitForReady(page);
  // What a past visit opened comes back folded: Show again shows it.
  await row(page, "01").getByRole("button", { name: LATER.help.show }).click();
  const answer = row(page, "01").locator(".help-part.answer");
  await answer.waitFor();

  // Paste in terminal puts the command at the prompt; the student presses Enter.
  await answer.locator(".cmd").getByRole("button", { name: MSG.commands.paste }).click();
  await page.locator("#pane-0").getByText("touch ~/lab/found").waitFor();
  await typeLine(page, 0, "");

  // Save to the lab writes the file as seed, under ~/lab/answers only.
  const save = answer.locator(".code.file").getByRole("button", { name: MSG.commands.save });
  await save.click();
  await answer.locator(".code.file .said").getByText(MSG.commands.saved("note.txt")).waitFor();
  await typeLine(page, 0, "cat ~/lab/answers/note.txt; ls ~/lab/answers");
  await page.locator("#pane-0").getByText("Found it.").waitFor();
  const pane = await page.locator("#pane-0").innerText();
  assert.match(pane, /note\.txt/);

  // Reset lab clears the shown parts with the Check results. Reset reloads the page, so wait for
  // the reloaded document: a visible help row with no parts (the pre-reload page still has three).
  await page.locator("#reset").click();
  await page.locator("dialog.ask").getByRole("button", { name: LATER.reset.only }).click();
  await page.waitForFunction(
    () => crossOriginIsolated && document.querySelector('.help[data-help="01"]:not([hidden])') !== null && document.querySelectorAll(".help-part, .help-before:not(:empty)").length === 0,
    null,
    { timeout: 60_000 },
  );
  assert.equal(await levels(page), null);
  await page.close();
});
