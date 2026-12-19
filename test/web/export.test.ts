import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SiteManifest } from "../../site/build.ts";
import type { SiteServer } from "../../site/serve.ts";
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
  await page.goto(`${server.url}/labs/hello/`);
  await waitForReady(page);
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
  assert.equal(JSON.parse(readFileSync(join(out, "checks.json"), "utf8"))["01"].passed, true);
  const meta = JSON.parse(readFileSync(join(out, "meta.json"), "utf8"));
  assert.equal(meta.lab, "hello");
  assert.equal(meta.disk, site.disk.sha256);
  assert.equal(meta.build, site.build);
  assert.match(meta.note, /not tamper-proof/);
  assert.equal(await page.locator("#export").isDisabled(), false);
  await page.close();
});
