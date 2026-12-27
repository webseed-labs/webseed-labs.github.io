// unkernel's distro header (KWDISTRO, version 1), which disk/build.ts writes
// into the first bytes of seed.erofs, before EROFS's superblock at 1024: the
// SDK reads it from the image's first chunk and then fetches [0, prefetch) in
// one request (HttpBase.open in unkernel's core). Layout, little-endian:
// "KWDISTRO", u32 version 1, u32 header length, u64 image size, u64 prefetch,
// distro name (32 bytes), image id (64 bytes), then from length 136 on a u64
// background end (0 here: it would fetch the web part for every lab that
// reads one of its files, and streaming that part slowed a web lab's setup;
// spec 5.5).
// unkernel/node's readDistroHeader reads it (test/disk-header.test.ts).

export interface DistroHeader {
  size: number;
  prefetch: number;
  distro: string;
  image: string;
}

const MAGIC = "KWDISTRO";
export const HEADER_BYTES = 136;

function text(out: Uint8Array, at: number, max: number, s: string) {
  const b = new TextEncoder().encode(s);
  if (b.length > max) throw new Error(`"${s}" is longer than the header's ${max} bytes`);
  out.set(b, at);
}

export function distroHeader(h: DistroHeader): Uint8Array {
  for (const [k, v] of [["size", h.size], ["prefetch", h.prefetch]] as const) {
    if (!Number.isSafeInteger(v) || v < 0) throw new Error(`the header's ${k} is ${v}`);
  }
  if (h.prefetch > h.size) throw new Error(`the header's prefetch (${h.prefetch}) is past the image's end (${h.size})`);
  const out = new Uint8Array(HEADER_BYTES);
  const dv = new DataView(out.buffer);
  text(out, 0, 8, MAGIC);
  dv.setUint32(8, 1, true);
  dv.setUint32(12, HEADER_BYTES, true);
  dv.setBigUint64(16, BigInt(h.size), true);
  dv.setBigUint64(24, BigInt(h.prefetch), true);
  text(out, 32, 32, h.distro);
  text(out, 64, 64, h.image);
  dv.setBigUint64(128, 0n, true);
  return out;
}
