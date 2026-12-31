// WebSeed's pages as static HTML (spec 8): the home page, one page per lab
// and the licences, in each of the site's languages (Chinese site spec): English's
// at /, Chinese's at /zh/. Pure: site/build.ts passes everything in. Task text is
// Markdown rendered here, at build time, so the instructions read without
// JavaScript.
import { isGuided, type Lab } from "../src/lab/load.ts";
import { LANGS, type Lang } from "../src/lab/locale.ts";
import type { Category } from "../src/lab/manifest.ts";
import { CONFIG_ID, scriptJson, type PageConfig } from "./client/config.ts";
import { LANG_HEAD } from "./client/langs.ts";
import { MSG, SUPPORT } from "./client/messages.ts";
import { MSG as MSG_ZH, SUPPORT as SUPPORT_ZH } from "./client/messages.zh.ts";
import { SPLIT_HEAD } from "./client/split.ts";
import { STYLE_HEAD, STYLES } from "./client/styles.ts";
import { supportCheck } from "./client/support.ts";
import { welcomeBanner } from "./client/welcome.ts";
import { esc } from "./markdown.ts";
import { langBase, renderInstructions, type Film, type NextLab } from "./instructions.ts";
import { pageWordsFor } from "./pages-words.ts";
import { wordsFor } from "./words.ts";

export { esc };

/** Text for an element's content: only what would start markup is escaped, so words keep their apostrophes. */
const text = (s: string) => s.replace(/[&<>]/g, (c) => esc(c));

