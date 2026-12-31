import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { BUDGET } from "../../src/budgets.ts";
import { LABS_DIR, loadLabs } from "../../src/lab/load.ts";
import { record } from "../../src/measure.ts";
import { ROOT, diskPath } from "../../src/paths.ts";
import type { SiteManifest } from "../../site/build.ts";
import { FONTS } from "../../site/render.ts";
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
  assert.deepEqual(Object.keys(manifest(FIXTURE_SITE).labs).sort(), ["browser", "guided", "hello"]);
});

test("every lab's film and poster are named by their content beside its bundle, and its page shows them; the fixtures have none", async () => {
  const m = manifest(SITE);
  for (const lab of await loadLabs()) {
    const id = lab.manifest.id;
    const film = m.labs[id].film;
    assert.ok(film, `${id} has a film`);
    const video = readFileSync(file(SITE, film));
    assert.equal(film, `/labs/${id}/film-${sha(video).slice(0, 12)}.mp4`);
    assert.ok(video.equals(readFileSync(join(ROOT, "videos", `${id}.mp4`))), `${id}: the film is videos/${id}.mp4`);
    const html = readFileSync(file(SITE, m.labs[id].page), "utf8");
    const poster = /<video controls preload="none" playsinline width="1280" height="720" poster="([^"]+)" src="([^"]+)">/.exec(html);
    assert.ok(poster, `${id}: the page shows the film`);
    assert.equal(poster[2], film);
    assert.equal(poster[1], `/labs/${id}/film-${sha(readFileSync(file(SITE, poster[1]))).slice(0, 12)}.webp`);
  }
  for (const page of Object.values(manifest(FIXTURE_SITE).labs)) {
    assert.equal(page.film, undefined);
    assert.doesNotMatch(readFileSync(file(FIXTURE_SITE, page.page), "utf8"), /<video/);
  }
});

test("every lab has a Chinese page under /zh/, with its Chinese film and the Chinese client; a fixture without a translation shows its English text there", async () => {
  const m = manifest(SITE);
  for (const lab of await loadLabs()) {
    const id = lab.manifest.id;
    const zh = m.labs[id].zh;
    assert.equal(zh.page, `/zh/labs/${id}/index.html`);
    const html = readFileSync(file(SITE, zh.page), "utf8");
    assert.match(html, /^<!doctype html>\n<html lang="zh-CN" data-area="(crypto|software|network|web)">/, id);
    assert.ok(html.includes(`<script type="module" src="${m.zh.app}"></script>`), `${id} loads the Chinese client`);
    assert.ok(zh.film, `${id} has a Chinese film`);
    assert.ok(readFileSync(file(SITE, zh.film)).equals(readFileSync(join(ROOT, "videos", "zh", `${id}.mp4`))), `${id}: the film is videos/zh/${id}.mp4`);
    assert.ok(html.includes(`src="${zh.film}"`), `${id}: the page shows it`);
    const config = JSON.parse(/<script type="application\/json" id="webseed-config">(.*?)<\/script>/s.exec(html)![1]) as { checkText?: string; bundle: string };
    assert.equal(config.bundle, m.labs[id].bundle, `${id}: one bundle for both languages`);
    if (config.checkText) assert.ok(Array.isArray(JSON.parse(readFileSync(file(SITE, config.checkText), "utf8"))), id);
  }
  for (const page of ["/zh/index.html", "/zh/licenses.html"]) assert.match(readFileSync(file(SITE, page), "utf8"), /<html lang="zh-CN">/, page);
  const fixture = manifest(FIXTURE_SITE);
  assert.match(readFileSync(file(FIXTURE_SITE, fixture.labs.hello.zh.page), "utf8"), /<html lang="zh-CN" data-area="[a-z]+">/);
});

