// Builds WebSeed's static site (spec 4 and 8):
// - the home, lab and licence pages;
// - each lab's bundle;
// - each lab's film and its poster, from videos/ (videos/README.md);
// - the disk, named by its sha256;
// - the unkernel SDK, the terminal and wland's wasm;
// - the client, split so that only web labs load the Browser tab's code.
// Lab programs are built in the guest first when they are stale
// (buildPrebuilt), which boots unkernel under Node.
// Usage: node site/build.ts [--labs DIR] [--out DIR]
import { createHash } from "node:crypto";
import { constants, copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { build, transform } from "esbuild";
import { makeBundle } from "../src/lab/bundle.ts";
import { LABS_DIR, loadLabs } from "../src/lab/load.ts";
import { OUT, ROOT, diskPath } from "../src/paths.ts";
import { buildPrebuilt, prebuiltFiles } from "../src/vm/lab.ts";
import { renderHelp } from "./help.ts";
import { mp4Seconds } from "./film.ts";
import type { Film } from "./instructions.ts";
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
  labs: Record<string, { page: string; bundle: string; help?: string; film?: string }>;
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
 * A lab's film, videos/<id>.mp4 with its poster videos/<id>.webp, under hashed names beside the
 * lab's bundle; undefined when the lab has none.
 */
function copyFilm(videos: string, out: string, id: string): Film | undefined {
  const mp4 = join(videos, `${id}.mp4`);
  if (!existsSync(mp4)) return undefined;
  const webp = join(videos, `${id}.webp`);
  if (!existsSync(webp)) throw new Error(`videos/${id}.mp4 has no poster: videos/${id}.webp`);
  const video = readFileSync(mp4);
  const poster = readFileSync(webp);
  return {
    video: emit(out, `labs/${id}/film-${hash(video)}.mp4`, video),
    poster: emit(out, `labs/${id}/film-${hash(poster)}.webp`, poster),
    seconds: mp4Seconds(video, `videos/${id}.mp4`),
  };
}

/** The disk, checked against disk.json and named by its sha256 (spec 5.3). */
async function copyDisk(out: string): Promise<SiteManifest["disk"]> {
  const disk = diskPath();
  const meta = JSON.parse(readFileSync(join(dirname(disk), "disk.json"), "utf8")) as { sha256: string };
  const sha256 = await sha256File(disk);
  if (sha256 !== meta.sha256) {
    throw new Error(`${disk} does not match disk.json (sha256 ${sha256}, expected ${meta.sha256}): rebuild it, or download the matching release`);
  }
  const path = `disk/seed-${sha256.slice(0, 16)}.erofs`;
  copy(disk, out, path);
  return { url: `/${path}`, sha256, size: statSync(disk).size };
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

/**
 * The client, with the SDK and the terminal left to the import map: the entry
 * (app-<sha256-12>.js), the chunks it imports statically, and the Browser tab's
 * chunks, which boot.ts imports dynamically for web labs only (spec 8.4).
 */
async function buildApp(out: string): Promise<Pick<SiteManifest, "app" | "appChunks" | "browserChunks">> {
  const result = await build({
    absWorkingDir: ROOT,
    entryPoints: { app: join(SITE, "client", "boot.ts") },
    bundle: true,
    splitting: true,
    format: "esm",
    minify: true,
    target: "es2022",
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
  const { wland, wlandWasm } = copyWland(out);
  // The stylesheet without its comments and spaces: every page fetches it (spec 10's page-code budget).
  // The home and licences pages' own rules go into those pages alone (pages.css; the home page's front.css too).
  const css = await minifyCss("style.css");
  const pagesCss = await minifyCss("pages.css");
  const frontCss = pagesCss + (await minifyCss("front.css"));
  const style = emit(out, `style-${hash(css)}.css`, css);
  copy(join(SITE, "sw.js"), out, "sw.js");
  copy(join(SITE, "logo.svg"), out, "logo.svg");
  copy(join(SITE, "favicon.svg"), out, "favicon.svg");
  // The styles' ornaments (style.css's masks and border image), fetched only where a style shows one.
  for (const file of readdirSync(join(SITE, "ornaments")).filter((f) => f.endsWith(".svg"))) copy(join(SITE, "ornaments", file), out, `ornaments/${file}`);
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
  const helps = new Map<string, string>();
  for (const lab of labs) {
    const help = renderHelp(lab);
    if (!help) continue;
    const json = JSON.stringify(help);
    helps.set(lab.manifest.id, emit(out, `labs/${lab.manifest.id}/help-${hash(json)}.json`, json));
  }
  const buildId = hash([disk.sha256, app, ...appChunks, ...browserChunks, wlandWasm, style, ...bundles.values(), ...helps.values()].join("\n"));

  const assets: PageAssets = {
    styles: [style, `${wterm.dir}wterm.css`],
    app,
    importMap: { "unkernel/web": `${sdk.dir}web.mjs`, "@wterm/dom": `${wterm.dir}wterm.js` },
    preload: [`${sdk.dir}web.mjs`, `${sdk.dir}_chunks/core.mjs`, `${wterm.dir}wterm.js`, ...appChunks],
  };
  const pages: SiteManifest["labs"] = {};
  const videos = o.videos ?? join(dirname(o.labsDir), "videos");
  const downloads = measured();
  const next = nextLabs(labs);
  for (const lab of labs) {
    const id = lab.manifest.id;
    const bundle = bundles.get(id)!;
    const help = helps.get(id);
    const config = labConfig(lab, { bundle, disk: { url: disk.url, sha256: disk.sha256 }, termWasm: `${wterm.dir}wterm.wasm`, build: buildId, wlandWasm, help });
    const film = copyFilm(videos, out, id);
    const page = emit(out, `labs/${id}/index.html`, renderLabPage(lab, config, assets, downloads[id], next.get(id), film));
    pages[id] = { page, bundle, ...(help ? { help } : {}), ...(film ? { film: film.video } : {}) };
  }
  const icon = readFileSync(join(SITE, "favicon.svg"), "utf8");
  emit(out, "index.html", renderHome(labs, [style], { downloads, css: frontCss, mark: readFileSync(join(SITE, "logo.svg"), "utf8"), icon }));
  emit(out, "licenses.html", renderLicenses([style], { sdk, wterm, wland }, pagesCss, icon));

  const manifest: SiteManifest = { build: buildId, disk, sdk, wterm, app, appChunks, browserChunks, wland, wlandWasm, style, labs: pages };
  emit(out, "build.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { labs: { type: "string" }, out: { type: "string" } } });
  const out = values.out ? resolve(values.out) : join(OUT, "site");
  const m = await buildSite({ labsDir: values.labs ? resolve(values.labs) : LABS_DIR, out });
  console.log(`Built ${Object.keys(m.labs).length} lab(s) into ${relative(ROOT, out)} (build ${m.build})`);
}
