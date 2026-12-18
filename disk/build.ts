// Builds out/disk/seed.erofs inside unkernel (spec 5.2); Node only hosts the
// guest. Boot 1 installs SEED's tools on unkernel's Debian (provision.sh, with
// a network). Boot 2 (kw.root=initramfs) packs Debian plus those changes
// (pack.sh). Boot 1 is skipped while its inputs are unchanged.
// Usage: node disk/build.ts [--force]
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { nodeFs } from "unkernel/node";
import { OUT, ROOT } from "../src/paths.ts";
import { bootVm, debianImage, newDataDisk, sh, stream } from "../src/vm/boot.ts";

const DISK = join(ROOT, "disk");
const BUILD = join(OUT, "build");
const DEST = join(OUT, "disk");

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)],
  );
}

function unkernelVersion(): string {
  return JSON.parse(readFileSync(join(ROOT, "node_modules", "unkernel", "package.json"), "utf8")).version;
}

/** A hash of the named disk/ files (and every file under disk/rootfs) and the unkernel version. */
function stamp(names: string[]): string {
  const h = createHash("sha256");
  h.update(`unkernel ${unkernelVersion()}\n`);
  const files = [...names, ...filesUnder(join(DISK, "rootfs")).map((f) => relative(DISK, f))].sort();
  for (const f of files) {
    h.update(`${f}\n`);
    h.update(readFileSync(join(DISK, f)));
  }
  return h.digest("hex");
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

async function main() {
  const force = process.argv.includes("--force");
  mkdirSync(BUILD, { recursive: true });
  mkdirSync(DEST, { recursive: true });
  const debian = await debianImage();
  const data = join(BUILD, "provision.img");
  const stampFile = join(BUILD, "provision.stamp");
  const provisionStamp = stamp(["packages.txt", "provision.sh"]);
  const id = `seed-${stamp(["packages.txt", "provision.sh", "pack.sh"]).slice(0, 12)}`;
  const build = { "/opt/build": { fs: nodeFs(DISK), readOnly: true } };

  const upToDate = !force && existsSync(data) && existsSync(stampFile) && readFileSync(stampFile, "utf8") === provisionStamp;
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
      if (!(await m.vm.sync({ timeout: 300_000 }))) throw new Error("the data disk did not flush");
    } finally {
      await m.stop();
    }
    writeFileSync(stampFile, provisionStamp);
  }

  console.log("boot 2: pack.sh");
  rmSync(join(DEST, "seed.erofs"), { force: true });
  rmSync(join(DEST, "disk.json"), { force: true });
  rmSync(join(DEST, "packages.tsv"), { force: true });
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
    const code = await stream(m.vm, "bash", ["/opt/build/pack.sh", "/out", id]);
    if (code !== 0) throw new Error(`pack.sh failed (exit ${code})\n${m.console()}`);
    snapshot = (await sh(m.vm, "sed -n 's|^# http://snapshot.debian.org/archive/debian/\\([0-9T]*Z\\)$|\\1|p' /etc/apt/sources.list.d/debian.sources | head -n 1")).trim();
    base = (await sh(m.vm, "cat /usr/lib/kw-image")).trim();
    if (!(await m.vm.sync({ timeout: 300_000 }))) throw new Error("the output did not flush");
  } finally {
    await m.stop();
  }
  if (!snapshot) throw new Error("cannot read the Debian snapshot date from the image");
  if (!base) throw new Error("cannot read the base image id");

  const file = join(DEST, "seed.erofs");
  const meta = {
    file: "seed.erofs",
    size: statSync(file).size,
    sha256: await sha256File(file),
    id,
    unkernel: unkernelVersion(),
    debian: base,
    snapshot,
    built: new Date().toISOString(),
  };
  writeFileSync(join(DEST, "disk.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(meta);
}

await main();