test("the disk is in 4 MiB pieces, named by its sha256, that make up the disk in disk.json (the service worker serves its URL)", () => {
  const m = manifest(SITE);
  const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8")) as { sha256: string; size: number };
  const id = `seed-${meta.sha256.slice(0, 16)}`;
  assert.equal(m.disk.sha256, meta.sha256);
  assert.equal(m.disk.url, `/disk/${id}.erofs`);
  assert.deepEqual(readdirSync(join(SITE, "disk")), [id], "no whole file, and no other disk");
  const dir = join(SITE, "disk", id);
  const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) as { size: number; piece: number };
  assert.deepEqual(index, { size: meta.size, piece: 4 * 1024 * 1024 });
  const count = Math.ceil(meta.size / index.piece);
  const names = readdirSync(dir).filter((n) => n !== "index.json");
  assert.deepEqual(names.sort((a, b) => Number(a) - Number(b)), Array.from({ length: count }, (_, i) => String(i)));
  const whole = createHash("sha256");
  for (let i = 0; i < count; i++) {
    const piece = readFileSync(join(dir, String(i)));
    assert.equal(piece.length, Math.min(index.piece, meta.size - i * index.piece), `piece ${i}`);
    whole.update(piece);
  }
  assert.equal(whole.digest("hex"), meta.sha256);
});

test("both sites ship the logo and the icon from site/", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    for (const name of ["logo.svg", "favicon.svg"]) {
      assert.deepEqual(readFileSync(join(dir, name)), readFileSync(join(ROOT, "site", name)), `${dir}/${name}`);
    }
  }
});

test("the home and licences pages alone carry their own rules (site/pages.css, site/front.css), minified, after the stylesheet", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    const m = manifest(dir);
    const home = readFileSync(join(dir, "index.html"), "utf8");
    assert.match(home, /<link rel="stylesheet" href="[^"]+">\n<style>[^<]*\.site-bar>nav\{[^<]*\.front\{--gutter:[^<]*\.sketch\{[^<]*<\/style>\n<script type="module" src="\/glass-[0-9a-f]{12}\.js"><\/script>\n<\/head>/);
    const licences = readFileSync(join(dir, "licenses.html"), "utf8");
    assert.match(licences, /<link rel="stylesheet" href="[^"]+">\n<style>[^<]*\.prose\{[^<]*<\/style>\n<script type="module" src="\/glass-[0-9a-f]{12}\.js"><\/script>\n<\/head>/);
    assert.doesNotMatch(licences, /\.sketch\{/);
    assert.doesNotMatch(readFileSync(file(dir, m.style), "utf8"), /\.sketch|\.hero|\.prose|\.site-bar nav|\/\*/);
    for (const { page } of Object.values(m.labs)) assert.doesNotMatch(readFileSync(file(dir, page), "utf8"), /\.sketch/);
    // Nor does the lab pages' code carry the home page's line on the browser (messages.ts, SUPPORT).
    for (const url of [m.app, ...m.appChunks]) assert.ok(!readFileSync(file(dir, url), "utf8").includes("This browser has the WebAssembly features"), url);
  }
});

test("both sites ship every ornament the stylesheets name, from site/ornaments", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    const css = readFileSync(file(dir, manifest(dir).style), "utf8") + readFileSync(join(dir, "index.html"), "utf8") + readFileSync(join(dir, "licenses.html"), "utf8");
    const urls = new Set([...css.matchAll(/url\("?(\/ornaments\/[^")]+)"?\)/g)].map((m) => m[1]!));
    assert.ok(urls.size >= 5, [...urls].join(" "));
    for (const url of urls) assert.deepEqual(readFileSync(file(dir, url)), readFileSync(join(ROOT, "site", url)), url);
  }
});

test("every page loads Liquid Glass's refraction, and the site serves the licence of the code it adapts", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    const m = manifest(dir);
    const tag = `<script type="module" src="${m.glass}"></script>`;
    const pages = ["index.html", "licenses.html", "zh/index.html", "zh/licenses.html", ...Object.values(m.labs).flatMap((l) => [l.page, l.zh.page])];
    for (const page of pages) assert.ok(readFileSync(file(dir, page.startsWith("/") ? page : `/${page}`), "utf8").includes(tag), `${dir} ${page}`);
    assert.deepEqual(readFileSync(join(dir, "licenses", "liquid-glass-skill.txt")), readFileSync(join(ROOT, "site", "licenses", "liquid-glass-skill.txt")));
  }
});

