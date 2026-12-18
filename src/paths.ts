// Where things are: the repository, build outputs and the disk image.
import { fileURLToPath } from "node:url";
import { join } from "node:path";

/** The repository's root directory. */
export const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");

/** Build outputs (git-ignored). */
export const OUT = join(ROOT, "out");

/** The disk the VM tests boot: $WEBSEED_DISK, else out/disk/seed.erofs. */
export function diskPath(): string {
  return process.env.WEBSEED_DISK ?? join(OUT, "disk", "seed.erofs");
}
