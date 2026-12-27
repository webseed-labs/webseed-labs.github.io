// A distro image as a disk that logs every read the guest makes of it, for
// disk/trace.ts (which maps a boot's reads to files) and the disk test (how
// much of a boot's reads the header's prefetch covers).
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import type { BlockDevice } from "unkernel/node";

/** One read: [offset, length], in bytes. */
export type Read = readonly [number, number];

/** The image as a read-only disk that logs each read's [offset, length]. */
export function tracedDisk(path: string): { device: BlockDevice; reads: Read[]; close(): void } {
  const fd = openSync(path, "r");
  const size = fstatSync(fd).size;
  const reads: Read[] = [];
  const device: BlockDevice = {
    size: Math.floor(size / 512) * 512,
    readOnly: true,
    read(off, views) {
      let at = off;
      for (const v of views) {
        let got = 0;
        while (got < v.length) {
          const n = readSync(fd, v, got, v.length - got, at + got);
          if (n === 0) throw new Error(`${path}: a read at ${at + got} past its end`);
          got += n;
        }
        at += v.length;
      }
      reads.push([off, at - off]);
    },
    write() {
      throw new Error(`${path} is read-only`);
    },
  };
  return { device, reads, close: () => closeSync(fd) };
}

