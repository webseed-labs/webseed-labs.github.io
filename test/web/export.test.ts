import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SiteManifest } from "../../site/build.ts";
import type { SiteServer } from "../../site/serve.ts";
import { MSG } from "../../site/client/messages.ts";
import { FIXTURE_SITE, openChrome, startServer, typeLine, waitForReady, waitForText, type Chrome } from "./support.ts";

let server: SiteServer;
let chrome: Chrome;
let dir: string;
before(async () => {
  server = await startServer(FIXTURE_SITE);
  chrome = await openChrome();
  dir = mkdtempSync(join(tmpdir(), "webseed-web-export-"));
});
after(async () => {
  await chrome?.close();
  await server?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

test("Export downloads the student's work, packed in the guest", { timeout: 240_000 }, async () => {
  const site = JSON.parse(readFileSync(join(FIXTURE_SITE, "build.json"), "utf8")) as SiteManifest;
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  // The lab's welcome box comes before the prompt, and stays out of the transcript (below).
  await waitForText(page, "#pane-0", /WebSeed · Hello \(test fixture\) · seed@VM[\s\S]*› Say hello with echo hello\.[\s\S]*seed@VM:~\$ /);
  await typeLine(page, 0, "echo 42 > ~/lab/answer.txt; echo EXPORT-$((2*3))");
  await waitForText(page, "#pane-0", /EXPORT-6/);
  await page.locator('[data-check="01"] button').click();
  await waitForText(page, '[data-check="01"] .result', /^Passed/);

  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 120_000 }), page.locator("#export").click()]);
  assert.match(download.suggestedFilename(), /^webseed-hello-\d{8}-\d{4}\.tar\.gz$/);
  const tgz = join(dir, "export.tar.gz");
  await download.saveAs(tgz);
  const out = join(dir, "export");
  mkdirSync(out);
  execFileSync("tar", ["-xzf", tgz, "-C", out]);

  assert.equal(readFileSync(join(out, "lab", "answer.txt"), "utf8"), "42\n");
  assert.match(readFileSync(join(out, "transcripts", "01-seed@vm.txt"), "utf8"), /EXPORT-6/);
  assert.doesNotMatch(readFileSync(join(out, "transcripts", "01-seed@vm.txt"), "utf8"), /\x1b/);
  assert.doesNotMatch(readFileSync(join(out, "transcripts", "01-seed@vm.txt"), "utf8"), /Say hello with/);
  assert.equal(JSON.parse(readFileSync(join(out, "checks.json"), "utf8"))["01"].passed, true);
  const meta = JSON.parse(readFileSync(join(out, "meta.json"), "utf8"));
  assert.equal(meta.lab, "hello");
  assert.equal(meta.disk, site.disk.sha256);
  assert.equal(meta.build, site.build);
  assert.match(meta.note, /not tamper-proof/);
  assert.equal(await page.locator("#export").isDisabled(), false);
  // The last step's Export is the top bar's twin: shown, and on and off with it.
  await page.locator("nav.steps a").last().click();
  const twin = page.locator(".finish [data-export]");
  assert.ok(await twin.isVisible());
  assert.equal(await twin.isDisabled(), false);
  await page.locator("#export").evaluate((b) => ((b as HTMLButtonElement).disabled = true));
  await page.waitForFunction(() => (document.querySelector(".finish [data-export]") as HTMLButtonElement).disabled);
  await page.locator("#export").evaluate((b) => ((b as HTMLButtonElement).disabled = false));
  await page.waitForFunction(() => !(document.querySelector(".finish [data-export]") as HTMLButtonElement).disabled);
  await page.close();
});

test("a closed terminal's transcript stays in Export", { timeout: 240_000 }, async () => {
  const page = await chrome.context.newPage();
  await page.goto(`${server.url}/labs/hello/#task-01`);
  await waitForReady(page);
  await page.getByRole("button", { name: MSG.newTerminal }).click();
  await waitForText(page, "#pane-1", /seed@VM:~\$ /);
  await typeLine(page, 1, "echo CLOSED-$((3*3))");
  await waitForText(page, "#pane-1", /CLOSED-9/);
  await page.getByRole("button", { name: MSG.closeTerminal("seed@VM (2)") }).click();
  assert.equal(await page.locator("#tab-1").count(), 0);

  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 120_000 }), page.locator("#export").click()]);
  const tgz = join(dir, "closed.tar.gz");
  await download.saveAs(tgz);
  const out = join(dir, "closed");
  mkdirSync(out);
  execFileSync("tar", ["-xzf", tgz, "-C", out]);
  const text = readFileSync(join(out, "transcripts", "02-seed@vm-2.txt"), "utf8");
  assert.match(text, /CLOSED-9/);
  assert.ok(text.includes(MSG.terminalClosed), "the transcript says the tab was closed");
  await page.close();
});
