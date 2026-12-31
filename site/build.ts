// Builds WebSeed's static site (spec 4 and 8):
// - the home, lab and licence pages;
// - each lab's bundle;
// - each lab's film and its poster, from videos/ (videos/README.md);
// - the disk, named by its sha256;
// - the unkernel SDK, the terminal and wland's wasm;
// - the client, split so that only web labs load the Browser tab's code;
// - each page again in Chinese, under /zh/, with a client of its own (Chinese site spec).
// Lab programs are built in the guest first when they are stale
// (buildPrebuilt), which boots unkernel under Node.
// Usage: node site/build.ts [--labs DIR] [--out DIR]
import { createHash } from "node:crypto";
import { closeSync, constants, copyFileSync, createReadStream, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { build, transform, type Plugin } from "esbuild";
import { makeBundle } from "../src/lab/bundle.ts";
import { LABS_DIR, loadLabs, type Lab } from "../src/lab/load.ts";
import { checkTexts, hasLang, localeProblems, localize, TRANSLATIONS, type Lang } from "../src/lab/locale.ts";
import { OUT, ROOT, diskPath } from "../src/paths.ts";
import { buildPrebuilt, prebuiltFiles } from "../src/vm/lab.ts";
import { renderHelp } from "./help.ts";
import { mp4Seconds } from "./film.ts";
import type { welcomeBanner } from "./client/welcome.ts";
import { langBase, type Film } from "./instructions.ts";
import { labConfig, nextLabs, renderHome, renderLabPage, renderLicenses, type Download, type PageAssets } from "./render.ts";

export interface SiteManifest {
  /** Identifies this build (a hash of every hashed name below). */
  build: string;
  disk: { url: string; sha256: string; size: number };
  sdk: { version: string; dir: string };
  wterm: { version: string; dir: string };
  app: string;
  /** Chunks the client imports statically: every lab page loads them. */
  appChunks: string[];
  /** The Browser tab's chunks (browser.ts and wland's JavaScript): only web lab pages load them. */
  browserChunks: string[];
  wland: { version: string; dir: string };
  /** wland's compositor, loaded by the Browser tab. */
  wlandWasm: string;
  style: string;
  /** Liquid Glass's refraction (site/client/glass.ts), which every page loads. */
  glass: string;
  labs: Record<string, { page: string; bundle: string; help?: string; film?: string; zh: { page: string; help?: string; checks?: string; film?: string } }>;
  /** The Chinese pages' client, built as `app` is with the Chinese words (site/client/*.zh.ts). */
  zh: Pick<SiteManifest, "app" | "appChunks" | "browserChunks">;
}

const SITE = join(ROOT, "site");
const MODULES = join(ROOT, "node_modules");
/** SDK files the page never loads (Node and CLI only). */
const SDK_SKIP = new Set(["node.mjs", "cli-imports.mjs"]);

const hash = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex").slice(0, 12);
const version = (pkg: string) => (JSON.parse(readFileSync(join(MODULES, pkg, "package.json"), "utf8")) as { version: string }).version;

function sha256File(path: string): Promise<string> {
  return new Promise((done, fail) => {
    const h = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => h.update(chunk))
      .on("end", () => done(h.digest("hex")))
      .on("error", fail);
  });
}

/** A stylesheet in site/, minified for the browsers WebSeed supports. */
async function minifyCss(name: string): Promise<string> {
  const { code } = await transform(readFileSync(join(SITE, name), "utf8"), { loader: "css", minify: true, target: ["chrome137", "edge137", "firefox153", "safari27"] });
  return code;
}

/** Writes `data` at `path` under `out`; returns its URL path. */
function emit(out: string, path: string, data: string | Uint8Array): string {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  return `/${path}`;
}

function copy(from: string, out: string, path: string): void {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  copyFileSync(from, join(out, path), constants.COPYFILE_FICLONE);
}

/**
 * A lab's film, videos/<id>.mp4 with its poster videos/<id>.webp (in Chinese, videos/zh/'s), under
 * hashed names beside the lab's bundle; undefined when the lab has none.
 */
