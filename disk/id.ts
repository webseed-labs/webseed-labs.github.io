// The disk build's input id (spec 5.3): a hash of what disk/build.ts reads
// and of the unkernel version. CI names the disk's release after it
// (disk-<id>), so the disk is rebuilt only when an input changes.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../src/paths.ts";

const DISK = join(ROOT, "disk");

export function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)],
  );
}

export function unkernelVersion(): string {
  return JSON.parse(readFileSync(join(ROOT, "node_modules", "unkernel", "package.json"), "utf8")).version;
}

/** A hash of the named disk/ files (and, with `rootfs`, every file under disk/rootfs) and the unkernel version. */
export function stamp(names: string[], o: { rootfs: boolean }): string {
  const h = createHash("sha256");
  h.update(`unkernel ${unkernelVersion()}\n`);
  const helpers = o.rootfs ? filesUnder(join(DISK, "rootfs")).map((f) => relative(DISK, f)) : [];
  for (const f of [...names, ...helpers].sort()) {
    h.update(`${f}\n`);
    h.update(readFileSync(join(DISK, f)));
  }
  return h.digest("hex");
}

/** Boot 1's inputs: provisioning reruns when this changes. WebSeed's helpers are not among them: boot 2 installs them. */
export const provisionStamp = () => stamp(["packages.txt", "provision.sh", "images.sh", "images.json", "elgg/php84.diff"], { rootfs: false });

/** The disk's id, as disk.json records it. */
export const diskId = () =>
  `seed-${stamp(["packages.txt", "provision.sh", "images.sh", "pack.sh", "images.json", "elgg/php84.diff"], { rootfs: true }).slice(0, 12)}`;