test("both sites ship every font the stylesheet names, and each font's licence, from site/fonts", () => {
  for (const dir of [SITE, FIXTURE_SITE]) {
    const css = readFileSync(file(dir, manifest(dir).style), "utf8");
    const urls = [...css.matchAll(/url\("?(\/fonts\/[^")]+)"?\)/g)].map((m) => m[1]!);
    assert.ok(urls.length > 0);
    for (const url of urls) assert.deepEqual(readFileSync(file(dir, url)), readFileSync(join(ROOT, "site", url)), url);
    // The licences page links each font's licence; every font folder has one.
    for (const f of FONTS) assert.match(readFileSync(join(dir, "fonts", f.dir, "OFL.txt"), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.deepEqual(readdirSync(join(dir, "fonts")).sort(), FONTS.map((f) => f.dir).sort());
  }
});

test("the client, the stylesheet and wland's wasm are named by their content, and the client's chunks by esbuild's hash", () => {
  const m = manifest(SITE);
  for (const url of [m.app, m.style, m.wlandWasm, m.glass]) {
    assert.match(url, new RegExp(`-${sha(readFileSync(file(SITE, url))).slice(0, 12)}\\.(js|css|wasm)$`), url);
  }
  assert.ok(m.browserChunks.length > 0, "the Browser tab is a chunk of its own");
  for (const url of [...m.appChunks, ...m.browserChunks]) assert.match(url, /^\/chunk-[\w-]+-[A-Z0-9]{8}\.js$/, url);
  assert.ok(m.browserChunks.some((u) => u.startsWith("/chunk-browser-")), "browser.ts names its chunk");
  // wland's JavaScript (seen by error strings of its client and engine, which minification keeps)
  // is in the Browser tab's chunks, and not in the code every lab page loads.
  const WLAND = ["createWland: options.container is required", "createEngine: options.link is required"];
  const text = (urls: string[]) => urls.map((u) => readFileSync(file(SITE, u), "utf8")).join("\n");
  for (const s of WLAND) {
    assert.ok(text(m.browserChunks).includes(s), `the Browser tab's chunks have "${s}"`);
    assert.ok(!text([m.app, ...m.appChunks]).includes(s), `the always-loaded code has "${s}"`);
  }
  assert.ok(existsSync(file(SITE, `${m.wland.dir}LICENSE`)), "wland's licence");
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

test("each lab page's own code is within its budget, a web lab's with the Browser tab's code and wland's wasm, in each language", async () => {
  const sites = [
    { dir: SITE, labs: LABS_DIR, key: (id: string) => id },
    { dir: FIXTURE_SITE, labs: join(ROOT, "test", "fixtures", "labs"), key: (id: string) => `fixture:${id}` },
  ];
  for (const site of sites) {
    const m = manifest(site.dir);
    const gz = (url: string) => gzipSync(readFileSync(file(site.dir, url)), { level: 9 }).length;
    const sum = (urls: string[]) => urls.reduce((n, u) => n + gz(u), 0);
    const always = gz(m.style) + gz(m.glass) + gz(m.app) + sum(m.appChunks);
    const browser = sum(m.browserChunks) + gz(m.wlandWasm);
    const zhAlways = gz(m.style) + gz(m.glass) + gz(m.zh.app) + sum(m.zh.appChunks);
    const zhBrowser = sum(m.zh.browserChunks) + gz(m.wlandWasm);
    for (const lab of await loadLabs(site.labs)) {
      const { id, category, vm } = lab.manifest;
      const parts = { page: gz(m.labs[id].page), always, browser: vm.browser ? browser : 0 };
      const bytes = parts.page + parts.always + parts.browser;
      record("page-code", site.key(id), { bytes, ...parts, budget: BUDGET.pageCodeBytes[category] });
      assert.ok(bytes <= BUDGET.pageCodeBytes[category], `${id}: ${bytes} B`);
      // Its Chinese page, with the Chinese pages' client.
      const zh = { page: gz(m.labs[id].zh.page), always: zhAlways, browser: vm.browser ? zhBrowser : 0 };
      const zhBytes = zh.page + zh.always + zh.browser;
      const zhBudget = BUDGET.pageCodeBytes[category] + BUDGET.translationExtraBytes;
      record("page-code", `${site.key(id)}:zh`, { bytes: zhBytes, ...zh, budget: zhBudget });
      assert.ok(zhBytes <= zhBudget, `${id} in Chinese: ${zhBytes} B`);
    }
  }
});