function copyFilm(videos: string, out: string, id: string, lang: Lang = "en"): Film | undefined {
  const dir = lang === "en" ? videos : join(videos, lang);
  const name = (ext: string) => `videos/${lang === "en" ? "" : `${lang}/`}${id}.${ext}`;
  const mp4 = join(dir, `${id}.mp4`);
  if (!existsSync(mp4)) return undefined;
  const webp = join(dir, `${id}.webp`);
  if (!existsSync(webp)) throw new Error(`${name("mp4")} has no poster: ${name("webp")}`);
  const video = readFileSync(mp4);
  const poster = readFileSync(webp);
  return {
    video: emit(out, `labs/${id}/film-${hash(video)}.mp4`, video),
    poster: emit(out, `labs/${id}/film-${hash(poster)}.webp`, poster),
    seconds: mp4Seconds(video, name("mp4")),
  };
}

/** The size of the disk's pieces (site/sw.js): the SDK's range requests stay within 4 MiB blocks. */
export const DISK_PIECE_BYTES = 4 * 1024 * 1024;

/**
 * The disk, checked against disk.json and named by its sha256 (spec 5.3), in pieces:
 * disk/seed-<id>/0, 1, ... and index.json ({ size, piece }). Its URL, /disk/seed-<id>.erofs,
 * is not a file: the service worker answers it from the pieces (site/sw.js says why).
 */
async function copyDisk(out: string): Promise<SiteManifest["disk"]> {
  const disk = diskPath();
  const meta = JSON.parse(readFileSync(join(dirname(disk), "disk.json"), "utf8")) as { sha256: string };
  const sha256 = await sha256File(disk);
  if (sha256 !== meta.sha256) {
    throw new Error(`${disk} does not match disk.json (sha256 ${sha256}, expected ${meta.sha256}): rebuild it, or download the matching release`);
  }
  const id = `seed-${sha256.slice(0, 16)}`;
  const dir = join(out, "disk", id);
  mkdirSync(dir, { recursive: true });
  const size = statSync(disk).size;
  const buf = Buffer.alloc(DISK_PIECE_BYTES);
  const fd = openSync(disk, "r");
  try {
    for (let n = 0; n * DISK_PIECE_BYTES < size; n++) {
      const len = Math.min(DISK_PIECE_BYTES, size - n * DISK_PIECE_BYTES);
      let got = 0;
      while (got < len) {
        const r = readSync(fd, buf, got, len - got, n * DISK_PIECE_BYTES + got);
        if (r === 0) throw new Error(`${disk} ended early`);
        got += r;
      }
      writeFileSync(join(dir, String(n)), buf.subarray(0, len));
    }
  } finally {
    closeSync(fd);
  }
  writeFileSync(join(dir, "index.json"), JSON.stringify({ size, piece: DISK_PIECE_BYTES }));
  return { url: `/disk/${id}.erofs`, sha256, size };
}

/** unkernel's browser files, as published, under /sdk/<version>/. */
function copySdk(out: string): SiteManifest["sdk"] {
  const v = version("unkernel");
  const dir = `sdk/${v}/`;
  const src = join(MODULES, "unkernel");
  const chunks = readdirSync(join(src, "dist", "_chunks")).filter((f) => f.endsWith(".mjs") && !SDK_SKIP.has(f));
  for (const f of ["web.mjs", "unkernel.wasm", "virgl.mjs", "virgl.wasm", "kwvk-naga.wasm", ...chunks.map((c) => `_chunks/${c}`)]) {
    copy(join(src, "dist", f), out, `${dir}${f}`);
  }
  for (const f of ["LICENSE", "LICENSE-MIT", "THIRD-PARTY.md"]) copy(join(src, f), out, `${dir}${f}`);
  return { version: v, dir: `/${dir}` };
}

/** The terminal as one module (plus chunks it loads only when asked), its stylesheet and its wasm. */
async function buildWterm(out: string): Promise<SiteManifest["wterm"]> {
  const v = version("@wterm/dom");
  const dir = `vendor/wterm-${v}/`;
  await build({
    entryPoints: { wterm: join(SITE, "vendor", "wterm.ts") },
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2022",
    outdir: join(out, dir),
    chunkNames: "chunk-[hash]",
    logLevel: "warning",
  });
  copy(join(MODULES, "@wterm", "core", "wasm", "wterm.wasm"), out, `${dir}wterm.wasm`);
  copy(join(MODULES, "@wterm", "dom", "src", "terminal.css"), out, `${dir}wterm.css`);
  copy(join(MODULES, "@wterm", "dom", "LICENSE"), out, `${dir}LICENSE`);
  return { version: v, dir: `/${dir}` };
}

/** The client's modules that have a twin in each other language (site/client/messages.zh.ts and the like). */
const TWINS = /^\.\/(messages|messages-later|lang)\.ts$/;

