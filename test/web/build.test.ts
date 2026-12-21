import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { BUDGET } from "../../src/budgets.ts";
import { loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { diskPath } from "../../src/paths.ts";
import type { SiteManifest } from "../../site/build.ts";
import { FIXTURE_SITE, SITE } from "./support.ts";

const manifest = (dir: string) => JSON.parse(readFileSync(join(dir, "build.json"), "utf8")) as SiteManifest;
const file = (dir: string, url: string) => join(dir, url.slice(1));
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]));
}

test("the site has a page and a bundle for every lab", async () => {
  const m = manifest(SITE);
  const labs = await loadLabs();
  assert.deepEqual(Object.keys(m.labs).sort(), labs.map((l) => l.manifest.id).sort());
  for (const [id, { page, bundle }] of Object.entries(m.labs)) {
    assert.ok(existsSync(file(SITE, page)), page);
    const json = readFileSync(file(SITE, bundle));
    assert.equal(bundle, `/labs/${id}/bundle-${sha(json).slice(0, 12)}.json`);
    assert.equal(JSON.parse(json.toString()).id, id);
  }
  assert.deepEqual(Object.keys(manifest(FIXTURE_SITE).labs).sort(), ["browser", "hello"]);
});

test("the disk is named by its sha256 and matches disk.json", () => {
  const m = manifest(SITE);
  const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8")) as { sha256: string; size: number };
  assert.equal(m.disk.sha256, meta.sha256);
  assert.equal(m.disk.url, `/disk/seed-${meta.sha256.slice(0, 16)}.erofs`);
  assert.equal(statSync(file(SITE, m.disk.url)).size, meta.size);
});

test("the client and the stylesheet are named by their content", () => {
  const m = manifest(SITE);
  for (const url of [m.app, m.style]) {
    assert.match(url, new RegExp(`-${sha(readFileSync(file(SITE, url))).slice(0, 12)}\\.(js|css)$`), url);
  }
});

test("the SDK is the browser half only, with its licences", () => {
  const dir = file(SITE, manifest(SITE).sdk.dir);
  for (const f of ["web.mjs", "unkernel.wasm", "LICENSE", "LICENSE-MIT", "THIRD-PARTY.md"]) assert.ok(existsSync(join(dir, f)), f);
  for (const f of ["_chunks/node.mjs", "_chunks/cli-imports.mjs", "node.mjs", "cli.mjs"]) assert.ok(!existsSync(join(dir, f)), f);
});

test("every relative import in the SDK and the terminal resolves within the site", () => {
  const m = manifest(SITE);
  for (const dir of [m.sdk.dir, m.wterm.dir]) {
    for (const f of filesUnder(file(SITE, dir)).filter((f) => /\.m?js$/.test(f))) {
      const src = readFileSync(f, "utf8");
      // Static and dynamic imports, and assets found with new URL("./x", import.meta.url).
      const refs = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']|new URL\(\s*["'](\.{1,2}\/[^"']+)["']\s*,\s*import\.meta\.url/g;
      for (const m of src.matchAll(refs)) {
        const spec = m[1] ?? m[2];
        assert.ok(existsSync(join(dirname(f), spec)), `${f} refers to ${spec}`);
      }
    }
  }
});

test("each lab page's own code is within its budget", async () => {
  const m = manifest(SITE);
  const gz = (url: string) => gzipSync(readFileSync(file(SITE, url)), { level: 9 }).length;
  for (const lab of await loadLabs()) {
    const id = lab.manifest.id;
    const bytes = gz(m.labs[id].page) + gz(m.style) + gz(m.app);
    record("page-code", id, { bytes, budget: BUDGET.pageCodeBytes[lab.manifest.category] });
    assert.ok(bytes <= BUDGET.pageCodeBytes[lab.manifest.category], `${id}: ${bytes} B`);
  }
});
