// Builds WebSeed's static site (spec 4 and 8):
// - the home, lab and licence pages;
// - each lab's bundle;
// - the disk, named by its sha256;
// - the unkernel SDK and the terminal;
// - the client.
// Lab programs are built in the guest first when they are stale
// (buildPrebuilt), which boots unkernel under Node.
// Usage: node site/build.ts [--labs DIR] [--out DIR]
import { createHash } from "node:crypto";
import { constants, copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import { makeBundle } from "../src/lab/bundle.ts";
import { LABS_DIR, loadLabs } from "../src/lab/load.ts";
import { OUT, ROOT, diskPath } from "../src/paths.ts";
import { buildPrebuilt, prebuiltFiles } from "../src/vm/lab.ts";
import { labConfig, renderHome, renderLabPage, renderLicenses, type Download, type PageAssets } from "./render.ts";

export interface SiteManifest {
  /** Identifies this build (a hash of every hashed name below). */
  build: string;
  disk: { url: string; sha256: string; size: number };
  sdk: { version: string; dir: string };
  wterm: { version: string; dir: string };
  app: string;
  style: string;
  labs: Record<string, { page: string; bundle: string }>;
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

/** The client: one module, with the SDK and the terminal left to the import map. */
async function buildApp(out: string): Promise<string> {
  const result = await build({
    entryPoints: [join(SITE, "client", "boot.ts")],
    bundle: true,
    format: "esm",
    minify: true,
    target: "es2022",
    external: ["unkernel/web", "@wterm/dom"],
    loader: { ".sh": "text" },
    write: false,
    outdir: out,
    logLevel: "warning",
  });
  if (result.outputFiles.length !== 1) throw new Error(`the client built to ${result.outputFiles.length} files, not 1`);
  const js = result.outputFiles[0].contents;
  return emit(out, `app-${hash(js)}.js`, js);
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

export async function buildSite(o: { labsDir: string; out: string }): Promise<SiteManifest> {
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
  const app = await buildApp(out);
  const css = readFileSync(join(SITE, "style.css"));
  const style = emit(out, `style-${hash(css)}.css`, css);
  copy(join(SITE, "sw.js"), out, "sw.js");

  const bundles = new Map<string, string>();
  for (const lab of labs) {
    const json = JSON.stringify(makeBundle(lab, prebuiltFiles(lab)));
    bundles.set(lab.manifest.id, emit(out, `labs/${lab.manifest.id}/bundle-${hash(json)}.json`, json));
  }
  const buildId = hash([disk.sha256, app, style, ...bundles.values()].join("\n"));

  const assets: PageAssets = {
    styles: [style, `${wterm.dir}wterm.css`],
    app,
    importMap: { "unkernel/web": `${sdk.dir}web.mjs`, "@wterm/dom": `${wterm.dir}wterm.js` },
    preload: [`${sdk.dir}web.mjs`, `${sdk.dir}_chunks/core.mjs`, `${wterm.dir}wterm.js`],
  };
  const pages: SiteManifest["labs"] = {};
  for (const lab of labs) {
    const id = lab.manifest.id;
    const bundle = bundles.get(id)!;
    const config = labConfig(lab, { bundle, disk: { url: disk.url, sha256: disk.sha256 }, termWasm: `${wterm.dir}wterm.wasm`, build: buildId });
    pages[id] = { page: emit(out, `labs/${id}/index.html`, renderLabPage(lab, config, assets)), bundle };
  }
  emit(out, "index.html", renderHome(labs, [style], measured()));
  emit(out, "licenses.html", renderLicenses([style], { sdk, wterm }));

  const manifest: SiteManifest = { build: buildId, disk, sdk, wterm, app, style, labs: pages };
  emit(out, "build.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { labs: { type: "string" }, out: { type: "string" } } });
  const out = values.out ? resolve(values.out) : join(OUT, "site");
  const m = await buildSite({ labsDir: values.labs ? resolve(values.labs) : LABS_DIR, out });
  console.log(`Built ${Object.keys(m.labs).length} lab(s) into ${relative(ROOT, out)} (build ${m.build})`);
}