/** Builds the client in `lang`: its modules with a twin import the twin instead. */
const langPlugin = (lang: Lang): Plugin => ({
  name: "webseed-lang",
  setup(b) {
    b.onResolve({ filter: TWINS }, (args) =>
      args.resolveDir === join(SITE, "client") ? { path: join(args.resolveDir, args.path.replace(/\.ts$/, `.${lang}.ts`)) } : undefined,
    );
  },
});

/** The terminal's welcome box as `lang`'s pages draw it (its lang.ts decides how text is measured), for the home page's sketch. */
export async function bannerIn(lang: Lang): Promise<typeof welcomeBanner> {
  const result = await build({
    stdin: { contents: 'export { welcomeBanner } from "./welcome.ts";', resolveDir: join(SITE, "client"), loader: "ts" },
    bundle: true,
    format: "esm",
    platform: "neutral",
    write: false,
    plugins: [langPlugin(lang)],
    logLevel: "warning",
  });
  const mod = (await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString("base64")}`)) as { welcomeBanner: typeof welcomeBanner };
  return mod.welcomeBanner;
}

/**
 * The client, with the SDK and the terminal left to the import map: the entry
 * (app-<sha256-12>.js), the chunks it imports statically, and the Browser tab's
 * chunks, which boot.ts imports dynamically for web labs only (spec 8.4). In a
 * language other than English, its words and Check messages are that language's.
 */
async function buildApp(out: string, lang: Lang = "en"): Promise<Pick<SiteManifest, "app" | "appChunks" | "browserChunks">> {
  const result = await build({
    plugins: lang === "en" ? [] : [langPlugin(lang)],
    absWorkingDir: ROOT,
    entryPoints: { app: join(SITE, "client", "boot.ts") },
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2022",
    // Module scripts are UTF-8: Chinese words as themselves, not \u escapes, which take twice the bytes.
    ...(lang === "en" ? {} : { charset: "utf8" as const }),
    external: ["unkernel/web", "@wterm/dom"],
    loader: { ".sh": "text" },
    write: false,
    outdir: out,
    entryNames: "[name]",
    chunkNames: "chunk-[name]-[hash]",
    metafile: true,
    logLevel: "warning",
  });
  // The metafile names inputs and outputs relative to absWorkingDir.
  const key = (path: string) => relative(ROOT, path).split(sep).join("/");
  const outputs = result.metafile.outputs;
  const outputOf = (entry: string) => {
    const k = Object.keys(outputs).find((o) => outputs[o].entryPoint === key(join(SITE, "client", entry)));
    if (!k) throw new Error(`the client's build has no output for ${entry}`);
    return k;
  };
  const entry = outputOf("boot.ts");
  const browser = outputOf("browser.ts");
  const closure = (k: string, seen = new Set<string>()): Set<string> => {
    for (const i of outputs[k].imports) {
      if (i.kind === "import-statement" && !i.external && !seen.has(i.path)) {
        seen.add(i.path);
        closure(i.path, seen);
      }
    }
    return seen;
  };
  const always = closure(entry);
  const lazy = [browser, ...closure(browser)].filter((k) => k !== entry && !always.has(k));
  const url = (k: string) => `/${relative(out, join(ROOT, k)).split(sep).join("/")}`;
  let app = "";
  for (const f of result.outputFiles) {
    // Nothing imports the entry, so it can take a name of its own.
    if (key(f.path) === entry) app = emit(out, `app-${hash(f.contents)}.js`, f.contents);
    else emit(out, relative(out, f.path), f.contents);
  }
  return { app, appChunks: [...always].map(url), browserChunks: lazy.map(url) };
}

/** wland's compositor, named by its sha256, and its licence (MPL-2.0 for the wasm, MIT for the JavaScript). */
/** Liquid Glass's refraction, on its own, for every page: glass-<sha256-12>.js. */
async function buildGlass(out: string): Promise<string> {
  const result = await build({
    entryPoints: [join(SITE, "client", "glass.ts")],
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2022",
    write: false,
    logLevel: "warning",
  });
  const js = result.outputFiles[0].contents;
  return emit(out, `glass-${hash(js)}.js`, js);
}

