// WebSeed's pages as static HTML (spec 8): the home page, one page per lab
// and the licences. Pure: site/build.ts passes everything in. Task text is
// Markdown rendered here, at build time, so the instructions read without
// JavaScript.
import type { Lab } from "../src/lab/load.ts";
import type { Category } from "../src/lab/manifest.ts";
import { CONFIG_ID, scriptJson, type PageConfig } from "./client/config.ts";
import { MSG } from "./client/messages.ts";
import { SPLIT_HEAD } from "./client/split.ts";
import { STYLE_HEAD, STYLES } from "./client/styles.ts";
import { esc } from "./markdown.ts";
import { renderInstructions } from "./instructions.ts";

export { esc };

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

function page(o: { title: string; styles: string[]; head?: string; bodyClass: string; body: string }): string {
  const links = o.styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join("\n");
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<meta name="color-scheme" content="light dark">
<title>${esc(o.title)}</title>
<script>${STYLE_HEAD}</script>
${links}
${o.head ?? ""}
</head>
<body class="${o.bodyClass}">
${o.body}
</body>
</html>
`;
}

/**
 * The style picker: a button that opens a menu of the styles, each with a swatch of its colours
 * (colours only: a style's fonts download once it is picked, not to preview it). Its radios work
 * through STYLE_HEAD; without JavaScript style.css hides it, and the page is Classic.
 */
export function stylePicker(): string {
  const options = STYLES.map(
    (s) => `<label><input type="radio" name="style" value="${s.id}"><span class="swatch" data-for="${s.id}" aria-hidden="true"></span>${esc(s.name)}</label>`,
  ).join("\n");
  return `<div class="style-pick">
<button type="button" class="style-button" popovertarget="style-menu"><span class="swatch" aria-hidden="true"></span><span class="label">Style</span></button>
<div class="style-menu" id="style-menu" popover>
<fieldset><legend>Style</legend>
${options}
</fieldset>
</div>
</div>`;
}

/** The home and licences pages' top bar: WebSeed, the site's links and the style picker. */
function siteBar(links: string): string {
  return `<header class="site-bar">
<a class="home" href="/"><img src="/favicon.svg" alt="" width="28" height="28"><span class="brand">WebSeed</span></a>
<nav aria-label="Site">${links}</nav>
${stylePicker()}
</header>`;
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
  const browser = m.vm.browser ? browserTab() : { label: "Terminals", tab: "", pane: "" };
  const preload = assets.preload.map((href) => `<link rel="modulepreload" href="${esc(href)}">`).join("\n");
  const head = `<script>${SPLIT_HEAD}</script>
<script type="importmap">${scriptJson({ imports: assets.importMap })}</script>
${preload}
<script type="application/json" id="${CONFIG_ID}">${scriptJson(config)}</script>
<script type="module" src="${esc(assets.app)}"></script>
<noscript><style>#state, #boot { display: none; }</style></noscript>`;
  // Until the page's code runs, the top bar and the workspace say it is loading; the code then
  // shows the machine's progress in both (Ui.state), and the terminals take the workspace's place.
  const loading = esc(MSG.state.loading);
  const body = `<header class="bar">
<a class="home" href="/"><img src="/favicon.svg" alt="" width="24" height="24"><span class="brand">WebSeed</span></a>
<h1>${esc(m.title)}</h1>
<p class="state" id="state" role="status">${loading}</p>
<noscript><p class="state">Needs JavaScript</p></noscript>
<div class="actions">
${stylePicker()}
<button type="button" id="export" disabled>Export</button>
<button type="button" id="reset" disabled>Reset lab</button>
</div>
</header>
<div class="banner" id="banner" role="alert" hidden></div>
<main class="split">
<article class="instructions" id="instructions" aria-label="Instructions">
${renderInstructions(lab)}
</article>
<div class="divider" id="divider"></div>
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

/** A sketch of a lab page for the home page's opening: drawn in the page's own style, hidden from assistive technology. */
const LAB_SKETCH = `<div class="sketch" aria-hidden="true">
<div class="sketch-steps"><span class="on">Concepts</span><span>1</span><span>2</span><span>3</span></div>
<div class="sketch-text"><span></span><span></span><span></span><span></span></div>
<div class="sketch-check"><span>Check task 1</span></div>
<pre class="sketch-term">seed@VM:~$ cd lab
seed@VM:~/lab$ <span class="cursor"></span></pre>
</div>`;

/** The self-hosted fonts of the styles other than Classic, each with its licence (site/fonts). */
export const FONTS = [
  { name: "Chakra Petch", dir: "chakra-petch", style: "Cyberpunk" },
  { name: "Cinzel", dir: "cinzel", style: "Steampunk" },
  { name: "Jost", dir: "jost", style: "Atompunk" },
] as const;

/** The home page; `css` is its own rules (site/front.css), inlined after the stylesheet. */
export function renderHome(labs: Lab[], styles: string[], downloads: Record<string, Download> = {}, css = ""): string {
  const groups = CATEGORIES.map((c) => {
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
    return `<section class="category" aria-labelledby="cat-${c}">
<h3 id="cat-${c}">${CATEGORY_NAMES[c]}</h3>
<ul class="labs">
${items}
</ul>
</section>`;
  }).join("\n");
  const body = `${siteBar(`<a href="#labs">Labs</a><a href="#how">How it works</a><a href="/licenses.html">Licences</a>`)}
<main class="front">
<section class="hero" aria-labelledby="hero-title">
<div class="hero-text">
<h1 id="hero-title"><img class="mark" src="/logo.svg" alt="" width="96" height="96"><span>SEED Security Labs in your browser</span></h1>
<p class="lede">Each lab starts a small Linux machine inside the page, with the lab's tools and services ready next to its instructions. You install nothing, and nothing you do is sent anywhere.</p>
<p class="cta"><a class="button" href="#labs">Choose a lab</a> <a href="#need">What you need</a></p>
</div>
${LAB_SKETCH}
</section>
<section class="how" id="how" aria-labelledby="how-title">
<h2 id="how-title">How a lab works</h2>
<dl>
<div><dt>Read</dt><dd>The instructions sit beside the machine, one step at a time: the concepts first, then each task.</dd></div>
<div><dt>Work</dt><dd>Terminals open on the lab's machines, with the tools and services the tasks use. Web labs add a Firefox window inside the machine.</dd></div>
<div><dt>Check</dt><dd>Check runs a test inside the machine and says the task passed, or gives a hint. It is feedback for you, not a grade.</dd></div>
<div><dt>Export</dt><dd>Export downloads a copy of your files, shell history, terminal transcripts and Check results.</dd></div>
</dl>
</section>
<section class="catalogue" id="labs" aria-labelledby="labs-title">
<h2 id="labs-title">Labs</h2>
<p>${labs.length} labs from SEED, in four areas. Each says whether it keeps SEED's tasks or adapts them, and an adapted lab's notes say what differs.</p>
<div class="categories">
${groups}
</div>
</section>
<section class="need" id="need" aria-labelledby="need-title">
<h2 id="need-title">What you need</h2>
<ul>
<li>A desktop browser that supports WebAssembly JavaScript Promise Integration: Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later.</li>
<li>A laptop with 8 GB of memory or more.</li>
</ul>
</section>
<section class="yours" aria-labelledby="yours-title">
<h2 id="yours-title">Your work stays with you</h2>
<p>The machine runs on your own computer, with no Internet connection. Each lab keeps your files in your browser's storage, so you can close the tab and carry on later, and Reset lab starts again. Nothing is sent anywhere: Export is how your work leaves the browser.</p>
</section>
<section class="teach" aria-labelledby="teach-title">
<h2 id="teach-title">For instructors</h2>
<p>Point students at a lab's link. There is no VM image to hand out, no server to run and no account to make. Checks give instant feedback, but they are not proof of anything: SEED's labs and their answers are public. WebSeed does not connect to a learning management system.</p>
</section>
</main>
<footer class="site-foot">
<p>The labs are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du, under CC BY-NC-SA 4.0. The lab machine is <a href="https://github.com/pithings/unkernel">unkernel</a>'s Linux, running in WebAssembly. See the <a href="/licenses.html">licences</a>.</p>
</footer>`;
  return page({ title: "WebSeed: SEED labs in your browser", styles, head: css ? `<style>${css}</style>` : "", bodyClass: "front", body });
}

export function renderLicenses(styles: string[], links: LicenseLinks): string {
  const { sdk, wterm, wland } = links;
  const fonts = FONTS.map((f) => `<li>${esc(f.name)} (${f.style}): <a href="/fonts/${f.dir}/OFL.txt">OFL.txt</a>.</li>`).join("\n");
  const body = `${siteBar(`<a href="/#labs">Labs</a><a href="/#how">How it works</a><a href="/licenses.html" aria-current="page">Licences</a>`)}
<main class="prose">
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
<h2>Fonts</h2>
<p>The Classic style uses your computer's own fonts. The other styles use these fonts, served from this site and downloaded only when you pick the style, under the SIL Open Font License 1.1:</p>
<ul>
${fonts}
</ul>
</main>`;
  return page({ title: "Licences · WebSeed", styles, bodyClass: "licences", body });
}
