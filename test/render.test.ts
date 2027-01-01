import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LABS_DIR, loadLab, loadLabs } from "../src/lab/load.ts";
import { ROOT } from "../src/paths.ts";
import { CONFIG_ID, scriptJson } from "../site/client/config.ts";
import { SPLIT_HEAD } from "../site/client/split.ts";
import { labMarkdown } from "../site/markdown.ts";
import { esc, FONTS, HTML_LANG, inlineMark, labConfig, labFacts, labSketch, nextLabs, renderHome, renderLabPage, renderLicenses, type PageAssets } from "../site/render.ts";
import { SUPPORT_CHECK } from "../site/client/support.ts";
import { STYLE_HEAD, STYLES } from "../site/client/styles.ts";
import { LANG_HEAD } from "../site/client/langs.ts";
import { localize, type Lang } from "../src/lab/locale.ts";
import { pageWordsFor } from "../site/pages-words.ts";

const assets: PageAssets = {
  styles: ["/style-abc.css", "/vendor/wterm-0.6.1/wterm.css"],
  glass: "/glass-GGG.js",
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

/** A lab Markdown file in an unguided lab with no figures. */
const markdown = (src: string) => labMarkdown(src, { labId: "lab", guided: false, figures: new Map(), used: new Set() }, { file: "lab/x.md" }).html;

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
  assert.match(html, /<h2 id="task-01-title" tabindex="-1">Task 1: Say hello<\/h2>/);
  assert.match(html, /<h2 id="task-02-title" tabindex="-1">Task 2: Look around<\/h2>/);
  // An unguided lab: an Introduction step, then the tasks; "Differs from SEED" notes stay open.
  assert.deepEqual([...html.matchAll(/<section class="step[^"]*" id="([^"]+)"/g)].map((m) => m[1]), ["introduction", "task-01", "task-02"]);
  assert.match(html, /<h2 id="introduction-title" tabindex="-1">Introduction<\/h2>/);
  assert.match(html, /<li><a href="#introduction">Introduction<\/a><\/li>/);
  assert.equal(html.match(/data-check="/g)?.length, 1);
  assert.match(html, /data-check="01"/);
  // Until the page's code runs, the top bar and the workspace say it is loading, with a moving bar;
  // without JavaScript, both are hidden and the page says what the machine needs.
  assert.match(html, /<p class="state" id="state" role="status">Loading the page<\/p>/);
  assert.match(html, /<div class="boot" id="boot"><p id="boot-text">Loading the page<\/p><progress id="boot-bar" aria-labelledby="boot-text"><\/progress><p class="boot-note">You can read the instructions while the lab machine starts\.<\/p><\/div>/);
  assert.match(html, /<noscript><style>#state, #boot, #export, #reset, \.skip \{ display: none; \}<\/style><\/noscript>/);
  // A skip link leads the page, to the workspace, which takes focus; the tab row says how to leave a terminal.
  assert.match(html, /<body[^>]*>\n?<a class="skip" href="#panes">Go to the terminal<\/a>/);
  assert.match(html, /<div class="panes" id="panes" tabindex="-1">/);
  assert.match(html, /<p class="keys terminal" aria-hidden="true">Esc, then Tab: leave the terminal<\/p>/);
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
  // Liquid Glass's refraction, last: after the import map, which must come before any module script.
  assert.match(html, /<script type="module" src="\/glass-GGG.js"><\/script>\n<\/head>/);
  assert.ok(html.indexOf('<script type="importmap">') < html.indexOf("/glass-GGG.js"));
  for (const href of assets.preload) assert.match(html, new RegExp(`<link rel="modulepreload" href="${href.replace(/[.\/]/g, "\\$&")}">`));
  assert.match(html, /<link rel="stylesheet" href="\/style-abc.css">/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<a class="home" href="\/"><img src="\/favicon.svg" alt="" width="24" height="24"><span class="brand">WebSeed<\/span><\/a>/);
  // The divider between the instructions and the workspace: a plain line until the page's code makes it move,
  // at the place last left, which the head applies before the page is drawn.
  assert.match(html, /<\/article>\n<div class="divider" id="divider"><\/div>\n<section class="workspace"/);
  assert.ok(html.indexOf(`<script>${SPLIT_HEAD}</script>`) < html.indexOf("<body"), "the stored split applies in the head");
  // Credit to SEED and the original lab on every lab page (spec 16).
  assert.match(html, /Wenliang Du/);
  assert.match(html, new RegExp(`<a href="${lab.manifest.seed.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}">`));
  assert.match(html, /adapted this lab/, "the fixture's status is adapted");
  // No help files: no help rows, and no help in the configuration.
  assert.doesNotMatch(html, /class="help"/);
  assert.equal(config.help, undefined);
  // Not a web lab: no Browser tab, and no wland.
  assert.equal(config.wlandWasm, undefined);
  assert.doesNotMatch(html, /tab-browser|pane-browser|wland/);
});

test("a guided lab's instructions are steps: Concepts, Lab environment, then each task", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const html = renderLabPage(lab, labConfig(lab, urls), assets);
  const article = html.slice(html.indexOf('<article class="instructions"'), html.indexOf("</article>"));
  assert.deepEqual([...article.matchAll(/<section class="step[^"]*" id="([^"]+)"/g)].map((m) => m[1]), ["concepts", "environment", "task-01", "task-02"]);
  // The step bar: words for the first two steps, numbers for tasks, with the full title for screen readers and as a tooltip.
  assert.match(article, /^<article class="instructions" id="instructions" aria-label="Instructions">\n<nav class="steps" aria-label="Lab steps"><ol>\n<li><a href="#concepts">Concepts<\/a><\/li>\n<li><a href="#environment">Environment<\/a><\/li>\n<li><a class="task" href="#task-01" data-task="01" title="Task 1: Find the file"><span aria-hidden="true">1<\/span><span class="sr">Task 1: Find the file<\/span><span class="sr" data-state><\/span><\/a><\/li>/);
  assert.match(article, /<section class="step" id="concepts" aria-labelledby="concepts-title">\n<h2 id="concepts-title" tabindex="-1">Concepts<\/h2>/);
  assert.match(article, /<h2 id="environment-title" tabindex="-1">Lab environment<\/h2>/);
  assert.match(article, /<section class="step task" id="task-01" aria-labelledby="task-01-title">\n<h2 id="task-01-title" tabindex="-1">Task 1: Find the file<\/h2>\n<div class="goal"><p class="goal-label">Goal<\/p>\n<p>Find the file the lab left for you\.<\/p><\/div>/);
  // The Concepts step: the figure inlined, the self-check, a Note.
  assert.match(article, /<figure class="fig"><svg role="img" aria-label="A box sends an arrow to a server" xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 480 120">/);
  assert.match(article, /<marker id="guided_demo_arrow"/);
  assert.match(article, /<figcaption>The demo figure<\/figcaption>/);
  assert.equal(article.match(/<details class="selfcheck">/g)?.length, 2);
  assert.match(article, /<div class="callout note"><p class="callout-label">Note<\/p>/);
  // Differs from SEED folds in a guided lab; Questions is a panel; the Check note is in the Check box, above the button.
  assert.match(article, /<details class="differs"><summary>Differs from SEED<\/summary>/);
  assert.match(article, /<div class="callout questions"><p class="callout-label">Questions<\/p>/);
  assert.match(article, /<div class="check" data-check="01">\n<div class="check-note"><p>Check passes when <code>~\/lab\/found<\/code> exists\.<\/p>\n<\/div>\n<button type="button" disabled>Check task 1<\/button>\n<div class="result" aria-live="polite"><\/div>\n<\/div>/);
  // Hints and answers: a row in each task, after its text and before its Check box (or, without a Check, its Mark done box), hidden until the page's code shows it.
  // data-hints is the task's number of hints, for what the row says a past visit opened.
  const helpRow = (id: string, hints: number) => `<div class="help" data-help="${id}" data-hints="${hints}" hidden><div class="help-body"></div><p class="help-status" role="status"></p><button type="button" class="help-next">Stuck? Show a hint</button></div>\n`;
  assert.ok(article.includes(`${helpRow("01", 2)}<div class="check" data-check="01">`), "task 1's help row comes before its Check box");
  // A task without a Check marks itself done (the page's code shows the box and keeps the mark); the last step's finish follows.
  assert.ok(
    article.includes(`${helpRow("02", 1)}<div class="check mark" data-done="02" hidden>\n<p class="check-note">This task has no Check. Mark it done once you are happy with your work, and the step bar ticks it.</p>\n<button type="button" aria-pressed="false">Mark task 2 done</button>\n</div>\n<div class="finish">`),
    "task 2's help row, then its Mark done box, then the finish",
  );
  assert.equal(article.match(/data-done=/g)?.length, 1, "only a task without a Check");
  assert.equal(article.match(/class="help"/g)?.length, 2);
  // Pagers: no Back on the first step, no Next on the last.
  assert.match(article, /<div class="pager"><a class="next" href="#environment"><small>Next<\/small><span>Lab environment<\/span><\/a><\/div>\n<\/section>/);
  assert.match(article, /<div class="pager"><a class="back" href="#concepts"><small>Back<\/small><span>Concepts<\/span><\/a><a class="next" href="#task-01"><small>Next<\/small><span>Task 1: Find the file<\/span><\/a><\/div>/);
  assert.match(article, /<div class="pager"><a class="back" href="#task-01"><small>Back<\/small><span>Task 1: Find the file<\/span><\/a><\/div>\n<\/section>\n<footer class="credit">/);
  // A step with three ### sections or more opens with an outline of them; each section's heading has an id in its step.
  assert.match(article, /<h2 id="concepts-title" tabindex="-1">Concepts<\/h2>\n<nav class="outline" aria-label="In this step"><p>In this step<\/p><ol><li><a href="#concepts-what-a-fixture-is">What a fixture is<\/a><\/li><li><a href="#concepts-key-terms">Key terms<\/a><\/li><li><a href="#concepts-check-yourself">Check yourself<\/a><\/li><\/ol><\/nav>/);
  assert.match(article, /<h3 id="concepts-key-terms" tabindex="-1">Key terms<\/h3>\n<dl class="terms">\n<div><dt><strong>Fixture<\/strong><\/dt><dd>a fixed input for a test\.<\/dd><\/div>/);
  assert.doesNotMatch(article.slice(article.indexOf('id="environment"')), /class="outline"/, "fewer than three sections: no outline");
  // The environment's sections are fact cards, the last how to use the terminals, then the tasks, each linked, saying which has a Check; Differs from SEED comes last.
  assert.match(article, /<h2 id="environment-title" tabindex="-1">Lab environment<\/h2>\n<div class="facts">\n<section class="fact" aria-labelledby="environment-files">\n<h3 id="environment-files" tabindex="-1">Files<\/h3>\n<p>Your files are in <code>~\/lab<\/code>\.<\/p>\n<\/section>\n<section class="fact" aria-labelledby="environment-using-the-terminals">\n<h3 id="environment-using-the-terminals" tabindex="-1">Using the terminals<\/h3>\n<ul>\n<li>To write or change a file, run <code>nano FILE<\/code>\.[\s\S]*?<\/ul>\n<\/section>\n<\/div>\n<div class="tasklist">/);
  // Each task's link carries its id, so the page's code marks it as in the step bar.
  const tasks = `<ol>\n<li><a href="#task-01" data-task="01"><span class="num" aria-hidden="true">1</span><span class="name">Task 1: Find the file</span><span class="has-check">Check</span><span class="sr" data-state></span></a></li>\n<li><a href="#task-02" data-task="02"><span class="num" aria-hidden="true">2</span><span class="name">Task 2: Read it</span><span class="sr" data-state></span></a></li>\n</ol>\n</div>\n`;
  assert.ok(article.includes(`<h3 id="environment-task-list" tabindex="-1">The tasks</h3>\n${tasks}<details class="differs">`));
  // The last step ends the lab: the tasks' progress (the list above, which the page's code copies there, so the page carries it once),
  // what Export keeps with an Export button the page's code shows, and the lab list (no next lab given here).
  assert.ok(
    article.includes(`<div class="finish">\n<div class="tasklist" data-progress hidden>\n<h3 id="finish-progress" tabindex="-1">Your progress</h3>\n</div>\n<div class="keep">\n<p>Export saves a copy of your work`),
  );
  assert.equal(article.split(`<li><a href="#task-02" data-task="02">`).length, 2, "the task list once");
  assert.match(article, /<button type="button" data-export hidden>Export<\/button>\n<\/div>\n<p class="next"><a href="\/#labs">All labs<\/a><\/p>\n<\/div>\n<div class="pager"><a class="back" href="#task-01">/);
  assert.equal(article.match(/class="finish"/g)?.length, 1);
  // The credit is outside the steps, so every step shows it.
  assert.match(article, /<footer class="credit">\n<p>Adapted from SEED Labs' <a href="https:\/\/seedsecuritylabs.org\/Labs_20.04\/Crypto\/Crypto_Encryption\/">Guided \(test fixture\)<\/a>, by Wenliang Du, under CC BY-NC-SA 4.0\.<\/p>\n<\/footer>\n$/);
});

test("a lab's film opens its first step, before the outline: its poster, nothing fetched until played, and its length", async () => {
  const film = { video: "/labs/guided/film-0a1b.mp4", poster: "/labs/guided/film-2c3d.webp", seconds: 93.7 };
  const guided = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const html = renderLabPage(guided, labConfig(guided, urls), assets, undefined, undefined, film);
  assert.match(
    html,
    /<h2 id="concepts-title" tabindex="-1">Concepts<\/h2>\n<figure class="fig film"><video controls preload="none" playsinline width="1280" height="720" poster="\/labs\/guided\/film-2c3d\.webp" src="\/labs\/guided\/film-0a1b\.mp4"><\/video><figcaption>A 1 min 34 s film of this lab&#39;s ideas, with sound and captions\. Watch it first, then read on\.<\/figcaption><\/figure>\n/,
  );
  assert.equal(html.match(/<video /g)?.length, 1);
  // An unguided lab's introduction opens with it instead; a lab without a film has none.
  const hello = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  assert.match(renderLabPage(hello, labConfig(hello, urls), assets, undefined, undefined, { ...film, seconds: 60 }), /<h2 id="introduction-title" tabindex="-1">Introduction<\/h2>\n<figure class="fig film"><video [^>]+><\/video><figcaption>A 1 min film /);
  assert.doesNotMatch(renderLabPage(guided, labConfig(guided, urls), assets), /<video/);
});

test("a lab's configuration names its help file, when it has one", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  assert.equal(labConfig(lab, { ...urls, help: "/labs/guided/help-0123456789ab.json" }).help, "/labs/guided/help-0123456789ab.json");
  assert.equal("help" in labConfig(lab, urls), false);
});

test("a guided lab's task 0 is Prep in the step bar, in words", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const m = { ...lab.manifest, tasks: [{ id: "00", title: "Set up", check: false, goal: "Get ready." }, ...lab.manifest.tasks] };
  const prep = { ...lab, manifest: m, files: [...lab.files, { path: "tasks/00-set-up.md", data: new TextEncoder().encode("Set up.\n") }] };
  const html = renderLabPage(prep, labConfig(prep, urls), assets);
  assert.match(html, /<li><a class="task word" href="#task-00" data-task="00" title="Task 0: Set up"><span aria-hidden="true">Prep<\/span><span class="sr">Task 0: Set up<\/span>/);
  assert.match(html, /<li><a href="#task-00" data-task="00"><span class="num" aria-hidden="true">Prep<\/span><span class="name">Task 0: Set up<\/span><span class="sr" data-state><\/span><\/a><\/li>/);
});

test("a guided lab's figure must be shown, and its learn.md headings start at ###", async () => {
  const lab = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const extra = { ...lab, files: [...lab.files, { path: "figures/spare.svg", data: new TextEncoder().encode('<svg viewBox="0 0 1 1"></svg>') }] };
  assert.throws(() => renderLabPage(extra, labConfig(extra, urls), assets), /^Error: guided\/figures\/spare\.svg: no lab Markdown shows this figure/);
  const heading = { ...lab, files: lab.files.map((f) => (f.path === "learn.md" ? { ...f, data: new TextEncoder().encode("## Too big\n") } : f)) };
  assert.throws(() => renderLabPage(heading, labConfig(heading, urls), assets), /^Error: guided\/learn\.md: headings here start at ###/);
});

test("a guided lab's task headings start at ###, below the step's own h2; an unguided lab's task may use ##", async () => {
  const withTask = (lab: Awaited<ReturnType<typeof loadLab>>, path: string, text: string) => ({
    ...lab,
    files: lab.files.map((f) => (f.path === path ? { ...f, data: new TextEncoder().encode(text) } : f)),
  });
  const guided = await loadLab(join(ROOT, "test/fixtures/labs/guided"));
  const bad = withTask(guided, "tasks/02-read-it.md", "## Task 2.A: A part\n\nRead the file.\n");
  assert.throws(() => renderLabPage(bad, labConfig(bad, urls), assets), /^Error: guided\/tasks\/02-read-it\.md: headings here start at ###/);
  const good = withTask(guided, "tasks/02-read-it.md", "### Task 2.A: A part\n\nRead the file.\n");
  assert.match(renderLabPage(good, labConfig(good, urls), assets), /<h3 id="task-02-task-2-a-a-part" tabindex="-1">Task 2\.A: A part<\/h3>/);
  const hello = await loadLab(join(ROOT, "test/fixtures/labs/hello"));
  const unguided = withTask(hello, "tasks/02-look-around.md", "## Task 2.A: A part\n\nLook around.\n");
  assert.match(renderLabPage(unguided, labConfig(unguided, urls), assets), /<h2>Task 2\.A: A part<\/h2>/);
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

test("the home page lists the labs by category with their status and counts, and what a lab needs before the list", async () => {
  const labs = await loadLabs(LABS_DIR);
  const downloads = { "tcp-attacks": { bytes: 25_300_000, date: "2026-12-19" }, rsa: { bytes: 22_400_000, date: "2026-12-20" } };
  const html = renderHome(labs, ["/style-abc.css"], { downloads });
  for (const lab of labs) assert.match(html, new RegExp(`<li><a href="/labs/${lab.manifest.id}/">[^<]+</a> <span class="status">(Same tasks as SEED|Adapted)\\.</span><span class="counts">\\d+ tasks? · (no Checks|\\d+ Checks?)( · hints and answers)?</span></li>`));
  const ske = labs.find((l) => l.manifest.id === "secret-key-encryption")!;
  assert.equal(labFacts(ske), `${ske.manifest.tasks.length} tasks · ${ske.manifest.tasks.filter((t) => t.check).length} Checks · hints and answers`);
  assert.match(html, /<p class="start">New here\? Start with <a href="\/labs\/secret-key-encryption\/">Secret-Key Encryption<\/a>: it opens with the ideas you need, and has hints and answers\.<\/p>/);
  assert.match(html, /<h3 id="cat-crypto">Cryptography<\/h3>/);
  assert.match(html, /<h3 id="cat-network">Network security<\/h3>/);
  assert.match(html, /<h3 id="cat-web">Web security<\/h3>/);
  assert.match(html, /<nav class="jump" aria-label="Lab areas"><a href="#cat-crypto" data-area="crypto">Cryptography <span>\d+<\/span><\/a>/);
  // Each area's part, whose colour its labs' pages share.
  for (const c of ["crypto", "software", "network", "web"]) assert.ok(html.includes(`<section class="category" data-area="${c}" aria-labelledby="cat-${c}">`), c);
  // The requirements in the opening, before the sketch, and in full, with the download, before the list.
  const hero = html.slice(html.indexOf('<section class="hero"'), html.indexOf('<div class="sketch"'));
  assert.match(hero, /<p class="req">For a laptop or desktop with 8 GB of memory and a recent Chrome, Edge, Firefox or Safari\.<\/p>/);
  assert.match(hero, new RegExp(`<p class="support" id="support" hidden></p>\n<script>${SUPPORT_CHECK.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</script>`));
  assert.ok(html.indexOf('id="need"') < html.indexOf('id="labs"'), "What you need comes before the labs");
  assert.match(html, /22 to 26 MB, as measured on 2 labs on 2026-12-20, and more once a web lab starts Firefox/);
  assert.match(html, /Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later/);
  assert.match(html, /not a private one: the browser deletes a lab's files once its private windows close/);
  assert.doesNotMatch(html, /class="meta"/);
  assert.doesNotMatch(renderHome(labs, ["/style-abc.css"]), /as measured on/, "with no measurements, no size");
  // The labs SEED has and WebSeed does not, and the teaching section ends on the way back to the labs.
  assert.match(html, /<details class="absent">\n<summary>SEED labs that are not here, and why<\/summary>/);
  assert.match(html, /<li><strong>Dirty COW<\/strong>: it needs a vulnerable kernel/);
  assert.match(html, /<li>Show a lab in a lecture or a demo from its link, such as <a href="\/labs\/secret-key-encryption\/"><code>\/labs\/secret-key-encryption\/<\/code><\/a>:/);
  assert.match(html, /It does not connect to a learning management system\.<\/p>\n<p class="cta"><a class="button" href="#labs">Choose a lab<\/a><\/p>\n<\/section>\n<\/main>/);
  assert.match(html, /<a href="\/licenses.html">/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  assert.match(html, /<a class="home" href="\/"><img src="\/favicon.svg" alt="" width="28" height="28"><span class="brand">WebSeed<\/span><\/a>/, "with no icon given, the file");
  const icon = readFileSync(join(ROOT, "site", "favicon.svg"), "utf8");
  const bar = /<a class="home" href="\/">(<svg class="mark icon" viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">.*?<\/svg>)<span class="brand">WebSeed<\/span><\/a>/.exec(renderHome(labs, ["/style-abc.css"], { icon }));
  assert.ok(bar, "the small mark inline, in the style's colours");
  assert.doesNotMatch(bar[1], /<style|#[0-9a-f]{3,6}/i);
  assert.match(html, /<nav aria-label="Site"><a href="#labs">Labs<\/a><a href="#how">How a lab works<\/a><a href="#need">What you need<\/a><a href="\/licenses.html">Licences<\/a><\/nav>/);
  assert.match(html, /<p class="cta"><a class="button" href="#labs">Choose a lab<\/a> <a href="#need">What you need<\/a><\/p>/);
  assert.match(html, /<section class="catalogue" id="labs"/);
  assert.match(html, /The labs are adapted from <a href="https:\/\/seedsecuritylabs.org\/">SEED Labs<\/a> by Wenliang Du, under CC BY-NC-SA 4.0/);
});

test("the home page's mark is inline, so it takes the style's colours, and stands beside the heading", async () => {
  const labs = await loadLabs(LABS_DIR);
  const logo = readFileSync(join(ROOT, "site", "logo.svg"), "utf8");
  const html = renderHome(labs, ["/style-abc.css"], { mark: logo });
  const h1 = /<h1 id="hero-title">(<svg class="mark" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">.*?<\/svg>)<span>SEED Security Labs in your browser<\/span><\/h1>/.exec(html);
  assert.ok(h1, "the mark, then the heading's words");
  assert.equal(h1[1], inlineMark(logo));
  assert.doesNotMatch(h1[1], /<style|#[0-9a-f]{3,6}|\n/i, "no colours of its own");
  for (const part of ["w", "s", "t", "m"]) assert.match(h1[1], new RegExp(`class="mark-${part}"`));
  // The page's own rules follow the stylesheet.
  const own = renderHome(labs, ["/style-abc.css"], { css: ".hero{gap:1rem}" });
  assert.match(own, /<link rel="stylesheet" href="\/style-abc.css">\n<style>\.hero\{gap:1rem\}<\/style>\n<\/head>/);
  // Liquid Glass's refraction, which every page loads.
  const glass = renderHome(labs, ["/style-abc.css"], { css: ".hero{gap:1rem}", glass: "/glass-GGG.js" });
  assert.match(glass, /<style>\.hero\{gap:1rem\}<\/style>\n<script type="module" src="\/glass-GGG.js"><\/script>\n<\/head>/);
});

test("the home page's sketch is a lab page in that lab's own words, hidden from assistive technology", async () => {
  const labs = await loadLabs(LABS_DIR);
  const sketch = labSketch(labs);
  assert.match(sketch, /^<div class="sketch" aria-hidden="true">/);
  // Secret-Key Encryption: its first task with a Check is Task 3.
  assert.match(sketch, /<div class="sketch-steps"><span>Concepts<\/span><span>Environment<\/span><span>1<\/span><span>2<\/span><span class="on">3<\/span><span>4<\/span>/);
  assert.match(sketch, /<p class="sketch-title">Task 3: Encryption mode: ECB vs\. CBC<\/p><p>Encrypt a picture with ECB and with CBC, and compare what each leaves visible\.<\/p>/);
  assert.match(sketch, /<div class="sketch-check"><span>Check task 3<\/span><\/div>/);
  // The terminal's own welcome box, its colours as spans, then one of Task 3's commands, what it prints, and the prompt.
  const term = /<pre class="sketch-term">([\s\S]*)<\/pre>/.exec(sketch)![1]!;
  const text = term.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
  assert.match(text, /^│ WebSeed · Secret-Key/);
  const inside = text.split("\n").filter((r) => r.startsWith("│")).map((r) => r.slice(1).trim()).join(" ").replace(/\s+/g, " ");
  assert.equal(inside, "WebSeed · Secret-Key Encryption Lab · seed@VM › Your files are in ~/lab: the ciphertext, freq.py, the pictures and words.txt.");
  assert.match(text, /words\.txt\.\n\nseed@VM:~\/lab\$ seedview new\.bmp\n\nseed@VM:~\/lab\$ $/);
  assert.match(readFileSync(join(LABS_DIR, "secret-key-encryption", "tasks", "03-ecb-vs-cbc.md"), "utf8"), /^ +\$ seedview new\.bmp$/m, "the command is the task's own");
  assert.match(term, /<span class="pic"><\/span>/);
  // Another lab's sketch claims nothing of the kind.
  assert.match(labSketch(labs.filter((l) => l.manifest.id === "rsa")), /seed@VM:~\$ <span class="cursor"><\/span><\/pre>/);
  assert.match(term, /<span class="t2 b">WebSeed<\/span>/);
  assert.match(term, /<span class="t6">~\/lab<\/span>/);
  assert.doesNotMatch(term, /\x1b/);
  for (const row of text.split("\n").filter((r) => r.startsWith("│"))) assert.ok([...row].length <= 34, row);
});

test("every page, in each language, sets its style and language before it paints, and has the style and language pickers", async () => {
  const labs = await loadLabs(LABS_DIR);
  const lab = labs[0]!;
  const zhLabs = labs.map((l) => localize(l, "zh"));
  const licences = (lang: Lang) =>
    renderLicenses(["/style-abc.css"], { sdk: { version: "1", dir: "/s/" }, wterm: { version: "1", dir: "/t/" }, wland: { version: "1", dir: "/w/" } }, "", "", lang);
  const pages: [string, string, Lang, string][] = [
    ["home", renderHome(labs, ["/style-abc.css"]), "en", "/"],
    ["lab", renderLabPage(lab, labConfig(lab, urls), assets), "en", `/labs/${lab.manifest.id}/`],
    ["licences", licences("en"), "en", "/licenses.html"],
    ["Chinese home", renderHome(zhLabs, ["/style-abc.css"], { lang: "zh", en: labs }), "zh", "/"],
    ["Chinese lab", renderLabPage(zhLabs[0]!, labConfig(zhLabs[0]!, urls), assets, undefined, undefined, undefined, { lang: "zh", en: lab }), "zh", `/labs/${lab.manifest.id}/`],
    ["Chinese licences", licences("zh"), "zh", "/licenses.html"],
  ];
  for (const [name, html, lang, path] of pages) {
    const area = path.startsWith("/labs/") ? ` data-area="${lab.manifest.category}"` : "";
    assert.match(html, new RegExp(`^<!doctype html>\n<html lang="${HTML_LANG[lang]}"${area}>`), name);
    const head = html.slice(0, html.indexOf("</head>"));
    // Before the stylesheet, so the first paint is already in the picked style, and the page in the picked language.
    const script = `<script>${STYLE_HEAD};${LANG_HEAD}</script>`;
    assert.ok(head.indexOf(script) > 0, name);
    assert.ok(head.indexOf(script) < head.indexOf("<link rel=\"stylesheet\""), name);
    assert.equal(html.match(/popovertarget="style-menu"/g)?.length, 1, name);
    assert.match(html, /<div class="style-menu" id="style-menu" popover>/, name);
    const names = pageWordsFor(lang).styles;
    for (const s of STYLES) assert.match(html, new RegExp(`<input type="radio" name="style" value="${s.id}"><span class="swatch" data-for="${s.id}" aria-hidden="true"></span>${names[s.id]}</label>`), name);
    // The language menu: this page in each language, the page's own marked.
    assert.equal(html.match(/popovertarget="lang-menu"/g)?.length, 1, name);
    const menu = html.slice(html.indexOf('<div class="style-menu" id="lang-menu" popover>'));
    assert.match(menu, new RegExp(`<a href="${path}" lang="en-AU" data-lang="en"${lang === "en" ? ' aria-current="true"' : ""}>English</a>`), name);
    assert.match(menu, new RegExp(`<a href="/zh${path}" lang="zh-CN" data-lang="zh"${lang === "zh" ? ' aria-current="true"' : ""}>中文</a>`), name);
  }
});

test("the licences page links the SDK's, the terminal's and wland's licence files", () => {
  const html = renderLicenses(["/style-abc.css"], {
    sdk: { version: "0.3.0", dir: "/sdk/0.3.0/" },
    wterm: { version: "0.6.1", dir: "/vendor/wterm-0.6.1/" },
    wland: { version: "0.1.0-261208-e72f4c9", dir: "/vendor/wland-0.1.0-261208-e72f4c9/" },
  });
  const files = ["/sdk/0.3.0/LICENSE", "/sdk/0.3.0/LICENSE-MIT", "/sdk/0.3.0/THIRD-PARTY.md", "/vendor/wterm-0.6.1/LICENSE", "/vendor/wland-0.1.0-261208-e72f4c9/LICENSE", "/licenses/liquid-glass-skill.txt"];
  for (const href of files) assert.match(html, new RegExp(`href="${href}"`));
  assert.match(html, /CC BY-NC-SA 4.0/);
  // The glass's refraction adapts MIT code, whose notice the site serves.
  assert.match(html, /<a href="https:\/\/github\.com\/xenitv1\/liquid-glass-skill">liquid-glass-skill<\/a> by Xenit \(Mehmet\), under the MIT licence/);
  // The lab films' music needs its credit as its author asks; the sound effects are CC0.
  assert.match(html, /<h2>Lab films<\/h2>/);
  assert.match(html, /"Easy Lemon" Kevin MacLeod \(<a href="https:\/\/incompetech\.com\/">incompetech\.com<\/a>\), licensed under Creative Commons: By Attribution 4\.0 License/);
  assert.match(html, /Kenney's <a href="https:\/\/kenney\.nl\/assets\/interface-sounds">Interface Sounds<\/a>/);
  // wland.wasm is MPL-2.0, so the page says where its source is; wland's JavaScript is MIT.
  assert.match(html, /wland<\/a> 0\.1\.0-261208-e72f4c9/);
  assert.match(html, /href="https:\/\/github\.com\/pithings\/wland"/);
  assert.match(html, /<code>wland\.wasm<\/code>[^<]*Mozilla Public License 2\.0/);
  assert.match(html, /JavaScript[^<]*MIT/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  // The styles' fonts, each with its licence, served from the site.
  for (const f of FONTS) assert.match(html, new RegExp(`<li>${f.name} \\(${f.style}\\): <a href="/fonts/${f.dir}/OFL.txt">${f.name}'s OFL.txt</a>.</li>`));
  // WebSeed's own licence is the repository's, and every link says whose file it is.
  assert.match(html, /under the <a href="https:\/\/github\.com\/webseed-labs\/webseed-labs\.github\.io\/blob\/main\/LICENSE">MIT licence<\/a>/);
  const texts = [...html.matchAll(/<main[\s\S]*<\/main>/g)][0]![0].match(/>[^<]+<\/a>/g)!;
  assert.equal(new Set(texts).size, texts.length, `link texts repeat: ${texts}`);
  assert.match(html, /<footer class="site-foot">\n<p><a href="\/">Back to the labs<\/a>/);
  assert.match(html, /<a href="\/licenses.html" aria-current="page">Licences<\/a>/);
});

test("a lab's last step suggests the next lab in the catalogue's order, the last lab the first", async () => {
  const labs = await loadLabs(LABS_DIR);
  const next = nextLabs(labs);
  assert.equal(next.size, labs.length);
  // The catalogue: by area (crypto, software, network, web), then title.
  const order = ["crypto", "software", "network", "web"].flatMap((c) =>
    labs.filter((l) => l.manifest.category === c).map((l) => l.manifest).sort((a, b) => a.title.localeCompare(b.title)),
  );
  order.forEach((m, i) => assert.equal(next.get(m.id)?.id, order[(i + 1) % order.length].id, m.id));
  const lab = labs.find((l) => l.manifest.id === order[0].id)!;
  const html = renderLabPage(lab, labConfig(lab, urls), assets, undefined, next.get(lab.manifest.id));
  assert.ok(html.includes(`<p class="next">Next in the catalogue: <a href="/labs/${order[1].id}/">${esc(order[1].title)}</a> · <a href="/#labs">All labs</a></p>`));
});