function copyWland(out: string): Pick<SiteManifest, "wland" | "wlandWasm"> {
  const v = version("wland");
  const dir = `vendor/wland-${v}/`;
  copy(join(MODULES, "wland", "LICENSE"), out, `${dir}LICENSE`);
  const wasm = readFileSync(join(MODULES, "wland", "dist", "wland.wasm"));
  return { wland: { version: v, dir: `/${dir}` }, wlandWasm: emit(out, `wland-${hash(wasm)}.wasm`, wasm) };
}

function measured(): Record<string, Download> {
  const file = join(SITE, "measured.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, Download>) : {};
}

/** Refuses to empty anything but a directory under out/ or the temporary directory. */
function checkOut(out: string): void {
  const ok = [OUT, tmpdir()].some((base) => out.startsWith(resolve(base) + sep));
  if (!ok) throw new Error(`refusing to replace ${out}: the output must be under ${OUT} or ${tmpdir()}`);
}

/** `videos`: the lab films' directory, by default videos/ beside the labs' directory. */
export async function buildSite(o: { labsDir: string; out: string; videos?: string }): Promise<SiteManifest> {
  const out = resolve(o.out);
  checkOut(out);
  const labs = await loadLabs(o.labsDir);
  if (labs.length === 0) throw new Error(`no labs in ${o.labsDir}`);
  for (const lab of labs) await buildPrebuilt(lab);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const disk = await copyDisk(out);
  const sdk = copySdk(out);
  const wterm = await buildWterm(out);
  const { app, appChunks, browserChunks } = await buildApp(out);
  const zh = await buildApp(out, "zh");
  const { wland, wlandWasm } = copyWland(out);
  // The stylesheet without its comments and spaces: every page fetches it (spec 10's page-code budget).
  // The home and licences pages' own rules go into those pages alone (pages.css; the home page's front.css too).
  const css = await minifyCss("style.css");
  const pagesCss = await minifyCss("pages.css");
  const frontCss = pagesCss + (await minifyCss("front.css"));
  const style = emit(out, `style-${hash(css)}.css`, css);
  const glass = await buildGlass(out);
  copy(join(SITE, "sw.js"), out, "sw.js");
  copy(join(SITE, "logo.svg"), out, "logo.svg");
  copy(join(SITE, "favicon.svg"), out, "favicon.svg");
  // The licence of the code glass.ts adapts, which the licences page links.
  copy(join(SITE, "licenses", "liquid-glass-skill.txt"), out, "licenses/liquid-glass-skill.txt");
  // The styles' ornaments (style.css's masks and border image), fetched only where a style shows one, and the home page's picture.
  for (const file of readdirSync(join(SITE, "ornaments")).filter((f) => /\.(svg|png)$/.test(f))) copy(join(SITE, "ornaments", file), out, `ornaments/${file}`);
  // The styles' fonts and their licences (style.css's @font-face rules, the licences page).
  for (const dir of readdirSync(join(SITE, "fonts"), { withFileTypes: true }).filter((e) => e.isDirectory())) {
    for (const file of readdirSync(join(SITE, "fonts", dir.name)).filter((f) => /\.(woff2|txt)$/.test(f))) copy(join(SITE, "fonts", dir.name, file), out, `fonts/${dir.name}/${file}`);
  }

  const bundles = new Map<string, string>();
  for (const lab of labs) {
    const json = JSON.stringify(makeBundle(lab, prebuiltFiles(lab)));
    bundles.set(lab.manifest.id, emit(out, `labs/${lab.manifest.id}/bundle-${hash(json)}.json`, json));
  }
  // Each lab's hints and answers, which its page fetches when a student asks (hints and answers spec 4.1).
  // Each lab in each translation (src/lab/locale.ts): a lab not translated yet shows its English text there.
  const translated = new Map<Lang, Map<string, Lab>>();
  for (const lang of TRANSLATIONS) {
    const inLang = new Map<string, Lab>();
    for (const lab of labs) {
      if (!hasLang(lab, lang)) {
        inLang.set(lab.manifest.id, lab);
        continue;
      }
      const { errors } = localeProblems(lab, lang);
      if (errors.length) throw new Error(`${lab.manifest.id}'s ${lang} translation:\n  ${errors.join("\n  ")}`);
      inLang.set(lab.manifest.id, localize(lab, lang));
    }
    translated.set(lang, inLang);
  }
  const helps = new Map<string, string>();
  for (const [lang, inLang] of [["en", new Map(labs.map((l) => [l.manifest.id, l]))] as const, ...translated]) {
    for (const lab of inLang.values()) {
      const help = renderHelp(lab, lang);
      if (!help) continue;
      const json = JSON.stringify(help);
      helps.set(`${lang}:${lab.manifest.id}`, emit(out, `labs/${lab.manifest.id}/help-${hash(json)}.json`, json));
    }
  }
  // Each translation's Check messages, which its page fetches when it first shows a hint (site/client/lang.zh.ts).
  const checks = new Map<string, string>();
  for (const lang of TRANSLATIONS) {
    for (const lab of labs) {
      const texts = checkTexts(lab, lang);
      if (!texts.length) continue;
      const json = JSON.stringify(texts);
      checks.set(`${lang}:${lab.manifest.id}`, emit(out, `labs/${lab.manifest.id}/checks-${lang}-${hash(json)}.json`, json));
    }
  }
  const buildId = hash([disk.sha256, app, ...appChunks, ...browserChunks, zh.app, ...zh.appChunks, ...zh.browserChunks, wlandWasm, style, glass, ...bundles.values(), ...helps.values(), ...checks.values()].join("\n"));

  const assetsFor = (client: Pick<SiteManifest, "app" | "appChunks">): PageAssets => ({
    styles: [style, `${wterm.dir}wterm.css`],
    glass,
    app: client.app,
    importMap: { "unkernel/web": `${sdk.dir}web.mjs`, "@wterm/dom": `${wterm.dir}wterm.js` },
    preload: [`${sdk.dir}web.mjs`, `${sdk.dir}_chunks/core.mjs`, `${wterm.dir}wterm.js`, ...client.appChunks],
  });
  const pages: SiteManifest["labs"] = {};
  const videos = o.videos ?? join(dirname(o.labsDir), "videos");
  const downloads = measured();
  const next = nextLabs(labs);
  const icon = readFileSync(join(SITE, "favicon.svg"), "utf8");
  const mark = readFileSync(join(SITE, "logo.svg"), "utf8");
  // English's pages, then each translation's under its own directory (langBase), from the same bundles, disk and stylesheet.
  for (const [lang, inLang] of [["en", new Map(labs.map((l) => [l.manifest.id, l]))] as const, ...translated]) {
    const dir = langBase(lang).slice(1);
    const assets = assetsFor(lang === "en" ? { app, appChunks } : zh);
    for (const lab of labs) {
      const id = lab.manifest.id;
      const shown = inLang.get(id)!;
      const bundle = bundles.get(id)!;
      const help = helps.get(`${lang}:${id}`);
      const checkText = checks.get(`${lang}:${id}`);
      const urls = { bundle, disk: { url: disk.url, sha256: disk.sha256 }, termWasm: `${wterm.dir}wterm.wasm`, build: buildId, wlandWasm, help, checkText };
      const config = labConfig(shown, urls);
      // A film in the page's language, else English's.
      const film = (lang === "en" ? undefined : copyFilm(videos, out, id, lang)) ?? copyFilm(videos, out, id);
      const n = next.get(id);
      const nextLab = n ? { id: n.id, title: inLang.get(n.id)?.manifest.title ?? n.title } : undefined;
      const page = emit(out, `${dir}labs/${id}/index.html`, renderLabPage(shown, config, assets, downloads[id], nextLab, film, lang === "en" ? {} : { lang, en: lab }));
      const entry = { page, ...(help ? { help } : {}), ...(checkText ? { checks: checkText } : {}), ...(film ? { film: film.video } : {}) };
      if (lang === "en") pages[id] = { ...entry, bundle, zh: { page: "" } };
      else pages[id][lang] = entry;
    }
    const banner = lang === "en" ? undefined : await bannerIn(lang);
    emit(out, `${dir}index.html`, renderHome([...inLang.values()], [style], { glass, downloads, css: frontCss, mark, icon, lang, en: labs, banner }));
    emit(out, `${dir}licenses.html`, renderLicenses([style], { sdk, wterm, wland }, pagesCss, icon, lang, glass));
  }

  const manifest: SiteManifest = { build: buildId, disk, sdk, wterm, app, appChunks, browserChunks, wland, wlandWasm, style, glass, labs: pages, zh };
  emit(out, "build.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { labs: { type: "string" }, out: { type: "string" } } });
  const out = values.out ? resolve(values.out) : join(OUT, "site");
  const m = await buildSite({ labsDir: values.labs ? resolve(values.labs) : LABS_DIR, out });
  console.log(`Built ${Object.keys(m.labs).length} lab(s) into ${relative(ROOT, out)} (build ${m.build})`);
}
