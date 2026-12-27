// Builds out/disk/seed.erofs inside unkernel (spec 5.2); Node only hosts the
// guest. Boot 1 installs SEED's tools on unkernel's Debian (provision.sh, with
// a network). Boot 2 (kw.root=initramfs) packs Debian plus those changes plus
// WebSeed's helpers from disk/rootfs (pack.sh), laid out in disk/order's
// order (spec 5.5); Node then writes unkernel's distro header into the
// image's first bytes (disk/header.ts), whose prefetch is what a boot reads.
// Boot 1 is skipped while its inputs (provisionStamp()) are unchanged; the
// helpers are not among them. With --trace, boot 2 packs out/disk/trace.erofs
// instead, for node disk/trace.ts, which records disk/order.
// Usage: node disk/build.ts [--force] [--trace]
import { createHash } from "node:crypto";
import { closeSync, createReadStream, existsSync, mkdirSync, openSync, readFileSync, readSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { saveDataDisk } from "../src/lab/persist.ts";
import { OUT, ROOT } from "../src/paths.ts";
import { bootVm, debianImage, newDataDisk, sh, stream } from "../src/vm/boot.ts";
import { distroHeader, HEADER_BYTES } from "./header.ts";
import { diskId, provisionStamp, unkernelVersion } from "./id.ts";

const DISK = join(ROOT, "disk");
const BUILD = join(OUT, "build");
const DEST = join(OUT, "disk");
const SOURCES = join(OUT, "cache", "sources");

/** Where the image's parts end (pack.sh step 5c), in bytes. */
interface Layout {
  metadata: number;
  boot: number;
  web: number;
  size: number;
  files: { boot: number; web: number; labs: number };
}

function sha256File(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => h.update(chunk))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });
}

/** The tarballs of disk/sources.json in out/cache/sources, each fetched once and checked against its SHA-256. */
async function fetchSources(): Promise<void> {
  const sources = JSON.parse(readFileSync(join(DISK, "sources.json"), "utf8")) as { name: string; sha256: string; urls: string[] }[];
  mkdirSync(SOURCES, { recursive: true });
  for (const { name, sha256, urls } of sources) {
    const file = join(SOURCES, name);
    if (existsSync(file) && (await sha256File(file)) === sha256) continue;
    const problems: string[] = [];
    for (const url of urls) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = Buffer.from(await r.arrayBuffer());
        const got = createHash("sha256").update(data).digest("hex");
        if (got !== sha256) throw new Error(`sha256 ${got}, expected ${sha256}`);
        writeFileSync(`${file}.tmp`, data);
        renameSync(`${file}.tmp`, file);
        console.log(`sources: ${name} from ${url}`);
        break;
      } catch (e) {
        problems.push(`${url}: ${(e as Error).message}`);
      }
    }
    if (!existsSync(file) || (await sha256File(file)) !== sha256) throw new Error(`cannot fetch ${name}:\n${problems.join("\n")}`);
  }
}

/** Writes the distro header into the image's first bytes, which mkfs.erofs leaves zero (the superblock is at 1024). */
function writeHeader(file: string, layout: Layout, id: string): void {
  const size = statSync(file).size;
  if (size !== layout.size) throw new Error(`${file} is ${size} bytes, layout.json says ${layout.size}`);
  const fd = openSync(file, "r+");
  try {
    const head = Buffer.alloc(1028);
    readSync(fd, head, 0, head.length, 0);
    if (head.readUInt32LE(1024) !== 0xe0f5e1e2) throw new Error(`${file} is not an EROFS image`);
    if (head.subarray(0, HEADER_BYTES).some((b) => b !== 0)) throw new Error(`${file} does not start with zeros: where would the header go?`);
    writeSync(fd, distroHeader({ size, prefetch: layout.boot, distro: "seed", image: id }), 0, HEADER_BYTES, 0);
  } finally {
    closeSync(fd);
  }
}

