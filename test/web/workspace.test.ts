import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page, Request } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { WORDS } from "../../site/words.ts";
import { SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
before(async () => {
  server = await startServer(SITE);
  chrome = await openChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

/** Opens a lab and records every request URL the page and its workers make. */
async function openLab(id: string): Promise<{ page: Page; urls: string[]; stop: () => void }> {
  const urls: string[] = [];
  const page = await chrome.context.newPage();
  page.on("request", (r) => urls.push(r.url()));
  const onRequest = (r: Request) => void urls.push(r.url());
  chrome.context.on("request", onRequest);
  await page.goto(`${server.url}/labs/${id}/`);
  await waitForReady(page);
  return { page, urls, stop: () => chrome.context.off("request", onRequest) };
}

test("a crypto lab boots to a shell as seed that runs commands", { timeout: 240_000 }, async () => {
  const { page, urls, stop } = await openLab("secret-key-encryption");
  try {
    await waitForText(page, "#pane-0", /seed@VM:~\$ /);
    await typeLine(page, 0, "echo WEBSEED-$((6*7)); whoami; ls /opt/seed/lab/lab.json");
    await waitForText(page, "#pane-0", /WEBSEED-42[\s\S]*seed[\s\S]*\/opt\/seed\/lab\/lab\.json/);
    // R5: everything the page fetched came from its own origin.
    const foreign = urls.filter((u) => !u.startsWith(`${server.url}/`) && !u.startsWith("blob:") && !u.startsWith("data:"));
    assert.deepEqual(foreign, []);
    assert.ok(server.paths.some((p) => p.startsWith("/disk/seed-")), "the disk was read over HTTP");
    // The + tab opens another seed shell, numbered after the lab's two.
    await page.getByRole("button", { name: MSG.newTerminal }).click();
    await waitForText(page, "#tab-2", /^seed@VM \(3\)$/);
    await waitForText(page, "#pane-2", /seed@VM:~\$ /);
  } finally {
    stop();
    await page.close();
  }
});

test("the skip link and Paste in terminal take the student to the terminal, with the commands at its prompt", { timeout: 240_000 }, async () => {
  const { page, stop } = await openLab("secret-key-encryption");
  try {
    await waitForText(page, "#pane-0", /seed@VM:~\$ /);
    const inTerminal = () => page.evaluate(() => document.getElementById("pane-0")!.contains(document.activeElement));
    // The machine's start leaves the keyboard where it was: the top bar says Ready.
    await waitForReady(page);
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "nothing took the keyboard at boot");
    // The skip link (the page's first stop for Tab, render.test.ts) shows while focused, and leads into the terminal.
    const skip = page.getByRole("link", { name: WORDS.skip });
    await skip.focus();
    assert.ok(await skip.isVisible());
    await page.keyboard.press("Enter");
    assert.ok(await inTerminal(), "focus is in the terminal");
    // While a terminal has focus, the tab row says how to leave it: Esc, then Tab, reaches the way back to the step.
    assert.ok(await page.locator(".tabs .keys.terminal").isVisible());
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    const back = page.getByRole("link", { name: WORDS.back });
    assert.equal(await back.evaluate((a) => document.activeElement === a), true, "Esc, Tab: the way back");
    assert.ok(await back.isVisible());
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement?.matches("section.step:not([hidden]) > h2")), true, "back at the step's heading");
    await skip.focus();
    await page.keyboard.press("Enter");

    await page.locator('nav.steps a[href="#task-01"]').click();
    const block = page.locator("#task-01 .cmd").filter({ hasText: "./freq.py" });
    const paste = block.getByRole("button", { name: MSG.commands.paste });
    assert.equal(await paste.isDisabled(), false);
    await paste.click();
    await block.locator(".said").filter({ hasText: MSG.commands.pasted("seed@VM") }).waitFor({ state: "attached" });
    // The commands wait at the prompt, not run, until the student presses Enter there.
    await waitForText(page, "#pane-0", /seed@VM:~\$ cd ~\/lab[\s\S]*\.\/freq\.py/);
    assert.ok(await inTerminal());
    await page.keyboard.press("Enter");
    await waitForText(page, "#pane-0", /seed@VM:~\/lab\$ /);
  } finally {
    stop();
    await page.close();
  }
});

test("closing a terminal tab hangs up its shell and shows its neighbour", { timeout: 240_000 }, async () => {
  const { page, stop } = await openLab("secret-key-encryption");
  try {
    await page.getByRole("button", { name: MSG.newTerminal }).click();
    await waitForText(page, "#pane-2", /seed@VM:~\$ /);
    await typeLine(page, 2, "exec sleep 4242");
    await page.getByRole("button", { name: MSG.closeTerminal("seed@VM (3)") }).click();
    assert.equal(await page.locator("#tab-2, #pane-2").count(), 0);
    assert.equal(await page.locator("#tab-1").getAttribute("aria-selected"), "true");
    // The closed tab's shell got SIGHUP, and the program it ran went with it.
    await waitForText(page, "#pane-0", /seed@VM:~\$ /);
    await typeLine(page, 0, "sleep 1; echo SLEEPERS=$(pgrep -cf 'sleep 4242')");
    await waitForText(page, "#pane-0", /SLEEPERS=0/);
    // Delete closes the focused tab too.
    await page.locator("#tab-1").focus();
    await page.keyboard.press("Delete");
    assert.deepEqual(await page.locator("#tabs [role=tab]").allTextContents(), ["seed@VM"]);
    assert.equal(await page.locator("#tab-0").getAttribute("aria-selected"), "true");
  } finally {
    stop();
    await page.close();
  }
});

test("a network lab opens a root shell on each host", { timeout: 240_000 }, async () => {
  const { page, stop } = await openLab("tcp-attacks");
  try {
    const tabs = await page.locator("#tabs [role=tab]").allTextContents();
    assert.deepEqual(tabs, ["seed@VM", "victim", "user1", "user2"]);
    await waitForText(page, "#pane-1", /root@victim/);
    await typeLine(page, 1, "hostname; ip -brief addr show eth0");
    await waitForText(page, "#pane-1", /victim[\s\S]*10\.9\.0\.5/);
  } finally {
    stop();
    await page.close();
  }
});
