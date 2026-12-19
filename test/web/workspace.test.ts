import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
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
async function openLab(id: string): Promise<{ page: Page; urls: string[] }> {
  const urls: string[] = [];
  const page = await chrome.context.newPage();
  page.on("request", (r) => urls.push(r.url()));
  chrome.context.on("request", (r) => urls.push(r.url()));
  await page.goto(`${server.url}/labs/${id}/`);
  await waitForReady(page);
  return { page, urls };
}

test("a crypto lab boots to a shell as seed that runs commands", { timeout: 240_000 }, async () => {
  const { page, urls } = await openLab("secret-key-encryption");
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
    await page.close();
  }
});

test("a network lab opens a root shell on each host", { timeout: 240_000 }, async () => {
  const { page } = await openLab("tcp-attacks");
  try {
    const tabs = await page.locator("#tabs [role=tab]").allTextContents();
    assert.deepEqual(tabs, ["seed@VM", "victim", "user1", "user2"]);
    await waitForText(page, "#pane-1", /root@victim/);
    await typeLine(page, 1, "hostname; ip -brief addr show eth0");
    await waitForText(page, "#pane-1", /victim[\s\S]*10\.9\.0\.5/);
  } finally {
    await page.close();
  }
});
