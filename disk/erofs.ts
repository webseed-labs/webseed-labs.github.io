// Where each regular file's data is in an uncompressed EROFS image, for
// disk/trace.ts, which maps a traced boot's reads to the files they read.
// Only what `mkfs.erofs -Enoinline_data` writes without compression: flat
// inodes (FLAT_PLAIN; FLAT_INLINE for directories), 32-bit block numbers and
// no metabox. The format is Linux's include/uapi/linux/erofs_fs.h.
import { closeSync, fstatSync, openSync, readSync } from "node:fs";

/** A regular file and its data's bytes in the image, [start, end). */
export interface ErofsFile {
  path: string;
  start: number;
  end: number;
}

/** Reads `len` bytes at `off`. */
export type Reader = (off: number, len: number) => Uint8Array;

const SUPER = 1024;
const MAGIC = 0xe0f5e1e2;
const INCOMPAT_48BIT = 0x80;
const INCOMPAT_METABOX = 0x100;
const FLAT_PLAIN = 0;
const FLAT_INLINE = 2;
const FT_REG = 1;
const FT_DIR = 2;
const DIRENT = 12;

/** A Reader on a file, and its size. */
export function fileReader(path: string): { read: Reader; size: number; close(): void } {
  const fd = openSync(path, "r");
  const size = fstatSync(fd).size;
  return {
    size,
    read(off, len) {
      const b = new Uint8Array(len);
      let got = 0;
      while (got < len) {
        const n = readSync(fd, b, got, len - got, off + got);
        if (n === 0) throw new Error(`${path}: ${len} bytes at ${off} run past its end (${size})`);
        got += n;
      }
      return b;
    },
    close: () => closeSync(fd),
  };
}

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/**
 * The image's regular files with data, in path order (JavaScript's string
 * order: `LC_ALL=C sort`'s for names below U+10000). A file with several
 * names (hard links) is listed once, under its first name in that order.
 * Paths are relative, with no leading slash; a name that is not UTF-8 is
 * left out.
 */
export function erofsFiles(read: Reader): ErofsFile[] {
  const sb = view(read(SUPER, 128));
  if (sb.getUint32(0, true) !== MAGIC) throw new Error("not an EROFS image (no magic at 1024)");
  const bits = sb.getUint8(12);
  const bs = 2 ** bits;
  const incompat = sb.getUint32(80, true);
  if (incompat & (INCOMPAT_48BIT | INCOMPAT_METABOX)) throw new Error("an EROFS image with 48-bit block numbers or a metabox");
  if (sb.getUint8(90) !== 0) throw new Error("an EROFS image whose directory blocks are not its blocks");
  const root = sb.getUint16(14, true);
  const meta = sb.getUint32(40, true);

  const inode = (nid: number) => {
    const pos = meta * bs + nid * 32;
    const i = view(read(pos, 32));
    const format = i.getUint16(0, true);
    const extended = (format & 1) === 1;
    const icount = i.getUint16(2, true);
    const size = extended ? Number(view(read(pos + 8, 8)).getBigUint64(0, true)) : i.getUint32(8, true);
    return {
      layout: (format >> 1) & 7,
      size,
      start: i.getUint32(16, true) * bs,
      tail: pos + (extended ? 64 : 32) + (icount ? 12 + (icount - 1) * 4 : 0),
    };
  };

  const dirData = (nid: number, path: string) => {
    const d = inode(nid);
    if (d.layout === FLAT_PLAIN) return read(d.start, d.size);
    if (d.layout !== FLAT_INLINE) throw new Error(`/${path}: a directory with data layout ${d.layout} (compressed?)`);
    const full = Math.floor(d.size / bs) * bs;
    const out = new Uint8Array(d.size);
    if (full) out.set(read(d.start, full));
    if (d.size > full) out.set(read(d.tail, d.size - full), full);
    return out;
  };

  const decoder = new TextDecoder("utf-8", { fatal: true });
  const byPath = new Map<number, ErofsFile>();
  const walk = (nid: number, dir: string) => {
    const data = dirData(nid, dir);
    for (let b = 0; b < data.length; b += bs) {
      const blk = data.subarray(b, Math.min(b + bs, data.length));
      const v = view(blk);
      const n = v.getUint16(8, true) / DIRENT;
      for (let k = 0; k < n; k++) {
        const child = Number(v.getBigUint64(k * DIRENT, true));
        const from = v.getUint16(k * DIRENT + 8, true);
        const type = blk[k * DIRENT + 10];
        let to = k + 1 < n ? v.getUint16((k + 1) * DIRENT + 8, true) : blk.length;
        if (k + 1 === n) while (to > from && blk[to - 1] === 0) to--;
        let name: string;
        try {
          name = decoder.decode(blk.subarray(from, to));
        } catch {
          continue; // Not UTF-8: no list can name it.
        }
        if (name === "." || name === "..") continue;
        const path = dir ? `${dir}/${name}` : name;
        if (type === FT_DIR) walk(child, path);
        else if (type === FT_REG) {
          const f = inode(child);
          if (f.size === 0) continue;
          if (f.layout !== FLAT_PLAIN) throw new Error(`/${path}: data layout ${f.layout}: make the image with -Enoinline_data and no compression`);
          const seen = byPath.get(child);
          if (!seen || path < seen.path) byPath.set(child, { path, start: f.start, end: f.start + f.size });
        }
      }
    }
  };
  walk(root, "");
  return [...byPath.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
}

/**
 * Each file that `reads` touched (ordered by time: [offset, length] pairs),
 * once, in the order the reads first touched it.
 */
export function filesRead(files: ErofsFile[], reads: Iterable<readonly [number, number]>): string[] {
  const byStart = [...files].sort((a, b) => a.start - b.start);
  const starts = byStart.map((f) => f.start);
  const seen = new Set<string>();
  const order: string[] = [];
  for (const [off, len] of reads) {
    // The last file that starts at or before off, then on while files start before the read's end.
    let lo = 0;
    let hi = starts.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] <= off) lo = mid + 1;
      else hi = mid;
    }
    for (let i = Math.max(0, lo - 1); i < byStart.length && byStart[i].start < off + len; i++) {
      const f = byStart[i];
      if (f.end <= off || seen.has(f.path)) continue;
      seen.add(f.path);
      order.push(f.path);
    }
  }
  return order;
}
