// WebSeed's pages as static HTML (spec 8): the home page, one page per lab
// and the licences. Pure: site/build.ts passes everything in. Task text is
// Markdown rendered here, at build time, so the instructions read without
// JavaScript.
import { isGuided, type Lab } from "../src/lab/load.ts";
import type { Category } from "../src/lab/manifest.ts";
import { CONFIG_ID, scriptJson, type PageConfig } from "./client/config.ts";
import { MSG } from "./client/messages.ts";
import { SPLIT_HEAD } from "./client/split.ts";
import { STYLE_HEAD, STYLES } from "./client/styles.ts";
import { SUPPORT_CHECK } from "./client/support.ts";
import { welcomeBanner } from "./client/welcome.ts";
import { esc } from "./markdown.ts";
import { renderInstructions, type Film, type NextLab } from "./instructions.ts";
import { WORDS } from "./words.ts";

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
/** The home and licences pages' bar. `icon` is site/favicon.svg, inlined so that it takes the style's colours (site/pages.css). */
function siteBar(links: string, icon = ""): string {
  const mark = icon ? inlineMark(icon).replace('class="mark"', 'class="mark icon"').replace('width="64" height="64"', 'width="28" height="28"') : '<img src="/favicon.svg" alt="" width="28" height="28">';
  return `<header class="site-bar">
<a class="home" href="/">${mark}<span class="brand">WebSeed</span></a>
<nav aria-label="Site">${links}</nav>
${stylePicker()}
</header>`;
}

