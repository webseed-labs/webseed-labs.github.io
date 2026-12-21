// Builds out/disk/seed.erofs inside unkernel (spec 5.2); Node only hosts the
// guest. Boot 1 installs SEED's tools on unkernel's Debian (provision.sh, with
// a network). Boot 2 (kw.root=initramfs) packs Debian plus those changes plus
// WebSeed's helpers from disk/rootfs (pack.sh). Boot 1 is skipped while its
// inputs (provisionStamp()) are unchanged; the helpers are not among them.
// Usage: node disk/build.ts [--force]
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { saveDataDisk } from "../src/lab/persist.ts";
import { OUT, ROOT } from "../src/paths.ts";
import { bootVm, debianImage, newDataDisk, sh, stream } from "../src/vm/boot.ts";
import { diskId, provisionStamp, unkernelVersion } from "./id.ts";

const DISK = join(ROOT, "disk");
const BUILD = join(OUT, "build");
const DEST = join(OUT, "disk");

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
  const provision = provisionStamp();
  const id = diskId();
  const build = { "/opt/build": { fs: nodeFs(DISK), readOnly: true } };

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

  // SEED's image layers that provision.sh unpacked (spec 5.1), for provenance.
  const images = (JSON.parse(readFileSync(join(DISK, "images.json"), "utf8")) as Record<string, unknown>[]).map(
    ({ patch: _, ...image }) => image,
  );
  const file = join(DEST, "seed.erofs");
  const meta = {
    file: "seed.erofs",
    size: statSync(file).size,
    sha256: await sha256File(file),
    id,
    unkernel: unkernelVersion(),
    debian: base,
    snapshot,
    images,
    built: new Date().toISOString(),
  };
  writeFileSync(join(DEST, "disk.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(meta);
}

await main();