export interface PageAssets {
  /** Stylesheet URLs, in order. */
  styles: string[];
  /** Liquid Glass's refraction module's URL (site/client/glass.ts). */
  glass: string;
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

/** Each language's tag, for <html lang> and the language menu's links. */
export const HTML_LANG: Record<Lang, string> = { en: "en-AU", zh: "zh-CN" };
/** Each language's name, in itself. */
const LANG_NAMES: Record<Lang, string> = { en: "English", zh: "中文" };

/** `path`, a page's address in English (such as "/labs/arp/"), in `lang`. */
export const pathIn = (lang: Lang, path: string): string => langBase(lang) + path.slice(1);

/**
 * A page in `lang`; `path` is its address in English, given when the page is in every language, which LANG_HEAD then switches between.
 * `area` is a lab's, whose colour the page takes (style.css, [data-area]).
 */
function page(o: { title: string; styles: string[]; glass?: string; head?: string; bodyClass: string; body: string; lang: Lang; path: string; area?: Category }): string {
  const links = o.styles.map((href) => `<link rel="stylesheet" href="${esc(href)}">`).join("\n");
  // Last, after a lab page's import map, which must come before any module script.
  const glass = o.glass ? `\n<script type="module" src="${esc(o.glass)}"></script>` : "";
  return `<!doctype html>
<html lang="${HTML_LANG[o.lang]}"${o.area ? ` data-area="${o.area}"` : ""}>
<head>
<meta charset="utf-8">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<meta name="color-scheme" content="light dark">
<title>${esc(o.title)}</title>
<script>${STYLE_HEAD};${LANG_HEAD}</script>
${links}
${o.head ?? ""}${glass}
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
export function stylePicker(lang: Lang = "en"): string {
  const w = wordsFor(lang);
  const names = pageWordsFor(lang).styles;
  const options = STYLES.map(
    (s) => `<label><input type="radio" name="style" value="${s.id}"><span class="swatch" data-for="${s.id}" aria-hidden="true"></span>${esc(names[s.id] ?? s.name)}</label>`,
  ).join("\n");
  return `<div class="style-pick">
<button type="button" class="style-button" popovertarget="style-menu"><span class="swatch" aria-hidden="true"></span><span class="label">${esc(w.style)}</span></button>
<div class="style-menu" id="style-menu" popover>
<fieldset><legend>${esc(w.style)}</legend>
${options}
</fieldset>
</div>
</div>`;
}

/**
 * The language picker, beside the style picker and like it: a button that opens a menu, here of
 * links to this page in each language. A link works without JavaScript; with it, LANG_HEAD keeps the
 * pick for the next visit and carries the step shown. `path` is the page's address in English.
 */
export function langPicker(lang: Lang, path: string): string {
  const w = wordsFor(lang);
  const links = LANGS.map(
    (l) => `<a href="${esc(pathIn(l, path))}" lang="${HTML_LANG[l]}" data-lang="${l}"${l === lang ? ' aria-current="true"' : ""}>${LANG_NAMES[l]}</a>`,
  ).join("\n");
  return `<div class="lang-pick">
<button type="button" class="style-button" popovertarget="lang-menu" aria-label="${esc(w.languageIs(LANG_NAMES[lang]))}"><span class="lang-mark" aria-hidden="true">文A</span><span class="label">${LANG_NAMES[lang]}</span></button>
<div class="style-menu" id="lang-menu" popover>
<nav aria-label="${esc(w.language)}"><p aria-hidden="true">${esc(w.language)}</p>
${links}
</nav>
</div>
</div>`;
}

/** The home and licences pages' bar: WebSeed, the site's links and the pickers. `icon` is site/favicon.svg, inlined so that it takes the style's colours (site/pages.css). */
function siteBar(links: string, icon: string, lang: Lang, path: string): string {
  const mark = icon ? inlineMark(icon).replace('class="mark"', 'class="mark icon"').replace('width="64" height="64"', 'width="28" height="28"') : '<img src="/favicon.svg" alt="" width="28" height="28">';
  return `<header class="site-bar">
<a class="home" href="${langBase(lang)}">${mark}<span class="brand">WebSeed</span></a>
<nav aria-label="${esc(pageWordsFor(lang).siteNav)}">${links}</nav>
<div class="picks">${stylePicker(lang)}
${langPicker(lang, path)}</div>
</header>`;
}

/**
 * The page configuration for a lab, given the URLs the build chose. Only a web lab's names wland's wasm,
 * only a lab with help its help, and only a translated page with Check messages their file (checkText).
 */
export function labConfig(
  lab: Lab,
  urls: { bundle: string; disk: { url: string; sha256: string }; termWasm: string; build: string; wlandWasm: string; help?: string; checkText?: string },
): PageConfig {
  const m = lab.manifest;
  const { wlandWasm, help, checkText, ...rest } = urls;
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
    ...(checkText ? { checkText } : {}),
  };
}

/**
 * A web lab's Browser tab and its pane, hidden: the page shows the tab once it
 * has opened the terminals, and keeps it after them (site/client/terminals.ts).
 * The pane holds wland's container and a line saying how Firefox is doing.
 */
function browserTab(lang: Lang): { label: string; tab: string; pane: string } {
  const msg = lang === "zh" ? MSG_ZH : MSG;
  return {
    label: wordsFor(lang).terminalsAndBrowser,
    tab: `<span class="tab" role="presentation" hidden><button type="button" role="tab" id="tab-browser" aria-controls="pane-browser" aria-selected="false" tabindex="-1">${esc(msg.browser.tab)}</button></span>`,
    pane: `<div class="pane browser" id="pane-browser" role="tabpanel" aria-labelledby="tab-browser" hidden>
<div class="wl"></div>
<div class="firefox" role="status"><p>${esc(msg.browser.waiting)}</p><button type="button" hidden>${esc(msg.browser.start)}</button></div>
</div>`,
  };
}

/**
 * A lab's page. `download` is its measured first visit (site/measured.json), which the workspace
 * mentions while the machine starts; `next` is the lab its last step suggests (nextLabs); `film`
 * opens its first step. In a language other than English, `lab` is the lab in it (localize) and
 * `o.en` the lab in English, whose headings' anchors the page keeps.
 */
export function renderLabPage(
  lab: Lab,
  config: PageConfig,
  assets: PageAssets,
  download?: Download,
  next?: NextLab,
  film?: Film,
  o: { lang?: Lang; en?: Lab } = {},
): string {
  const lang = o.lang ?? "en";
  const w = wordsFor(lang);
  const base = langBase(lang);
  const m = lab.manifest;
  const browser = m.vm.browser ? browserTab(lang) : { label: w.terminals, tab: "", pane: "" };
  const preload = assets.preload.map((href) => `<link rel="modulepreload" href="${esc(href)}">`).join("\n");
  const head = `<script>${SPLIT_HEAD}</script>
<script type="importmap">${scriptJson({ imports: assets.importMap })}</script>
${preload}
<script type="application/json" id="${CONFIG_ID}">${scriptJson(config)}</script>
<script type="module" src="${esc(assets.app)}"></script>
<noscript><style>#state, #boot, #export, #reset, .skip { display: none; }</style></noscript>`;
  // Until the page's code runs, the top bar and the workspace say it is loading; the code then
  // shows the machine's progress in both (Ui.state), and the terminals take the workspace's place.
  const loading = esc(w.loading);
  const mb = download ? Math.ceil(download.bytes / 1e6) : null;
  const keys = `<p class="keys terminal" aria-hidden="true">${esc(w.keys.terminal)}</p>${m.vm.browser ? `<p class="keys browser" aria-hidden="true">${esc(w.keys.browser)}</p>` : ""}`;
  const body = `<a class="skip" href="#panes">${esc(w.skip)}</a>
<header class="bar">
<a class="home" href="${base}"><img src="/favicon.svg" alt="" width="24" height="24"><span class="brand">WebSeed</span></a>
<h1>${esc(m.title)}</h1>
<p class="state" id="state" role="status">${loading}</p>
<noscript><p class="state">${esc(w.needsJs)}</p></noscript>
<div class="actions">
${stylePicker(lang)}
${langPicker(lang, `/labs/${m.id}/`)}
<button type="button" id="pause" disabled hidden title="${esc(w.pauseTitle)}">${esc(w.pauseButton)}</button>
<button type="button" id="export" disabled>${esc(w.exportButton)}</button>
<button type="button" id="reset" disabled>${esc(w.resetButton)}</button>
</div>
</header>
<div class="banner" id="banner" role="alert" hidden></div>
<p class="notice phone">${esc(w.phone)}</p>
<main class="split">
<article class="instructions" id="instructions" aria-label="${esc(w.instructions)}">
${renderInstructions(lab, next, film, { lang, en: o.en })}
</article>
<div class="divider" id="divider"></div>
<section class="workspace" aria-label="${esc(w.workspace)}">
<div class="tabs" id="tabs" role="tablist" aria-label="${esc(browser.label)}">${browser.tab}${keys}</div>
<div class="panes" id="panes" tabindex="-1">
<div class="boot" id="boot"><p id="boot-text">${loading}</p><progress id="boot-bar" aria-labelledby="boot-text"></progress><p class="boot-note">${esc(w.bootNote(mb))}</p></div>
<noscript><p class="needs" id="needs">${w.needs(`${base}#need`)}</p></noscript>${browser.pane ? `\n${browser.pane}` : ""}
</div>
<a class="skip back" href="#instructions">${esc(w.back)}</a>
</section>
</main>`;
  return page({ title: `${m.title} · WebSeed`, styles: assets.styles, glass: assets.glass, head, bodyClass: "lab", body, lang, path: `/labs/${m.id}/`, area: m.category });
}

const CATEGORIES: Category[] = ["crypto", "software", "network", "web"];

/** The labs in the home page's catalogue order (by area, then title): in English, the order every language keeps. */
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

/**
 * What the sketch's terminal does as the page opens (front.css): a command of its lab's Task 3, and what it prints there,
 * `new.bmp` being pic_original.bmp encrypted with AES-128-CBC (site/ornaments/cbc.png: seedview's own sampling, 34 columns wide).
 */
const SKETCH_RUN = "seedview new.bmp";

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
 * terminal draws it 34 columns wide) above the prompt, where one of the task's commands runs. Drawn in the page's own style; hidden from assistive
 * technology, as it repeats what the lab page says.
 */
export function labSketch(labs: Lab[], lang: Lang = "en", banner = welcomeBanner): string {
  const lab = labs.find((l) => l.manifest.id === SKETCH_LAB) ?? labs[0];
  if (!lab) return "";
  const w = wordsFor(lang);
  const m = lab.manifest;
  const task = m.tasks.find((t) => t.check) ?? m.tasks[0]!;
  const n = Number(task.id);
  const labels = [...(isGuided(lab) ? [w.steps.concepts, w.steps.environment] : [w.steps.introduction]), ...m.tasks.map((t) => String(Number(t.id)))];
  const steps = labels.map((s) => `<span${s === String(n) ? ' class="on"' : ""}>${esc(s)}</span>`).join("");
  const term = m.terminals[0]!;
  const box = banner({ title: m.title, label: term.label, lines: (term.welcome ?? []).slice(0, 1), cols: 34 });
  const goal = task.goal ? `<p>${esc(task.goal)}</p>` : "";
  const check = task.check ? `\n<div class="sketch-check"><span>${esc(w.checkTask(n))}</span></div>` : "";
  const run = m.id === SKETCH_LAB ? `seed@VM:~/lab$ <span class="typed">${esc(SKETCH_RUN)}</span>\n<span class="pic"></span>\n<span class="then">seed@VM:~/lab$ </span>` : "seed@VM:~$ ";
  return `<div class="sketch" aria-hidden="true">
<div class="sketch-steps">${steps}</div>
<div class="sketch-text"><p class="sketch-title">${esc(w.task(n, task.title))}</p>${goal}</div>${check}
<pre class="sketch-term">${ansiHtml(box)}${run}<span class="cursor"></span></pre>
</div>`;
}

/** A lab has hints and answers (every task has a help file, or none does: src/lab/load.ts). */
const hasHelp = (lab: Lab) => lab.files.some((f) => f.path.startsWith("help/"));

/** A catalogue row's facts: its tasks, how many a Check tests, and whether it has hints and answers. */
export function labFacts(lab: Lab, lang: Lang = "en"): string {
  return pageWordsFor(lang).facts(lab.manifest.tasks.length, lab.manifest.tasks.filter((t) => t.check).length, hasHelp(lab));
}

/** The labs' measured first-visit downloads, said once (spec 8.1): the most, in whole MB, and the range, with how many labs and when. */
function firstVisit(downloads: Record<string, Download>, lang: Lang): string | null {
  const all = Object.values(downloads);
  if (all.length === 0) return null;
  const mb = all.map((d) => d.bytes / 1e6);
  const date = all.map((d) => d.date).sort()[all.length - 1];
  return pageWordsFor(lang).need.firstVisit(Math.floor(Math.min(...mb)), Math.ceil(Math.max(...mb)), all.length, esc(date));
}

/** The site bar's links; `base` prefixes the home page's sections (none on the home page itself). */
const HOME_LINKS = (lang: Lang, base: string, current = "") => {
  const l = pageWordsFor(lang).links;
  return (
    [
      ["#labs", l.labs],
      ["#how", l.how],
      ["#need", l.need],
    ]
      .map(([href, name]) => `<a href="${base}${href}">${esc(name)}</a>`)
      .join("") + `<a href="${langBase(lang)}licenses.html"${current === "licences" ? ' aria-current="page"' : ""}>${esc(l.licences)}</a>`
  );
};

/**
 * What the home page takes from the build: the labs' measured first visits (site/measured.json), its own rules (site/pages.css and
 * front.css, inlined after the stylesheet), the mark (site/logo.svg), the small mark (site/favicon.svg), its language, and in a
 * language other than English, the labs in English (`en`), whose order the catalogue keeps, and the welcome box as that
 * language's pages draw it (`banner`: site/client/welcome.ts built with the language's lang.ts).
 */
export interface HomeExtras {
  /** Liquid Glass's refraction module's URL. */
  glass?: string;
  downloads?: Record<string, Download>;
  css?: string;
  mark?: string;
  icon?: string;
  lang?: Lang;
  en?: Lab[];
  banner?: typeof welcomeBanner;
}

/** The home page. */
export function renderHome(labs: Lab[], styles: string[], extras: HomeExtras = {}): string {
  const { glass, downloads = {}, css = "", mark = "", icon = "", lang = "en" } = extras;
  const pw = pageWordsFor(lang);
  const base = langBase(lang);
  const local = new Map(labs.map((l) => [l.manifest.id, l]));
  const byCategory = catalogue(extras.en ?? labs).map(({ c, labs: inCategory }) => ({ c, labs: inCategory.map((l) => local.get(l.manifest.id) ?? l) }));
  const groups = byCategory
    .map(({ c, labs: inCategory }) => {
      const items = inCategory
        .map((l) => {
          const m = l.manifest;
          return `<li><a href="${base}labs/${esc(m.id)}/">${esc(m.title)}</a> <span class="status">${text(pw.status[m.status === "faithful" ? "faithful" : "adapted"])}</span><span class="counts">${esc(labFacts(l, lang))}</span></li>`;
        })
        .join("\n");
      return `<section class="category" data-area="${c}" aria-labelledby="cat-${c}">
<h3 id="cat-${c}">${text(pw.categories[c])}</h3>
<ul class="labs">
${items}
</ul>
</section>`;
    })
    .join("\n");
  const jump = byCategory.map(({ c, labs: l }) => `<a href="#cat-${c}" data-area="${c}">${text(pw.categories[c])} <span>${l.length}</span></a>`).join("");
  const absent = pw.notHere.map(([name, why]) => `<li><strong>${esc(name)}</strong>${pw.notHereJoin}${esc(why)}</li>`).join("\n");
  const size = firstVisit(downloads, lang);
  const first = labs.find((l) => l.manifest.id === SKETCH_LAB) ?? labs[0];
  const example = first?.manifest.id ?? SKETCH_LAB;
  const withHelp = labs.filter(hasHelp).length;
  const start = first
    ? `\n<p class="start">${pw.catalogue.start(`<a href="${base}labs/${esc(example)}/">${text(pw.catalogue.startTitle(first.manifest.title))}</a>`, hasHelp(first))}</p>`
    : "";
  const dd = ([dt, t]: readonly string[]) => `<div><dt>${text(dt)}</dt><dd>${text(t)}</dd></div>`;
  const body = `${siteBar(HOME_LINKS(lang, ""), icon, lang, "/")}
<main class="front">
<section class="hero" aria-labelledby="hero-title">
<div class="hero-text">
<h1 id="hero-title">${mark ? inlineMark(mark) : ""}<span>${text(pw.heroTitle)}</span></h1>
<p class="lede">${text(pw.lede)}</p>
<p class="cta"><a class="button" href="#labs">${text(pw.choose)}</a> <a href="#need">${text(pw.links.need)}</a></p>
<p class="req">${text(pw.req)}</p>
<p class="support" id="support" hidden></p>
<script>${supportCheck(lang === "zh" ? SUPPORT_ZH : SUPPORT)}</script>
</div>
${labSketch(labs, lang, extras.banner)}
</section>
<section class="how" id="how" aria-labelledby="how-title">
<h2 id="how-title">${text(pw.links.how)}</h2>
<dl>
${dd(pw.how.read)}
${dd(pw.how.work)}
${dd(pw.how.check)}
${dd([pw.how.unstuck, pw.how.unstuckText(withHelp)])}
</dl>
</section>
<section class="need" id="need" aria-labelledby="need-title">
<h2 id="need-title">${text(pw.links.need)}</h2>
<ul>
<li>${text(pw.need.memory)}</li>
<li>${text(pw.need.browsers)}</li>
${size ? `<li>${size}</li>\n` : ""}<li>${text(pw.need.window)}</li>
</ul>
</section>
<section class="catalogue" id="labs" aria-labelledby="labs-title">
<h2 id="labs-title">${text(pw.links.labs)}</h2>
<p>${text(pw.catalogue.intro(labs.length))}</p>${start}
<nav class="jump" aria-label="${esc(pw.catalogue.areas)}">${jump}</nav>
<div class="categories">
${groups}
</div>
<details class="absent">
<summary>${text(pw.catalogue.absent)}</summary>
<ul>
${absent}
</ul>
</details>
</section>
<section class="yours" aria-labelledby="yours-title">
<h2 id="yours-title">${text(pw.yours.title)}</h2>
<p>${pw.yours.text}</p>
</section>
<section class="teach" aria-labelledby="teach-title">
<h2 id="teach-title">${text(pw.teach.title)}</h2>
<ul>
${pw.teach
  .items(`<a href="${base}labs/${esc(example)}/"><code>${base}labs/${esc(example)}/</code></a>`)
  .map((i) => `<li>${i}</li>`)
  .join("\n")}
</ul>
<p>${text(pw.teach.text)}</p>
<p class="cta"><a class="button" href="#labs">${text(pw.choose)}</a></p>
</section>
</main>
<footer class="site-foot">
<p>${pw.foot(`${base}licenses.html`)}</p>
</footer>`;
  return page({ title: pw.homeTitle, styles, glass, head: css ? `<style>${css}</style>` : "", bodyClass: "front", body, lang, path: "/" });
}

/** The self-hosted fonts of the styles other than Classic, each with its licence (site/fonts). */
export const FONTS = [
  { name: "Chakra Petch", dir: "chakra-petch", style: "Cyberpunk" },
  { name: "Cinzel", dir: "cinzel", style: "Steampunk" },
  { name: "Jost", dir: "jost", style: "Atompunk" },
] as const;

/** The licences page; `css` is its own rules (site/pages.css), inlined after the stylesheet, `icon` the small mark (site/favicon.svg), `glass` the refraction module's URL. */
export function renderLicenses(styles: string[], links: LicenseLinks, css = "", icon = "", lang: Lang = "en", glass?: string): string {
  const { sdk, wterm, wland } = links;
  const pw = pageWordsFor(lang);
  const t = pw.licences;
  const base = langBase(lang);
  const fonts = FONTS.map((f) => `<li>${t.font(esc(f.name), esc(pw.styles[f.style.toLowerCase()] ?? f.style), `/fonts/${f.dir}/OFL.txt`)}</li>`).join("\n");
  const body = `${siteBar(HOME_LINKS(lang, base, "licences"), icon, lang, "/licenses.html")}
<main class="prose">
<h1>${text(t.title)}</h1>
<p>${t.own}</p>
<p>${t.glass}</p>
<h2>${text(t.labs)}</h2>
<p>${t.labsText}</p>
<h2>${text(t.films)}</h2>
<p>${t.filmsText}</p>
<ul>
${t.filmItems.map((i) => `<li>${i}</li>`).join("\n")}
</ul>
<h2>${text(t.machine)}</h2>
<ul>
<li>${t.sdk(esc(sdk.version), esc(sdk.dir))}</li>
<li>${t.disk}</li>
<li>${t.wterm(esc(wterm.version), esc(wterm.dir))}</li>
<li>${t.wland(esc(wland.version), esc(wland.dir))}</li>
</ul>
<h2>${text(t.fonts)}</h2>
<p>${text(t.fontsText)}</p>
<ul>
${fonts}
</ul>
</main>
<footer class="site-foot">
<p>${t.foot(base)}</p>
</footer>`;
  return page({ title: t.pageTitle, styles, glass, head: css ? `<style>${css}</style>` : "", bodyClass: "licences", body, lang, path: "/licenses.html" });
}