async function main() {
  const force = process.argv.includes("--force");
  const trace = process.argv.includes("--trace");
  await fetchSources();
  mkdirSync(BUILD, { recursive: true });
  mkdirSync(DEST, { recursive: true });
  const debian = await debianImage();
  const data = join(BUILD, "provision.img");
  const stampFile = join(BUILD, "provision.stamp");
  const provision = provisionStamp();
  const id = diskId();
  const build = { "/opt/build": { fs: nodeFs(DISK), readOnly: true }, "/opt/sources": { fs: nodeFs(SOURCES), readOnly: true } };

  const upToDate = !force && existsSync(data) && existsSync(stampFile) && readFileSync(stampFile, "utf8") === provision;
  if (upToDate) {
    console.log("boot 1: skipped, the provisioned data disk is up to date");
  } else {
    rmSync(data, { force: true });
    rmSync(stampFile, { force: true });
    await newDataDisk(data);
    console.log("boot 1: provision.sh");
    const m = await bootVm({ distro: debian, dataDisk: data, memoryMiB: 2048, cpus: 4, net: true, mounts: build });
    try {
      const code = await stream(m.vm, "bash", ["/opt/build/provision.sh"]);
      if (code !== 0) throw new Error(`provision.sh failed (exit ${code})\n${m.console()}`);
      if (!(await saveDataDisk(m.vm, { guestMs: 300_000, flushMs: 300_000 }))) throw new Error("the data disk did not flush");
    } finally {
      await m.stop();
    }
    writeFileSync(stampFile, provision);
  }

  console.log(`boot 2: pack.sh${trace ? " (trace)" : ""}`);
  for (const f of trace ? ["trace.erofs"] : ["seed.erofs", "disk.json", "packages.tsv", "layout.json"]) rmSync(join(DEST, f), { force: true });
  let snapshot = "";
  let base = "";
  const m = await bootVm({
    distro: debian,
    dataDisk: data,
    memoryMiB: 2048,
    cpus: 4,
    cmdline: "kw.root=initramfs",
    mounts: { ...build, "/out": nodeFs(DEST) },
  });
  try {
    const code = await stream(m.vm, "bash", ["/opt/build/pack.sh", "/out", id, ...(trace ? ["trace"] : [])]);
    if (code !== 0) throw new Error(`pack.sh failed (exit ${code})\n${m.console()}`);
    snapshot = (await sh(m.vm, "sed -n 's|^# http://snapshot.debian.org/archive/debian/\\([0-9T]*Z\\)$|\\1|p' /etc/apt/sources.list.d/debian.sources | head -n 1")).trim();
    base = (await sh(m.vm, "cat /usr/lib/kw-image")).trim();
    if (!(await m.vm.sync({ timeout: 300_000 }))) throw new Error("the output did not flush");
  } finally {
    await m.stop();
  }
  if (!snapshot) throw new Error("cannot read the Debian snapshot date from the image");
  if (!base) throw new Error("cannot read the base image id");
  if (trace) {
    console.log(`${join(DEST, "trace.erofs")}: now run node disk/trace.ts`);
    return;
  }
  const file = join(DEST, "seed.erofs");
  const layout = JSON.parse(readFileSync(join(DEST, "layout.json"), "utf8")) as Layout;
  writeHeader(file, layout, id);

  // SEED's image layers that provision.sh unpacked (spec 5.1), for provenance.
  const images = (JSON.parse(readFileSync(join(DISK, "images.json"), "utf8")) as Record<string, unknown>[]).map(
    ({ patch: _, ...image }) => image,
  );
  const meta = {
    file: "seed.erofs",
    size: statSync(file).size,
    sha256: await sha256File(file),
    id,
    unkernel: unkernelVersion(),
    debian: base,
    snapshot,
    images,
    layout,
    built: new Date().toISOString(),
  };
  writeFileSync(join(DEST, "disk.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(meta);
}

await main();
