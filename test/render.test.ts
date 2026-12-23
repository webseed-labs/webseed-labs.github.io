import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab, loadLabs } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { CONFIG_ID, scriptJson } from "../site/client/config.ts";
import { esc, labConfig, markdown, renderHome, renderLabPage, renderLicenses, type PageAssets } from "../site/render.ts";

const assets: PageAssets = {
  styles: ["/style-abc.css", "/vendor/wterm-0.6.1/wterm.css"],
  app: "/app-XYZ.js",
  importMap: { "unkernel/web": "/sdk/0.3.0/web.mjs", "@wterm/dom": "/vendor/wterm-0.6.1/wterm.js" },
  preload: ["/sdk/0.3.0/web.mjs", "/sdk/0.3.0/_chunks/core.mjs", "/vendor/wterm-0.6.1/wterm.js"],
};
const urls = {
  bundle: "/labs/hello/bundle-123.json",
  disk: { url: "/disk/seed-0123456789abcdef.erofs", sha256: "0123456789abcdef".repeat(4) },
  termWasm: "/vendor/wterm-0.6.1/wterm.wasm",
  build: "b1",
  wlandWasm: "/wland-0123456789ab.wasm",
};

test("esc escapes the five HTML characters", () => {
  assert.equal(esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("markdown shows raw HTML as text", () => {
  const html = markdown("Hi <img src=x onerror=alert(1)> there\n\n<script>alert(1)</script>\n");
  assert.doesNotMatch(html, /<img|<script/);
  assert.match(html, /&lt;img/);
});

test("markdown renders a fenced code block inside a list item, and autolinks", () => {
  const html = markdown("1. Run this:\n\n   ```\n   ls -l\n   ```\n\nSee https://example.org/x.\n");
  assert.match(html, /<li>[\s\S]*<pre><code>ls -l\n<\/code><\/pre>[\s\S]*<\/li>/);
  assert.match(html, /<a href="https:\/\/example.org\/x">/);
});

test("markdown refuses images from other sites and script links", () => {
  assert.throws(() => markdown("![x](https://example.org/x.png)"), /from this site/);
  assert.throws(() => markdown("![x](//example.org/x.png)"), /from this site/);
  assert.throws(() => markdown("[x](javascript:alert(1))"), /may not use javascript:/);
  assert.throws(() => markdown("[x](data:text/html,hi)"), /may not use data:/);
  const html = markdown("![x](figs/a.png) [y](https://example.org/) [z](mailto:a@example.org)");
  assert.match(html, /<img src="figs\/a.png"/);
  assert.match(html, /<a href="mailto:a@example.org">/);
});

test("markdown refuses a scheme spelled with character references", () => {
  assert.throws(() => markdown("![x](h&#116;tps://evil.example/x.png)"), /from this site/);
  assert.throws(() => markdown("![x](h&#x74;tps://evil.example/x.png)"), /from this site/);
  assert.throws(() => markdown("![x](https&colon;//evil.example/x.png)"), /from this site/);
  assert.throws(() => markdown("![x](&sol;/evil.example/x.png)"), /from this site/);
  assert.throws(() => markdown("[x](jav&#97;script:alert(1))"), /character references/);
  assert.throws(() => markdown("[x](jav&Tab;ascript:alert(1))"), /character references/);
  assert.throws(() => markdown("[x](javascript&colon;alert(1))"), /character references/);
  assert.match(markdown("[x](https://example.org/?a=1&b=2)"), /href="https:\/\/example.org\/\?a=1&amp;b=2"/);
});

test("a Markdown error names the lab and file, without marked's request to report it", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  const bad = { ...lab, files: lab.files.map((f) => (f.path === "intro.md" ? { ...f, data: new TextEncoder().encode("![x](https://example.org/a.png)") } : f)) };
  assert.throws(
    () => renderLabPage(bad, labConfig(bad, urls), assets),
    (e: unknown) => e instanceof Error && /^hello\/intro\.md: Markdown images must come from this site/.test(e.message) && !/report this/i.test(e.message),
  );
});

test("scriptJson cannot end its script element", () => {
  const s = scriptJson({ title: "</script><script>alert(1)</script>" });
  assert.doesNotMatch(s, /<\/script/i);
  assert.equal(JSON.parse(s).title, "</script><script>alert(1)</script>");
});

test("a lab page has the instructions, one Check per checked task, and its configuration", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  const config = labConfig(lab, urls);
  assert.deepEqual(config.checks, ["01"]);
  const html = renderLabPage(lab, config, assets);
  assert.match(html, /<h2 id="task-01-title">Task 1: Say hello<\/h2>/);
  assert.match(html, /<h2 id="task-02-title">Task 2: Look around<\/h2>/);
  assert.equal(html.match(/data-check="/g)?.length, 1);
  assert.match(html, /data-check="01"/);
  // Until the page's code runs, the top bar and the workspace say it is loading, with a moving bar;
  // without JavaScript, both are hidden and the page says what the machine needs.
  assert.match(html, /<p class="state" id="state" role="status">Loading the page<\/p>/);
  assert.match(html, /<div class="boot" id="boot"><p id="boot-text">Loading the page<\/p><progress id="boot-bar" aria-labelledby="boot-text"><\/progress><\/div>/);
  assert.match(html, /<noscript><style>#state, #boot \{ display: none; \}<\/style><\/noscript>/);
  assert.match(html, /<noscript><p class="state">Needs JavaScript<\/p><\/noscript>/);
  assert.match(html, /<button type="button" id="export" disabled>/);
  assert.match(html, /<button type="button" id="reset" disabled>/);
  assert.match(html, /<div class="banner" id="banner" role="alert" hidden><\/div>/);
  assert.match(html, /<noscript><p class="needs" id="needs">/);
  const json = html.match(new RegExp(`<script type="application/json" id="${CONFIG_ID}">(.*?)</script>`))?.[1];
  assert.ok(json, "the configuration is in the page");
  assert.deepEqual(JSON.parse(json), config);
  assert.match(html, /<script type="importmap">\{"imports":\{"unkernel\/web":"\/sdk\/0.3.0\/web.mjs"/);
  assert.match(html, /<script type="module" src="\/app-XYZ.js"><\/script>/);
  for (const href of assets.preload) assert.match(html, new RegExp(`<link rel="modulepreload" href="${href.replace(/[.\/]/g, "\\$&")}">`));
  assert.match(html, /<link rel="stylesheet" href="\/style-abc.css">/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<a class="home" href="\/"><img src="\/favicon.svg" alt="" width="24" height="24">WebSeed<\/a>/);
  // Credit to SEED and the original lab on every lab page (spec 16).
  assert.match(html, /Wenliang Du/);
  assert.match(html, new RegExp(`<a href="${lab.manifest.seed.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}">`));
  assert.match(html, /adapted this lab/, "the fixture's status is adapted");
  // Not a web lab: no Browser tab, and no wland.
  assert.equal(config.wlandWasm, undefined);
  assert.doesNotMatch(html, /tab-browser|pane-browser|wland/);
});

test("a web lab's page has a Browser tab and pane, and its configuration names wland's wasm", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/browser"));
  const config = labConfig(lab, urls);
  assert.equal(config.wlandWasm, "/wland-0123456789ab.wasm");
  const html = renderLabPage(lab, config, assets);
  // Hidden until the page has opened the terminals (site/client/terminals.ts).
  assert.match(
    html,
    /<span class="tab" role="presentation" hidden><button type="button" role="tab" id="tab-browser" aria-controls="pane-browser" aria-selected="false" tabindex="-1">Browser<\/button><\/span>/,
  );
  assert.match(html, /<div class="pane browser" id="pane-browser" role="tabpanel" aria-labelledby="tab-browser" hidden>/);
  const json = html.match(new RegExp(`<script type="application/json" id="${CONFIG_ID}">(.*?)</script>`))?.[1];
  assert.deepEqual(JSON.parse(json ?? "{}"), config);
});

test("every real lab renders, with every task's text", async () => {
  for (const lab of await loadLabs(LABS_DIR)) {
    const html = renderLabPage(lab, labConfig(lab, { ...urls, bundle: `/labs/${lab.manifest.id}/bundle-1.json` }), assets);
    for (const t of lab.manifest.tasks) assert.match(html, new RegExp(`id="task-${t.id}-title"`), `${lab.manifest.id} task ${t.id}`);
  }
});

test("the home page lists the labs by category with their status and download size", async () => {
  const labs = await loadLabs(LABS_DIR);
  const html = renderHome(labs, ["/style-abc.css"], { "tcp-attacks": { bytes: 25_300_000, date: "2026-12-19" } });
  for (const lab of labs) assert.match(html, new RegExp(`<a href="/labs/${lab.manifest.id}/">`));
  assert.match(html, /<h3 id="cat-crypto">Cryptography<\/h3>/);
  assert.match(html, /<h3 id="cat-network">Network security<\/h3>/);
  assert.match(html, /<h3 id="cat-web">Web security<\/h3>/);
  assert.match(html, /A first visit downloads about 26 MB \(measured 2026-12-19\)/);
  assert.match(html, /Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later/);
  assert.match(html, /<a href="\/licenses.html">/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<h1><img class="mark" src="\/logo.svg" alt="" width="96" height="96">WebSeed<\/h1>/);
});

test("the licences page links the SDK's, the terminal's and wland's licence files", () => {
  const html = renderLicenses(["/style-abc.css"], {
    sdk: { version: "0.3.0", dir: "/sdk/0.3.0/" },
    wterm: { version: "0.6.1", dir: "/vendor/wterm-0.6.1/" },
    wland: { version: "0.1.0-261208-e72f4c9", dir: "/vendor/wland-0.1.0-261208-e72f4c9/" },
  });
  const files = ["/sdk/0.3.0/LICENSE", "/sdk/0.3.0/LICENSE-MIT", "/sdk/0.3.0/THIRD-PARTY.md", "/vendor/wterm-0.6.1/LICENSE", "/vendor/wland-0.1.0-261208-e72f4c9/LICENSE"];
  for (const href of files) assert.match(html, new RegExp(`href="${href}"`));
  assert.match(html, /CC BY-NC-SA 4.0/);
  // wland.wasm is MPL-2.0, so the page says where its source is; wland's JavaScript is MIT.
  assert.match(html, /wland<\/a> 0\.1\.0-261208-e72f4c9/);
  assert.match(html, /href="https:\/\/github\.com\/pithings\/wland"/);
  assert.match(html, /<code>wland\.wasm<\/code>[^<]*Mozilla Public License 2\.0/);
  assert.match(html, /JavaScript[^<]*MIT/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
});