/** The page configuration for a lab, given the URLs the build chose. Only a web lab's names wland's wasm. */
export function labConfig(
  lab: Lab,
  urls: { bundle: string; disk: { url: string; sha256: string }; termWasm: string; build: string; wlandWasm: string; help?: string },
): PageConfig {
  const m = lab.manifest;
  const { wlandWasm, help, ...rest } = urls;
  return {
    id: m.id,
    title: m.title,
    category: m.category,
    vm: m.vm,
    terminals: m.terminals,
    checks: m.tasks.filter((t) => t.check).map((t) => t.id),
    ...rest,
    ...(m.vm.browser ? { wlandWasm } : {}),
    ...(help ? { help } : {}),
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

/**
 * A lab's page. `download` is its measured first visit (site/measured.json), which the workspace
 * mentions while the machine starts; `next` is the lab its last step suggests (nextLabs); `film`
 * opens its first step.
 */
export function renderLabPage(lab: Lab, config: PageConfig, assets: PageAssets, download?: Download, next?: NextLab, film?: Film): string {
  const m = lab.manifest;
  const browser = m.vm.browser ? browserTab() : { label: "Terminals", tab: "", pane: "" };
  const preload = assets.preload.map((href) => `<link rel="modulepreload" href="${esc(href)}">`).join("\n");
  const head = `<script>${SPLIT_HEAD}</script>
<script type="importmap">${scriptJson({ imports: assets.importMap })}</script>
${preload}
<script type="application/json" id="${CONFIG_ID}">${scriptJson(config)}</script>
<script type="module" src="${esc(assets.app)}"></script>
<noscript><style>#state, #boot, #export, #reset, .skip { display: none; }</style></noscript>`;
  // Until the page's code runs, the top bar and the workspace say it is loading; the code then
  // shows the machine's progress in both (Ui.state), and the terminals take the workspace's place.
  const loading = esc(WORDS.loading);
  const mb = download ? Math.ceil(download.bytes / 1e6) : null;
  const keys = `<p class="keys terminal" aria-hidden="true">${esc(WORDS.keys.terminal)}</p>${m.vm.browser ? `<p class="keys browser" aria-hidden="true">${esc(WORDS.keys.browser)}</p>` : ""}`;
  const body = `<a class="skip" href="#panes">${esc(WORDS.skip)}</a>
<header class="bar">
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
<p class="notice phone">${esc(WORDS.phone)}</p>
<main class="split">
<article class="instructions" id="instructions" aria-label="Instructions">
${renderInstructions(lab, next, film)}
</article>
<div class="divider" id="divider"></div>
<section class="workspace" aria-label="Workspace">
<div class="tabs" id="tabs" role="tablist" aria-label="${browser.label}">${browser.tab}${keys}</div>
<div class="panes" id="panes" tabindex="-1">
<div class="boot" id="boot"><p id="boot-text">${loading}</p><progress id="boot-bar" aria-labelledby="boot-text"></progress><p class="boot-note">${esc(WORDS.bootNote(mb))}</p></div>
<noscript><p class="needs" id="needs">The lab machine needs JavaScript and a recent Chrome, Edge, Firefox or Safari (see the <a href="/">requirements</a>). The instructions work without them.</p></noscript>${browser.pane ? `\n${browser.pane}` : ""}
</div>
<a class="skip back" href="#instructions">${esc(WORDS.back)}</a>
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

/** The labs in the home page's catalogue order (by area, then title). */
function catalogue(labs: Lab[]): { c: Category; labs: Lab[] }[] {
  return CATEGORIES.map((c) => ({
    c,
    labs: labs.filter((l) => l.manifest.category === c).sort((a, b) => a.manifest.title.localeCompare(b.manifest.title)),
  })).filter((g) => g.labs.length > 0);
}

/** Each lab's next in the catalogue, the last lab's being the first: what a lab's last step suggests. */
export function nextLabs(labs: Lab[]): Map<string, NextLab> {
  const order = catalogue(labs).flatMap((g) => g.labs);
  const out = new Map<string, NextLab>();
  if (order.length < 2) return out;
  order.forEach((l, i) => {
    const n = order[(i + 1) % order.length].manifest;
    out.set(l.manifest.id, { id: n.id, title: n.title });
  });
  return out;
}

/** The lab whose words the home page's sketch shows, which it suggests to start with and gives as a link for teaching (if the site has it). */
const SKETCH_LAB = "secret-key-encryption";
const REPO = "https://github.com/webseed-labs/webseed-labs.github.io";

/** The mark (site/logo.svg) inline, for the home page's heading, so that front.css colours it from the style's tokens, and grows it as the page opens. */
export function inlineMark(svg: string): string {
  return svg
    .replace(/<svg[^>]*>/, '<svg class="mark" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">')
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/class="([wstm])"/g, 'class="mark-$1"')
    .replace(/<g transform/, '<g class="mark-g"><g transform') // front.css grows the seed from the hub
    .replace(/<\/g>/, "</g></g>")
    .replace(/\s*\n\s*/g, "")
    .trim();
}

/** The welcome box's colours (site/client/welcome.ts) as spans, which front.css paints in the style's terminal colours. */
const SGR: Record<string, string> = { "90": "t8", "1;32": "t2 b", "1": "b", "2": "dim", "32": "t2", "36": "t6" };
function ansiHtml(text: string): string {
  let out = "";
  let open = false;
  text
    .replace(/\r\n/g, "\n")
    .split(/\x1b\[([0-9;]*)m/)
    .forEach((part, i) => {
      if (i % 2 === 0) {
        out += esc(part);
        return;
      }
      if (open) out += "</span>";
      open = part in SGR;
      if (open) out += `<span class="${SGR[part]}">`;
    });
  return out + (open ? "</span>" : "");
}

/**
 * A lab page in miniature, for the home page's opening, in one lab's own words: its step bar at the first
 * task with a Check, that task's heading and goal, and its first terminal's welcome box (its first line, as the
 * terminal draws it 34 columns wide) above the prompt. Drawn in the page's own style; hidden from assistive
 * technology, as it repeats what the lab page says.
 */
export function labSketch(labs: Lab[]): string {
  const lab = labs.find((l) => l.manifest.id === SKETCH_LAB) ?? labs[0];
  if (!lab) return "";
  const m = lab.manifest;
  const task = m.tasks.find((t) => t.check) ?? m.tasks[0]!;
  const n = Number(task.id);
  const labels = [...(isGuided(lab) ? ["Concepts", "Environment"] : ["Introduction"]), ...m.tasks.map((t) => String(Number(t.id)))];
  const steps = labels.map((s) => `<span${s === String(n) ? ' class="on"' : ""}>${esc(s)}</span>`).join("");
  const term = m.terminals[0]!;
  const box = welcomeBanner({ title: m.title, label: term.label, lines: (term.welcome ?? []).slice(0, 1), cols: 34 });
  const goal = task.goal ? `<p>${esc(task.goal)}</p>` : "";
  const check = task.check ? `\n<div class="sketch-check"><span>Check task ${n}</span></div>` : "";
  return `<div class="sketch" aria-hidden="true">
<div class="sketch-steps">${steps}</div>
<div class="sketch-text"><p class="sketch-title">Task ${n}: ${esc(task.title)}</p>${goal}</div>${check}
<pre class="sketch-term">${ansiHtml(box)}seed@VM:~$ <span class="cursor"></span></pre>
</div>`;
}

/** SEED's labs that WebSeed does not have, and why (spec 9, "Dropped"). */
const NOT_HERE: ReadonlyArray<readonly [string, string]> = [
  ["Buffer Overflow (Set-UID) and Return-to-libc", "they are 32-bit x86 labs, which SEED does not port to arm64."],
  ["Dirty COW", "it needs a vulnerable kernel, and the lab machine runs Linux 7.3."],
  ["Heartbleed", "it runs only on Ubuntu 12.04."],
  ["Meltdown and Spectre", "the emulated CPU has no speculative-execution side channel."],
  ["BGP, Morris Worm, DNS Infrastructure and DNSSEC", "they are built on SEED's Internet Emulator, with dozens of hosts."],
  ["DNS Remote (Kaminsky)", "the lab machine's BIND, a current one, no longer caches the spoofed records the attack needs, and no setting brings SEED's behaviour back."],
  ["Firewall VPN", "SEED has not published it; Firewall Evasion, which is here, replaced it."],
  ["Clickjacking (Elgg)", "SEED's is a README with no handout or files. The Clickjacking lab here is SEED's Cupcakes version."],
  ["Mobile and Blockchain", "they are outside WebSeed's scope."],
];

/** A lab has hints and answers (every task has a help file, or none does: src/lab/load.ts). */
const hasHelp = (lab: Lab) => lab.files.some((f) => f.path.startsWith("help/"));

/** A catalogue row's facts: its tasks, how many a Check tests, and whether it has hints and answers. */
export function labFacts(lab: Lab): string {
  const tasks = lab.manifest.tasks.length;
  const checks = lab.manifest.tasks.filter((t) => t.check).length;
  const parts = [`${tasks} ${tasks === 1 ? "task" : "tasks"}`, checks === 0 ? "no Checks" : `${checks} ${checks === 1 ? "Check" : "Checks"}`];
  if (hasHelp(lab)) parts.push("hints and answers");
  return parts.join(" · ");
}

/** The labs' measured first-visit downloads, said once (spec 8.1): the most, in whole MB, and the range, with how many labs and when. */
function firstVisit(downloads: Record<string, Download>): { detail: string } | null {
  const all = Object.values(downloads);
  if (all.length === 0) return null;
  const mb = all.map((d) => d.bytes / 1e6);
  const lo = Math.floor(Math.min(...mb));
  const hi = Math.ceil(Math.max(...mb));
  const date = all.map((d) => d.date).sort()[all.length - 1];
  const range = lo === hi ? `about ${hi} MB` : `${lo} to ${hi} MB`;
  const labs = all.length === 1 ? "one lab" : `${all.length} labs`;
  return {
    detail: `The first visit to a lab downloads its machine: ${range}, as measured on ${labs} on ${esc(date)}, and more once a web lab starts Firefox. Later visits use the browser's cache.`,
  };
}

const HOME_LINKS = (base: string, current = "") =>
  [
    ["#labs", "Labs"],
    ["#how", "How a lab works"],
    ["#need", "What you need"],
  ]
    .map(([href, name]) => `<a href="${base}${href}">${name}</a>`)
    .join("") + `<a href="/licenses.html"${current === "licences" ? ' aria-current="page"' : ""}>Licences</a>`;

/** What the home page takes from the build: the labs' measured first visits (site/measured.json), its own rules (site/pages.css and front.css, inlined after the stylesheet), the mark (site/logo.svg) and the small mark (site/favicon.svg). */
export interface HomeExtras {
  downloads?: Record<string, Download>;
  css?: string;
  mark?: string;
  icon?: string;
}

/** The home page. */
export function renderHome(labs: Lab[], styles: string[], extras: HomeExtras = {}): string {
  const { downloads = {}, css = "", mark = "", icon = "" } = extras;
  const byCategory = catalogue(labs);
  const groups = byCategory
    .map(({ c, labs: inCategory }) => {
      const items = inCategory
        .map((l) => {
          const m = l.manifest;
          const status = m.status === "faithful" ? "Same tasks as SEED." : "Adapted.";
          return `<li><a href="/labs/${esc(m.id)}/">${esc(m.title)}</a> <span class="status">${status}</span><span class="counts">${esc(labFacts(l))}</span></li>`;
        })
        .join("\n");
      return `<section class="category" aria-labelledby="cat-${c}">
<h3 id="cat-${c}">${CATEGORY_NAMES[c]}</h3>
<ul class="labs">
${items}
</ul>
</section>`;
    })
    .join("\n");
  const jump = byCategory.map(({ c, labs: l }) => `<a href="#cat-${c}">${CATEGORY_NAMES[c]} <span>${l.length}</span></a>`).join("");
  const absent = NOT_HERE.map(([name, why]) => `<li><strong>${esc(name)}</strong>: ${esc(why)}</li>`).join("\n");
  const size = firstVisit(downloads);
  const first = labs.find((l) => l.manifest.id === SKETCH_LAB) ?? labs[0];
  const example = first?.manifest.id ?? SKETCH_LAB;
  const withHelp = labs.filter(hasHelp).length;
  const start = first ? `\n<p class="start">New here? Start with <a href="/labs/${esc(example)}/">${esc(first.manifest.title.replace(/ Lab$/, ""))}</a>: it opens with the ideas you need${hasHelp(first) ? ", and has hints and answers" : ""}.</p>` : "";
  const body = `${siteBar(HOME_LINKS(""), icon)}
<main class="front">
<section class="hero" aria-labelledby="hero-title">
<div class="hero-text">
<h1 id="hero-title">${mark ? inlineMark(mark) : ""}<span>SEED Security Labs in your browser</span></h1>
<p class="lede">Hands-on security exercises from SEED Labs, by Wenliang Du, to work through at your own pace. Each lab starts a small Linux machine in the page, with its tools beside the instructions. You install nothing, and nothing you do is sent anywhere.</p>
<p class="cta"><a class="button" href="#labs">Choose a lab</a> <a href="#need">What you need</a></p>
<p class="req">For a laptop or desktop with 8 GB of memory and a recent Chrome, Edge, Firefox or Safari.</p>
<p class="support" id="support" hidden></p>
<script>${SUPPORT_CHECK}</script>
</div>
${labSketch(labs)}
</section>
<section class="how" id="how" aria-labelledby="how-title">
<h2 id="how-title">How a lab works</h2>
<dl>
<div><dt>Read</dt><dd>The instructions sit beside the machine, one step at a time: a short film and the concepts first, then each task.</dd></div>
<div><dt>Work</dt><dd>Terminals open on the lab's machines, with the tools and services the tasks use. Web labs add a Firefox window inside the machine.</dd></div>
<div><dt>Check</dt><dd>Check runs a test inside the machine and says the task passed, or gives a hint. A task without a Check, you mark done yourself. It is feedback for you, not a grade.</dd></div>
<div><dt>Get unstuck</dt><dd>${withHelp > 0 ? `In ${withHelp === 1 ? "one lab" : `${withHelp} labs`} so far, a stuck task offers hints, then a full worked answer, one at a time. You can hide them again and try the task fresh.` : "Each task links to the part of the concepts it uses."}</dd></div>
</dl>
</section>
<section class="need" id="need" aria-labelledby="need-title">
<h2 id="need-title">What you need</h2>
<ul>
<li>A laptop or desktop with 8 GB of memory or more. The labs are not made for a phone or tablet.</li>
<li>Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later: earlier versions cannot run the lab machine.</li>
${size ? `<li>${size.detail}</li>\n` : ""}<li>A normal window, not a private one: the browser deletes a lab's files once its private windows close. If you use one, Export before you close it.</li>
</ul>
</section>
<section class="catalogue" id="labs" aria-labelledby="labs-title">
<h2 id="labs-title">Labs</h2>
<p>${labs.length} of SEED's labs in four areas. Each says how many tasks it has, how many a Check can test, and whether it keeps SEED's tasks or adapts them.</p>${start}
<nav class="jump" aria-label="Lab areas">${jump}</nav>
<div class="categories">
${groups}
</div>
<details class="absent">
<summary>SEED labs that are not here, and why</summary>
<ul>
${absent}
</ul>
</details>
</section>
<section class="yours" aria-labelledby="yours-title">
<h2 id="yours-title">Your work stays with you</h2>
<p>The lab machine runs on your own computer and has no Internet connection. Each lab keeps your files, Check results and the help you opened in this browser, so you can close the tab and carry on later; Reset lab starts again. Export downloads a copy of your files, shell history, terminal transcripts and Check results. WebSeed's <a href="${REPO}">source code is public</a>.</p>
</section>
<section class="teach" aria-labelledby="teach-title">
<h2 id="teach-title">Teaching with it</h2>
<ul>
<li>Show a lab in a lecture or a demo from its link, such as <a href="/labs/${esc(example)}/"><code>/labs/${esc(example)}/</code></a>: there is no VM image, no server and no account.</li>
<li>A lab marked "Same tasks as SEED" keeps SEED's tasks, so SEED's handout and your notes for it still fit. An adapted lab's notes say what differs.</li>
<li>Labs with hints and answers show a full worked answer to anyone who asks for it.</li>
</ul>
<p>WebSeed is for learning: Checks and answers help students judge their own work, and prove nothing, as SEED's labs and their answers are public. It does not connect to a learning management system.</p>
<p class="cta"><a class="button" href="#labs">Choose a lab</a></p>
</section>
</main>
<footer class="site-foot">
<p>The labs are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du, under CC BY-NC-SA 4.0. The lab machine is <a href="https://github.com/pithings/unkernel">unkernel</a>'s Linux, running in WebAssembly. See the <a href="/licenses.html">licences</a>.</p>
</footer>`;
  return page({ title: "WebSeed: SEED labs in your browser", styles, head: css ? `<style>${css}</style>` : "", bodyClass: "front", body });
}

/** The self-hosted fonts of the styles other than Classic, each with its licence (site/fonts). */
export const FONTS = [
  { name: "Chakra Petch", dir: "chakra-petch", style: "Cyberpunk" },
  { name: "Cinzel", dir: "cinzel", style: "Steampunk" },
  { name: "Jost", dir: "jost", style: "Atompunk" },
] as const;

/** The licences page; `css` is its own rules (site/pages.css), inlined after the stylesheet, and `icon` the small mark (site/favicon.svg). */
export function renderLicenses(styles: string[], links: LicenseLinks, css = "", icon = ""): string {
  const { sdk, wterm, wland } = links;
  const fonts = FONTS.map((f) => `<li>${esc(f.name)} (${f.style}): <a href="/fonts/${f.dir}/OFL.txt">${esc(f.name)}'s OFL.txt</a>.</li>`).join("\n");
  const body = `${siteBar(HOME_LINKS("/", "licences"), icon)}
<main class="prose">
<h1>Licences</h1>
<p>WebSeed's own code is under the <a href="${REPO}/blob/main/LICENSE">MIT licence</a>; its source is at <a href="${REPO}">github.com/webseed-labs</a>.</p>
<h2>Labs</h2>
<p>The lab instructions and files are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du and keep their licence, <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. Each lab page links to the lab it adapts. This site is non-commercial.</p>
<h2>Lab films</h2>
<p>Each lab opens with a short film, drawn and narrated from its instructions and under their licence, CC BY-NC-SA 4.0. The films' source is in the repository's <a href="${REPO}/tree/main/videos">videos directory</a>.</p>
<ul>
<li>Music: "Easy Lemon" Kevin MacLeod (<a href="https://incompetech.com/">incompetech.com</a>), licensed under Creative Commons: By Attribution 4.0 License, <a href="https://creativecommons.org/licenses/by/4.0/">creativecommons.org/licenses/by/4.0</a>.</li>
<li>Sound effects: Kenney's <a href="https://kenney.nl/assets/interface-sounds">Interface Sounds</a> and <a href="https://kenney.nl/assets/rpg-audio">RPG Audio</a>, under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>.</li>
<li>The narration is a synthetic voice, Microsoft's Andrew (Multilingual) neural voice.</li>
</ul>
<h2>The lab machine</h2>
<ul>
<li>unkernel ${esc(sdk.version)}, under MIT and GPL-2.0: <a href="${esc(sdk.dir)}LICENSE">unkernel's LICENSE</a>, <a href="${esc(sdk.dir)}LICENSE-MIT">unkernel's LICENSE-MIT</a> and <a href="${esc(sdk.dir)}THIRD-PARTY.md">unkernel's third-party notices</a>.</li>
<li>The disk holds Debian 13 packages, each under its own licence. Inside the lab machine, <code>/usr/share/doc/PACKAGE/copyright</code> gives each package's terms.</li>
<li>The terminal is <a href="https://wterm.dev/">wterm</a> ${esc(wterm.version)}, under the Apache License 2.0: <a href="${esc(wterm.dir)}LICENSE">wterm's LICENSE</a>.</li>
<li>Web labs show the lab machine's Firefox through <a href="https://github.com/pithings/wland">wland</a> ${esc(wland.version)}. Its compositor, <code>wland.wasm</code>, is under the Mozilla Public License 2.0, and its source is at <a href="https://github.com/pithings/wland">github.com/pithings/wland</a>. Its JavaScript is under the MIT licence. Both texts: <a href="${esc(wland.dir)}LICENSE">wland's LICENSE</a>.</li>
</ul>
<h2>Fonts</h2>
<p>The Classic style uses your computer's own fonts. The other styles use these fonts, served from this site and downloaded only when you pick the style, under the SIL Open Font License 1.1:</p>
<ul>
${fonts}
</ul>
</main>
<footer class="site-foot">
<p><a href="/">Back to the labs</a> · <a href="${REPO}">Source on GitHub</a></p>
</footer>`;
  return page({ title: "Licences · WebSeed", styles, head: css ? `<style>${css}</style>` : "", bodyClass: "licences", body });
}
