// WebSeed's pages as static HTML (spec 8): the home page, one page per lab
// and the licences. Pure: site/build.ts passes everything in. Task text is
// Markdown rendered here, at build time, so the instructions read without
// JavaScript.
import { Marked, type Token } from "marked";
import type { Lab } from "../src/lab/load.ts";
import type { Category } from "../src/lab/manifest.ts";
import { CONFIG_ID, scriptJson, type PageConfig } from "./client/config.ts";
import { MSG } from "./client/messages.ts";

export interface PageAssets {
  /** Stylesheet URLs, in order. */
  styles: string[];
  /** The client module's URL. */
  app: string;
  /** Bare module names to URLs: the page's import map. */
  importMap: Record<string, string>;
  /** Modules the client will import, fetched in parallel with it (modulepreload). */
  preload: string[];
}

/** A lab's first-visit download, as measured (site/measured.json). */
export interface Download {
  bytes: number;
  date: string;
}

export interface LicenseLinks {
  sdk: { version: string; dir: string };
  wterm: { version: string; dir: string };
  wland: { version: string; dir: string };
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const SCHEME = /^\s*([a-z][a-z0-9+.-]*):/i;

/**
 * Fails the build on an image from another site (R5) or a link that is not http(s) or mailto.
 * The browser decodes HTML character references in an href (h&#116;tps:, jav&#97;script:,
 * &colon;, &Tab;), so one that could spell a scheme or a separator is refused unread: an image
 * href may have no "&" at all, and a link's none before its first "/", "?" or "#". Tabs and
 * newlines inside a URL are ignored by browsers, so they are dropped before the tests.
 */
function checkUrl(token: Token): void {
  if (token.type !== "image" && token.type !== "link") return;
  const href = token.href.replace(/[\t\n\r]/g, "");
  if (token.type === "image" && (href.includes("&") || SCHEME.test(href) || href.startsWith("//"))) {
    throw new Error(`Markdown images must come from this site, not ${token.href}`);
  }
  if (token.type === "link") {
    if (href.slice(0, href.search(/[/?#]|$/)).includes("&")) {
      throw new Error(`Markdown links may not use character references before the first "/" (${token.href})`);
    }
    const scheme = SCHEME.exec(href)?.[1].toLowerCase();
    if (scheme && !["http", "https", "mailto"].includes(scheme)) {
      throw new Error(`Markdown links may not use ${scheme}: (${token.href})`);
    }
  }
}

// Lab Markdown has no raw HTML (labs/README.md); any that slips in is shown as text.
const md = new Marked({ gfm: true, async: false, walkTokens: checkUrl, renderer: { html: (token) => esc(token.text) } });

/** Renders Markdown; `where` (the lab and file) leads any error, and marked's "report this" advice is dropped. */
export function markdown(src: string, where = "Markdown"): string {
  try {
    return md.parse(src) as string;
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).replace(/\s*Please report this to\b[\s\S]*$/, "");
    throw new Error(`${where}: ${message}`);
  }
}

/** A lab file's Markdown, rendered; a bad link names the lab and file. */
function labMarkdown(lab: Lab, path: string): string {
  const file = lab.files.find((f) => f.path === path);
  if (!file) throw new Error(`${lab.manifest.id}: no ${path}`);
  return markdown(new TextDecoder().decode(file.data), `${lab.manifest.id}/${path}`);
}

function taskMarkdown(lab: Lab, id: string): string {
  const file = lab.files.find((f) => f.path.startsWith(`tasks/${id}-`) && f.path.endsWith(".md"));
  if (!file) throw new Error(`${lab.manifest.id}: no task file for task ${id}`);
  return labMarkdown(lab, file.path);
}

function page(o: { title: string; styles: string[]; head?: string; bodyClass: string; body: string }): string {
  const links = o.styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join("\n");
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(o.title)}</title>
${links}
${o.head ?? ""}
</head>
<body class="${o.bodyClass}">
${o.body}
</body>
</html>
`;
}

/** The page configuration for a lab, given the URLs the build chose. Only a web lab's names wland's wasm. */
export function labConfig(
  lab: Lab,
  urls: { bundle: string; disk: { url: string; sha256: string }; termWasm: string; build: string; wlandWasm: string },
): PageConfig {
  const m = lab.manifest;
  const { wlandWasm, ...rest } = urls;
  return {
    id: m.id,
    title: m.title,
    category: m.category,
    vm: m.vm,
    terminals: m.terminals,
    checks: m.tasks.filter((t) => t.check).map((t) => t.id),
    ...rest,
    ...(m.vm.browser ? { wlandWasm } : {}),
  };
}

/**
 * A web lab's Browser tab and its pane, hidden: the page shows the tab once it
 * has opened the terminals, and keeps it after them (site/client/terminals.ts).
 * The pane holds wland's container and a line saying how Firefox is doing.
 */
function browserTab(): { label: string; tab: string; pane: string } {
  return {
    label: "Terminals and browser",
    tab: `<span class="tab" role="presentation" hidden><button type="button" role="tab" id="tab-browser" aria-controls="pane-browser" aria-selected="false" tabindex="-1">${esc(MSG.browser.tab)}</button></span>`,
    pane: `<div class="pane browser" id="pane-browser" role="tabpanel" aria-labelledby="tab-browser" hidden>
<div class="wl"></div>
<div class="firefox" role="status"><p>${esc(MSG.browser.waiting)}</p><button type="button" hidden>${esc(MSG.browser.start)}</button></div>
</div>`,
  };
}

export function renderLabPage(lab: Lab, config: PageConfig, assets: PageAssets): string {
  const m = lab.manifest;
  const tasks = m.tasks
    .map((t) => {
      const n = Number(t.id);
      const check = t.check
        ? `<div class="check" data-check="${esc(t.id)}">
<button type="button" disabled>Check task ${n}</button>
<div class="result" aria-live="polite"></div>
</div>`
        : "";
      return `<section class="task" id="task-${esc(t.id)}" aria-labelledby="task-${esc(t.id)}-title">
<h2 id="task-${esc(t.id)}-title">Task ${n}: ${esc(t.title)}</h2>
${taskMarkdown(lab, t.id)}${check}
</section>`;
    })
    .join("\n");
  const adapted =
    m.status === "adapted"
      ? `<p class="note">WebSeed has adapted this lab: some of SEED's tasks are changed or left out, and the "Differs from SEED" notes say which.</p>`
      : "";
  const browser = m.vm.browser ? browserTab() : { label: "Terminals", tab: "", pane: "" };
  const preload = assets.preload.map((href) => `<link rel="modulepreload" href="${esc(href)}">`).join("\n");
  const head = `<script type="importmap">${scriptJson({ imports: assets.importMap })}</script>
${preload}
<script type="application/json" id="${CONFIG_ID}">${scriptJson(config)}</script>
<script type="module" src="${esc(assets.app)}"></script>
<noscript><style>#state, #boot { display: none; }</style></noscript>`;
  // Until the page's code runs, the top bar and the workspace say it is loading; the code then
  // shows the machine's progress in both (Ui.state), and the terminals take the workspace's place.
  const loading = esc(MSG.state.loading);
  const body = `<header class="bar">
<a class="home" href="/"><img src="/favicon.svg" alt="" width="24" height="24">WebSeed</a>
<h1>${esc(m.title)}</h1>
<p class="state" id="state" role="status">${loading}</p>
<noscript><p class="state">Needs JavaScript</p></noscript>
<div class="actions">
<button type="button" id="export" disabled>Export</button>
<button type="button" id="reset" disabled>Reset lab</button>
</div>
</header>
<div class="banner" id="banner" role="alert" hidden></div>
<main class="split">
<article class="instructions" aria-label="Instructions">
<p class="credit">Adapted from SEED Labs' <a href="${esc(m.seed)}">${esc(m.title)}</a>, by Wenliang Du, under CC BY-NC-SA 4.0.</p>
${adapted}
<section class="intro">
${labMarkdown(lab, "intro.md")}
</section>
${tasks}
</article>
<section class="workspace" aria-label="Workspace">
<div class="tabs" id="tabs" role="tablist" aria-label="${browser.label}">${browser.tab}</div>
<div class="panes" id="panes">
<div class="boot" id="boot"><p id="boot-text">${loading}</p><progress id="boot-bar" aria-labelledby="boot-text"></progress></div>
<noscript><p class="needs" id="needs">The lab machine needs JavaScript and a recent Chrome, Edge, Firefox or Safari (see the <a href="/">requirements</a>). The instructions work without them.</p></noscript>${browser.pane ? `\n${browser.pane}` : ""}
</div>
</section>
</main>`;
  return page({ title: `${m.title} · WebSeed`, styles: assets.styles, head, bodyClass: "lab", body });
}

const CATEGORIES: Category[] = ["crypto", "software", "network", "web"];
const CATEGORY_NAMES: Record<Category, string> = {
  crypto: "Cryptography",
  software: "Software security",
  network: "Network security",
  web: "Web security",
};

export function renderHome(labs: Lab[], styles: string[], downloads: Record<string, Download> = {}): string {
  const sections = CATEGORIES.map((c) => {
    const inCategory = labs
      .filter((l) => l.manifest.category === c)
      .sort((a, b) => a.manifest.title.localeCompare(b.manifest.title));
    if (inCategory.length === 0) return "";
    const items = inCategory
      .map((l) => {
        const m = l.manifest;
        const d = downloads[m.id];
        const size = d
          ? ` <span class="meta">A first visit downloads about ${Math.ceil(d.bytes / 1e6)} MB (measured ${esc(d.date)}).</span>`
          : "";
        const status = m.status === "faithful" ? "Same tasks as SEED." : "Adapted.";
        return `<li><a href="/labs/${esc(m.id)}/">${esc(m.title)}</a> <span class="status">${status}</span>${size}</li>`;
      })
      .join("\n");
    return `<section aria-labelledby="cat-${c}">
<h3 id="cat-${c}">${CATEGORY_NAMES[c]}</h3>
<ul class="labs">
${items}
</ul>
</section>`;
  }).join("\n");
  const body = `<main class="home">
<h1><img class="mark" src="/logo.svg" alt="" width="96" height="96">WebSeed</h1>
<p class="lede">WebSeed runs <a href="https://seedsecuritylabs.org/">SEED Security Labs</a> in your web browser. Each lab starts a small Linux machine inside the page, with the lab's tools and services ready next to its instructions.</p>
<p>You install nothing. The machine runs on your own computer, with no Internet connection, and nothing you do is sent anywhere: your files stay in your browser until you export them.</p>
<h2>What you need</h2>
<ul>
<li>A desktop browser that supports WebAssembly JavaScript Promise Integration: Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later.</li>
<li>A laptop with 8 GB of memory or more.</li>
</ul>
<h2>Labs</h2>
${sections}
<h2>Credits</h2>
<p>The labs are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du, under CC BY-NC-SA 4.0. The lab machine is <a href="https://github.com/pithings/unkernel">unkernel</a>'s Linux, running in WebAssembly. See the <a href="/licenses.html">licences</a>.</p>
</main>`;
  return page({ title: "WebSeed: SEED labs in your browser", styles, bodyClass: "home", body });
}

export function renderLicenses(styles: string[], links: LicenseLinks): string {
  const { sdk, wterm, wland } = links;
  const body = `<main class="prose">
<h1>Licences</h1>
<p><a href="/">WebSeed</a>'s own code is under the MIT licence.</p>
<h2>Labs</h2>
<p>The lab instructions and files are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du and keep their licence, <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. Each lab page links to the lab it adapts. This site is non-commercial.</p>
<h2>The lab machine</h2>
<ul>
<li>unkernel ${esc(sdk.version)}, under MIT and GPL-2.0: <a href="${esc(sdk.dir)}LICENSE">LICENSE</a>, <a href="${esc(sdk.dir)}LICENSE-MIT">LICENSE-MIT</a> and <a href="${esc(sdk.dir)}THIRD-PARTY.md">third-party notices</a>.</li>
<li>The disk holds Debian 13 packages, each under its own licence. Inside the lab machine, <code>/usr/share/doc/PACKAGE/copyright</code> gives each package's terms.</li>
<li>The terminal is <a href="https://wterm.dev/">wterm</a> ${esc(wterm.version)}, under the Apache License 2.0: <a href="${esc(wterm.dir)}LICENSE">LICENSE</a>.</li>
<li>Web labs show the lab machine's Firefox through <a href="https://github.com/pithings/wland">wland</a> ${esc(wland.version)}. Its compositor, <code>wland.wasm</code>, is under the Mozilla Public License 2.0, and its source is at <a href="https://github.com/pithings/wland">github.com/pithings/wland</a>. Its JavaScript is under the MIT licence. Both texts: <a href="${esc(wland.dir)}LICENSE">LICENSE</a>.</li>
</ul>
</main>`;
  return page({ title: "Licences · WebSeed", styles, bodyClass: "licences", body });
}
